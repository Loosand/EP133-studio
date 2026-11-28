use crate::sources::Sources;
use crate::studio::{SharedStudio, Studio};
use axum::{
    body::{self, Body, Bytes},
    extract::{Request, State},
    http::{header, HeaderMap, HeaderValue, Method, StatusCode, Uri},
    response::{IntoResponse, Response},
    Json, Router,
};
use base64::{engine::general_purpose::STANDARD, Engine as _};
use koii_device::{pcm_to_wav, DEVICE_RATE};
use koii_studio::{design, synth, LibraryError};
use serde_json::{json, Map, Value};
use std::convert::Infallible;
use std::io;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;
use tokio::{
    net::TcpListener,
    sync::{broadcast, Mutex, Semaphore},
};

const MAX_BODY_BYTES: usize = 24_000_000;
const PORT_ATTEMPTS: u16 = 10;
static PREVIEW_WORKERS: Semaphore = Semaphore::const_new(2);

#[derive(Clone)]
pub struct Web {
    port: u16,
    address: Arc<Mutex<Option<String>>>,
}

impl Web {
    pub fn new(port: u16) -> Self {
        Self {
            port,
            address: Arc::new(Mutex::new(None)),
        }
    }

    pub async fn url(&self) -> Option<String> {
        self.address.lock().await.clone()
    }

    pub async fn start(&self, studio: SharedStudio) -> io::Result<String> {
        let mut address = self.address.lock().await;
        if let Some(url) = address.as_ref() {
            return Ok(url.clone());
        }
        for port in self.port..=self.port.saturating_add(PORT_ATTEMPTS - 1) {
            match TcpListener::bind(("127.0.0.1", port)).await {
                Ok(listener) => {
                    let url = format!("http://{}/", listener.local_addr()?);
                    let router = Router::new().fallback(handle).with_state(studio);
                    tokio::spawn(async move {
                        if let Err(error) = axum::serve(listener, router).await {
                            eprintln!("visualiser: {error}");
                        }
                    });
                    *address = Some(url.clone());
                    return Ok(url);
                }
                Err(error) if error.kind() == io::ErrorKind::AddrInUse => continue,
                Err(error) => return Err(error),
            }
        }
        Err(io::Error::new(
            io::ErrorKind::AddrInUse,
            format!("no free port for the visualiser near {}", self.port),
        ))
    }
}

async fn handle(State(studio): State<SharedStudio>, request: Request) -> Response {
    if !local_host(request.headers()) {
        return error_response(
            StatusCode::FORBIDDEN,
            "the visualiser only answers on localhost",
        );
    }
    match *request.method() {
        Method::GET => {
            let uri = request.uri();
            match uri.path() {
                "/api/state" => success(studio.lock().await.state()),
                "/api/events" => event_stream(&studio).await,
                "/api/midi" => download(&studio, uri, Download::Midi).await,
                "/api/musicxml" => download(&studio, uri, Download::MusicXml).await,
                "/api/sample.wav" => sample_download(&studio, uri).await,
                path => static_file(path).await,
            }
        }
        Method::POST => post(&studio, request).await,
        _ => error_response(StatusCode::METHOD_NOT_ALLOWED, "unsupported method"),
    }
}

fn local_host(headers: &HeaderMap) -> bool {
    let Some(host) = headers
        .get(header::HOST)
        .and_then(|value| value.to_str().ok())
    else {
        return false;
    };
    let hostname = host.rsplit_once(':').map_or(host, |(host, _)| host);
    matches!(
        hostname.to_ascii_lowercase().as_str(),
        "localhost" | "127.0.0.1" | "[::1]"
    )
}

async fn post(studio: &SharedStudio, request: Request) -> Response {
    if request
        .headers()
        .get("x-koii-studio")
        .and_then(|value| value.to_str().ok())
        != Some("1")
    {
        return error_response(
            StatusCode::FORBIDDEN,
            "commands need the X-Koii-Studio header",
        );
    }
    let path = request.uri().path();
    let name = path.strip_prefix("/api/").unwrap_or(path);
    let Some(command) = Command::parse(name) else {
        return error_response(StatusCode::NOT_FOUND, format!("unknown command '{name}'"));
    };
    let name = name.to_owned();
    let body = match body::to_bytes(request.into_body(), MAX_BODY_BYTES).await {
        Ok(bytes) => bytes,
        Err(_) => return error_response(StatusCode::BAD_REQUEST, "request too large"),
    };
    let body = if body.is_empty() {
        Map::new()
    } else {
        match serde_json::from_slice::<Value>(&body) {
            Ok(Value::Object(body)) => body,
            Ok(_) => return error_response(StatusCode::BAD_REQUEST, "expected a JSON object"),
            Err(error) => {
                return error_response(StatusCode::BAD_REQUEST, format!("invalid JSON: {error}"))
            }
        }
    };
    if matches!(command, Command::DesignSchema) {
        // The web controls use the catalogue's engine and effect ordering.
        let payload = format!(r#"{{"ok":true,"result":{}}}"#, design::SCHEMA_JSON.trim());
        return bytes_response(payload.into_bytes(), "application/json");
    }
    if let Command::Sound(command) = command {
        return match sound_command(studio, command, body).await {
            Ok(result) => success(result),
            Err(error) => library_error(error, true),
        };
    }
    let (mut studio, result) = if let Command::Device(operation) = command {
        let samples = studio.lock().await.samples();
        let result = operation.run(samples, &body).await;
        (studio.lock().await, result)
    } else {
        let mut studio = studio.lock().await;
        let result = command.run(&mut studio, &body);
        (studio, result)
    };
    if !matches!(
        command,
        Command::Check
            | Command::Arrangement
            | Command::DesignNew
            | Command::DesignPreset
            | Command::DesignGet
            | Command::DesignLibrary
            | Command::DesignForSlot
            | Command::Device(
                DeviceCommand::Listing | DeviceCommand::SuggestSlot | DeviceCommand::BackupStatus
            )
    ) {
        let scalar = body
            .into_iter()
            .filter(|(key, value)| {
                key != "pcm" && key != "wav" && !value.is_array() && !value.is_object()
            })
            .collect();
        studio.activity(
            "browser",
            &name,
            Value::Object(scalar),
            result.as_ref().map(Value::as_str),
        );
    }
    match result {
        Ok(value) => success(value),
        Err(error) => library_error(error, true),
    }
}

#[derive(Clone, Copy)]
enum Command {
    Check,
    Arrangement,
    SavePattern,
    SaveSong,
    Connect,
    Disconnect,
    Play,
    Stop,
    Audition,
    Device(DeviceCommand),
    DesignSchema,
    DesignNew,
    DesignPreset,
    Sound(SoundCommand),
    DesignSave,
    DesignGet,
    DesignDelete,
    DesignLibrary,
    DesignForSlot,
    Delete,
    SetAlias,
    RemoveAlias,
}

impl Command {
    fn parse(name: &str) -> Option<Self> {
        Some(match name {
            "check" => Self::Check,
            "arrangement" => Self::Arrangement,
            "save_pattern" => Self::SavePattern,
            "save_song" => Self::SaveSong,
            "connect" => Self::Connect,
            "disconnect" => Self::Disconnect,
            "play" => Self::Play,
            "stop" => Self::Stop,
            "audition" => Self::Audition,
            "samples" => Self::Device(DeviceCommand::Listing),
            "suggest_slot" => Self::Device(DeviceCommand::SuggestSlot),
            "backup" => Self::Device(DeviceCommand::Backup),
            "backup_status" => Self::Device(DeviceCommand::BackupStatus),
            "cancel_backup" => Self::Device(DeviceCommand::CancelBackup),
            "play_sample" => Self::Device(DeviceCommand::PlaySample),
            "design_schema" => Self::DesignSchema,
            "design_new" => Self::DesignNew,
            "design_preset" => Self::DesignPreset,
            "design_preview" => Self::Sound(SoundCommand::Preview),
            "source_get" => Self::Sound(SoundCommand::Source),
            "source_design" => Self::Sound(SoundCommand::SourceDesign),
            "design_save" => Self::DesignSave,
            "design_get" => Self::DesignGet,
            "design_delete" => Self::DesignDelete,
            "design_library" => Self::DesignLibrary,
            "design_for_slot" => Self::DesignForSlot,
            "delete" => Self::Delete,
            "set_alias" => Self::SetAlias,
            "remove_alias" => Self::RemoveAlias,
            _ => return None,
        })
    }

    fn run(self, studio: &mut Studio, body: &Map<String, Value>) -> Result<Value, LibraryError> {
        let required = |key: &str| match body.get(key) {
            None | Some(Value::Null) => Err(LibraryError::Input(format!("'{key}' is required"))),
            Some(Value::String(text)) if text.is_empty() => {
                Err(LibraryError::Input(format!("'{key}' is required")))
            }
            Some(Value::String(text)) => Ok(text.as_str()),
            _ => Err(LibraryError::Input(format!("'{key}' must be text"))),
        };
        Ok(match self {
            Self::Check => studio.check_pattern(required("text")?)?,
            Self::Arrangement => studio.arrangement(required("arrangement")?, body.get("bpm"))?,
            Self::SavePattern => json!(studio.save_pattern(required("name")?, required("text")?)?),
            Self::SaveSong => json!(studio.save_song(
                required("name")?,
                required("arrangement")?,
                body.get("bpm").cloned()
            )?),
            Self::Connect => json!(studio.connect(
                body.get("port").and_then(Value::as_str),
                integer(body, "channel", studio.channel(), "channel must be 1-16")?,
            )?),
            Self::Disconnect => json!(studio.disconnect()),
            Self::Play => json!(studio.play(
                required("what")?,
                integer(body, "repeat", 1, "repeat must be 1-999")?,
                body.get("loop").is_some_and(truthy),
                body.get("bpm"),
                body.get("now").is_some_and(truthy),
            )?),
            Self::Stop => json!(studio.stop()),
            Self::Audition => json!(studio.audition(
                required("sound")?,
                integer(body, "velocity", 100, "velocity must be 1-127")?,
                body.get("note").and_then(Value::as_str),
            )?),
            Self::Device(_) => unreachable!("device commands run outside the studio lock"),
            Self::DesignSchema | Self::Sound(_) => {
                unreachable!("sound schema and preview have their own response handling")
            }
            Self::DesignNew => design::default_design()?,
            Self::DesignPreset => design::preset(required("name")?)?,
            Self::DesignSave => {
                let input = required_present(body, "design")?;
                let name = body.get("name").and_then(Value::as_str);
                json!(studio.save_design(input, name)?)
            }
            Self::DesignGet => studio.designs().get(required("name")?)?,
            Self::DesignDelete => {
                studio.delete_design(required("name")?)?;
                Value::Null
            }
            Self::DesignLibrary => studio.designs().listing()?,
            Self::DesignForSlot => {
                required_present(body, "slot")?;
                json!(studio.designs().for_slot(integer(
                    body,
                    "slot",
                    0,
                    "slot must be an integer"
                )?)?)
            }
            Self::Delete => json!(studio.delete(required("name")?)?),
            Self::SetAlias => json!(studio.set_alias(required("name")?, required("target")?)?),
            Self::RemoveAlias => json!(studio.remove_alias(required("name")?)?),
        })
    }
}

#[derive(Clone, Copy)]
enum DeviceCommand {
    Listing,
    SuggestSlot,
    PlaySample,
    Backup,
    BackupStatus,
    CancelBackup,
}

impl DeviceCommand {
    async fn run(
        self,
        samples: crate::samples::Samples,
        body: &Map<String, Value>,
    ) -> Result<Value, LibraryError> {
        match self {
            Self::Listing => {
                samples
                    .listing(body.get("refresh").is_some_and(truthy))
                    .await
            }
            Self::SuggestSlot => Ok(json!(samples.suggest_slot().await?)),
            Self::Backup => Ok(json!(samples.start_backup()?)),
            Self::BackupStatus => Ok(samples.backup_status()),
            Self::CancelBackup => Ok(json!(samples.cancel_backup())),
            Self::PlaySample => {
                if matches!(body.get("slot"), None | Some(Value::Null))
                    || body["slot"].as_str() == Some("")
                {
                    return Err(LibraryError::Input("'slot' is required".to_owned()));
                }
                let slot = integer(body, "slot", 0, "sample slots are 1–999")?;
                Ok(json!(samples.audition(slot).await?))
            }
        }
    }
}

#[derive(Clone, Copy)]
enum SoundCommand {
    Preview,
    Source,
    SourceDesign,
}

async fn sound_command(
    studio: &SharedStudio,
    command: SoundCommand,
    body: Map<String, Value>,
) -> Result<Value, LibraryError> {
    let sources = studio.lock().await.sources();
    let worker = PREVIEW_WORKERS
        .acquire()
        .await
        .map_err(|error| LibraryError::Internal(error.to_string()))?;
    tokio::task::spawn_blocking(move || {
        let _worker = worker;
        command.run(sources, &body)
    })
    .await
    .map_err(|error| LibraryError::Internal(format!("sound task failed: {error}")))?
}

impl SoundCommand {
    fn run(self, sources: Sources, body: &Map<String, Value>) -> Result<Value, LibraryError> {
        if matches!(self, Self::Preview) {
            let design = required_present(body, "design")?;
            if body.get("similar").is_none_or(truthy) && sources.has_backup() {
                return Err(LibraryError::Input(
                    "factory sound similarity is not available in Rust preview yet; pass similar=false to render the preview".to_owned()
                ));
            }
            let rendered = synth::preview(design, |id| sources.load(id))?;
            return Ok(json!({
                "design": rendered.design, "wav": encoded_wav(&rendered.pcm, rendered.channels)?,
                "analysis": rendered.analysis, "device": rendered.device, "similar": [],
                "fingerprints": {"ready": false, "building": false, "sounds": 0, "backup": null},
            }));
        }
        let id = required_present(body, "id")?
            .as_str()
            .ok_or_else(|| LibraryError::Input("'id' must be text".to_owned()))?;
        if matches!(self, Self::SourceDesign) {
            let name = body
                .get("name")
                .and_then(Value::as_str)
                .filter(|name| !name.is_empty())
                .unwrap_or("resampled");
            return sources.design(id, name);
        }
        let steps = match body.get("edits").filter(|items| truthy(items)) {
            None => &[][..],
            Some(steps) => steps
                .as_array()
                .map(Vec::as_slice)
                .ok_or_else(|| LibraryError::Input("edits must be a list".to_owned()))?,
        };
        let audio = sources.load(id)?;
        let edited = synth::preview_source(&audio, steps)?;
        Ok(json!({
            "info": sources.info(id)?, "wav": encoded_wav(&edited.pcm, edited.channels)?,
            "analysis": edited.analysis, "onsets": edited.onsets, "fits_device": edited.fits_device,
        }))
    }
}

fn encoded_wav(pcm: &[u8], channels: u16) -> Result<String, LibraryError> {
    let wav = pcm_to_wav(pcm, DEVICE_RATE, channels)
        .map_err(|error| LibraryError::Internal(error.to_string()))?;
    Ok(STANDARD.encode(wav))
}

fn required_present<'a>(
    body: &'a Map<String, Value>,
    key: &str,
) -> Result<&'a Value, LibraryError> {
    body.get(key)
        .filter(|value| !value.is_null() && **value != "")
        .ok_or_else(|| LibraryError::Input(format!("'{key}' is required")))
}

fn integer<T: TryFrom<u64>>(
    body: &Map<String, Value>,
    key: &str,
    default: T,
    error: &str,
) -> Result<T, LibraryError> {
    let Some(value) = body.get(key) else {
        return Ok(default);
    };
    let number = match value {
        Value::Bool(on) => Some(u64::from(*on)),
        Value::String(text) => text.trim().trim_start_matches('+').parse().ok(),
        value => value.as_u64().or_else(|| {
            value
                .as_f64()
                .filter(|number| *number >= 0.0)
                .map(|number| number as u64)
        }),
    };
    number
        .and_then(|number| T::try_from(number).ok())
        .ok_or_else(|| LibraryError::Input(error.to_owned()))
}

fn truthy(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(on) => *on,
        Value::Number(number) => number.as_f64() != Some(0.0),
        Value::String(text) => !text.is_empty(),
        Value::Array(array) => !array.is_empty(),
        Value::Object(object) => !object.is_empty(),
    }
}

enum Download {
    Midi,
    MusicXml,
}

async fn download(studio: &SharedStudio, uri: &Uri, kind: Download) -> Response {
    let what = form_urlencoded::parse(uri.query().unwrap_or_default().as_bytes())
        .find(|(key, value)| key == "what" && !value.is_empty())
        .map(|(_, value)| value);
    let Some(what) = what else {
        return error_response(StatusCode::BAD_REQUEST, "'what' is required");
    };
    let studio = studio.lock().await;
    let result = match kind {
        Download::Midi => studio
            .midi(&what, None)
            .map(|(bytes, label, _)| (bytes, label, "audio/midi", "mid")),
        Download::MusicXml => studio.musicxml(&what).map(|(xml, label)| {
            (
                xml.into_bytes(),
                label,
                "application/vnd.recordare.musicxml+xml",
                "musicxml",
            )
        }),
    };
    match result {
        Ok((bytes, label, mime, suffix)) => attachment(bytes, &label, mime, suffix),
        Err(error) => library_error(error, false),
    }
}

async fn sample_download(studio: &SharedStudio, uri: &Uri) -> Response {
    let slot = form_urlencoded::parse(uri.query().unwrap_or_default().as_bytes())
        .find(|(name, value)| name == "slot" && !value.is_empty())
        .map(|(_, value)| value);
    let slot = match slot.as_deref().unwrap_or("0").trim().parse::<u16>() {
        Ok(slot) => slot,
        Err(_) => return error_response(StatusCode::BAD_REQUEST, "sample slots are 1–999"),
    };
    let samples = studio.lock().await.samples();
    match samples.wav(slot).await {
        Ok((bytes, name)) => attachment(bytes, &format!("{slot:03} {name}"), "audio/wav", "wav"),
        Err(error) => library_error(error, false),
    }
}

fn attachment(bytes: Vec<u8>, label: &str, mime: &'static str, suffix: &str) -> Response {
    let stem: String = label
        .chars()
        .take(60)
        .map(|ch| {
            if ch.is_alphanumeric() || matches!(ch, '-' | '_') {
                ch
            } else {
                '_'
            }
        })
        .collect();
    let stem = if stem.is_empty() { "pattern" } else { &stem };
    let filename = format!("attachment; filename=\"{stem}.{suffix}\"");
    let mut response = bytes_response(bytes, mime);
    if let Ok(filename) = HeaderValue::from_str(&filename) {
        response
            .headers_mut()
            .insert(header::CONTENT_DISPOSITION, filename);
    }
    response
}

async fn event_stream(studio: &SharedStudio) -> Response {
    let mut events = studio.lock().await.subscribe();
    let stream = async_stream::stream! {
        yield Ok::<_, Infallible>(Bytes::from_static(b"retry: 1000\n\n"));
        loop {
            match tokio::time::timeout(Duration::from_secs(15), events.recv()).await {
                Ok(Ok(event)) => yield Ok(Bytes::from(format!("data: {event}\n\n"))),
                Ok(Err(broadcast::error::RecvError::Lagged(_))) => continue,
                Ok(Err(broadcast::error::RecvError::Closed)) => break,
                Err(_) => yield Ok(Bytes::from_static(b": heartbeat\n\n")),
            }
        }
    };
    no_store(
        (
            [(header::CONTENT_TYPE, "text/event-stream")],
            Body::from_stream(stream),
        )
            .into_response(),
    )
}

async fn static_file(path: &str) -> Response {
    let root = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../..");
    let built = root.join("web/dist");
    let legacy = crate::setting("LEGACY_UI").is_some_and(|value| {
        matches!(
            value.to_ascii_lowercase().as_str(),
            "1" | "on" | "true" | "yes"
        )
    }) || crate::setting("NEW_UI").is_some_and(|value| crate::is_off(&value));
    let root = if legacy || !built.is_dir() {
        root.join("koii_studio/static")
    } else {
        built
    };
    let name = if path == "/" {
        "index.html"
    } else {
        path.trim_start_matches('/')
    };
    if let Ok(root) = tokio::fs::canonicalize(root).await {
        if let Ok(file) = tokio::fs::canonicalize(root.join(name)).await {
            if file.starts_with(&root) && file.is_file() {
                if let Ok(bytes) = tokio::fs::read(&file).await {
                    let content_type = match file.extension().and_then(|ext| ext.to_str()) {
                        Some("html") => "text/html; charset=utf-8",
                        Some("js" | "mjs") => "text/javascript; charset=utf-8",
                        Some("css") => "text/css; charset=utf-8",
                        Some("svg") => "image/svg+xml",
                        Some("png") => "image/png",
                        Some("webp") => "image/webp",
                        Some("woff2") => "font/woff2",
                        Some("json" | "map") => "application/json; charset=utf-8",
                        Some("ico") => "image/x-icon",
                        Some("wasm") => "application/wasm",
                        _ => "application/octet-stream",
                    };
                    return bytes_response(bytes, content_type);
                }
            }
        }
    }
    error_response(StatusCode::NOT_FOUND, "not found")
}

fn bytes_response(body: Vec<u8>, mime: &'static str) -> Response {
    no_store(([(header::CONTENT_TYPE, mime)], body).into_response())
}

fn no_store(mut response: Response) -> Response {
    response
        .headers_mut()
        .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
    response
}

fn success(value: Value) -> Response {
    no_store(Json(json!({"ok": true, "result": value})).into_response())
}

fn error_response(status: StatusCode, message: impl Into<String>) -> Response {
    no_store((status, Json(json!({"ok": false, "error": message.into()}))).into_response())
}

fn library_error(error: LibraryError, issues: bool) -> Response {
    match error {
        LibraryError::Notation(error) if issues => no_store(
            (
                StatusCode::BAD_REQUEST,
                Json(json!({"ok": false, "error": error.to_string(), "issues": error.0})),
            )
                .into_response(),
        ),
        LibraryError::Notation(_) | LibraryError::Input(_) => {
            error_response(StatusCode::BAD_REQUEST, error.to_string())
        }
        _ => error_response(StatusCode::INTERNAL_SERVER_ERROR, error.to_string()),
    }
}
