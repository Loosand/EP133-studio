use crate::events::Events;
use crate::factory::FactoryIndex;
use crate::sources::Sources;
use crate::studio::{SharedStudio, Studio};
use crate::uploads::UploadInput;
use axum::{
    body::{self, Body, Bytes},
    extract::{Request, State},
    http::{header, HeaderMap, HeaderValue, Method, StatusCode, Uri},
    response::{IntoResponse, Response},
    Json, Router,
};
use base64::{engine::general_purpose::STANDARD, Engine as _};
use koii_device::{pcm_to_wav, DEVICE_RATE};
use koii_studio::{design, kit, synth, variation, LibraryError};
use serde_json::{json, Map, Value};
use std::convert::Infallible;
use std::io;
use std::path::Path;
use std::sync::Arc;
use std::time::Duration;
use tokio::{
    net::TcpListener,
    sync::{broadcast, Mutex, Semaphore},
};

const MAX_BODY_BYTES: usize = 24_000_000;
const PORT_ATTEMPTS: u16 = 10;
pub(crate) static PREVIEW_WORKERS: Semaphore = Semaphore::const_new(2);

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
    let activity = if !matches!(
        command,
        Command::Check
            | Command::Arrangement
            | Command::DesignNew
            | Command::DesignPreset
            | Command::DesignGet
            | Command::DesignLibrary
            | Command::DesignForSlot
            | Command::BouncePlan
            | Command::Sound(
                SoundCommand::Preview
                    | SoundCommand::Source
                    | SoundCommand::SourceDesign
                    | SoundCommand::Vary
                    | SoundCommand::Morph
                    | SoundCommand::Kit
            )
            | Command::Device(
                DeviceCommand::Listing
                    | DeviceCommand::SuggestSlot
                    | DeviceCommand::BackupStatus
                    | DeviceCommand::KitStatus
                    | DeviceCommand::Pads
                    | DeviceCommand::Project
                    | DeviceCommand::Packs
            )
    ) {
        Some(Value::Object(
            body.iter()
                .filter(|(key, value)| {
                    *key != "pcm" && *key != "wav" && !value.is_array() && !value.is_object()
                })
                .map(|(key, value)| (key.clone(), value.clone()))
                .collect(),
        ))
    } else {
        None
    };
    let (mut studio, result) = match command {
        Command::Sound(operation) => {
            let result = sound_command(studio, operation, body).await;
            (studio.lock().await, result)
        }
        Command::Device(operation) => {
            let result = operation.run(studio, &body).await;
            (studio.lock().await, result)
        }
        _ => {
            let mut studio = studio.lock().await;
            let result = command.run(&mut studio, &body);
            (studio, result)
        }
    };
    if let Some(arguments) = activity {
        studio.activity(
            "browser",
            &name,
            arguments,
            result
                .as_ref()
                .map(|value| value.as_str().or_else(|| value["message"].as_str())),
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
    BouncePlan,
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
            "sample_directory" => Self::Device(DeviceCommand::SampleDirectory),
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
            "upload_sample" => Self::Device(DeviceCommand::UploadSample),
            "sample_rename" => Self::Device(DeviceCommand::RenameSample),
            "delete_upload" => Self::Device(DeviceCommand::DeleteUpload),
            "pads" => Self::Device(DeviceCommand::Pads),
            "pad_set" => Self::Device(DeviceCommand::SetPad),
            "pad_trim" => Self::Device(DeviceCommand::TrimPad),
            "pad_undo" => Self::Device(DeviceCommand::UndoPad),
            "project" => Self::Device(DeviceCommand::Project),
            "project_open" => Self::Device(DeviceCommand::OpenProject),
            "packs" => Self::Device(DeviceCommand::Packs),
            "pack_install" => Self::Device(DeviceCommand::InstallPack),
            "pack_remove" => Self::Device(DeviceCommand::RemovePack),
            "design_vary" => Self::Sound(SoundCommand::Vary),
            "design_morph" => Self::Sound(SoundCommand::Morph),
            "kit" => Self::Sound(SoundCommand::Kit),
            "kit_upload" => Self::Device(DeviceCommand::UploadKit),
            "kit_status" => Self::Device(DeviceCommand::KitStatus),
            "design_upload" => Self::Device(DeviceCommand::UploadDesign),
            "sound_settings" => Self::Device(DeviceCommand::SoundSettings),
            "source_add" => Self::Sound(SoundCommand::AddSource),
            "source_save_edit" => Self::Sound(SoundCommand::SaveEdit),
            "source_chop" => Self::Sound(SoundCommand::Chop),
            "source_rename" => Self::Sound(SoundCommand::RenameSource),
            "source_delete" => Self::Sound(SoundCommand::DeleteSource),
            "source_upload" => Self::Device(DeviceCommand::UploadSource),
            "slices_upload" => Self::Device(DeviceCommand::UploadSlices),
            "bounce_plan" => Self::BouncePlan,
            "bounce_save" => Self::Sound(SoundCommand::SaveBounce),
            "bounce_upload" => Self::Device(DeviceCommand::UploadBounce),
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
            Self::BouncePlan => studio.bounce_plan(required("what")?)?,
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
    SampleDirectory,
    SuggestSlot,
    PlaySample,
    Backup,
    BackupStatus,
    CancelBackup,
    UploadSample,
    RenameSample,
    DeleteUpload,
    Pads,
    SetPad,
    TrimPad,
    UndoPad,
    Project,
    OpenProject,
    Packs,
    InstallPack,
    RemovePack,
    UploadDesign,
    SoundSettings,
    UploadKit,
    KitStatus,
    UploadSource,
    UploadSlices,
    UploadBounce,
}

impl DeviceCommand {
    async fn run(
        self,
        studio: &SharedStudio,
        body: &Map<String, Value>,
    ) -> Result<Value, LibraryError> {
        let (samples, pads, packs, uploads) = {
            let studio = studio.lock().await;
            (
                studio.samples(),
                studio.pads(),
                studio.packs(),
                studio.uploads(),
            )
        };
        let slot = || {
            required_present(body, "slot")?;
            integer(body, "slot", 0, "sample slots are 1–999")
        };
        let project = || {
            required_present(body, "project")?;
            integer(body, "project", 0, "projects are 1–9")
        };
        let optional = |key: &str| body.get(key).and_then(Value::as_str).map(str::to_owned);
        let named = |key: &str| required_text(body, key).map(str::to_owned);
        let optional_slot = || read_slot(body, "slot");
        let first_slot = || read_slot(body, "first_slot");
        match self {
            Self::Listing => {
                samples
                    .listing(body.get("refresh").is_some_and(truthy))
                    .await
            }
            Self::SampleDirectory => {
                samples
                    .directory(body.get("refresh").is_some_and(truthy))
                    .await
            }
            Self::SuggestSlot => Ok(json!(samples.suggest_slot().await?)),
            Self::Backup => Ok(json!(samples.start_backup()?)),
            Self::BackupStatus => Ok(samples.backup_status()),
            Self::CancelBackup => Ok(json!(samples.cancel_backup())),
            Self::PlaySample => Ok(json!(samples.audition(slot()?).await?)),
            Self::UploadSample => {
                let slot = slot()?;
                let pcm = decode_audio(body, "pcm")?;
                let name = default_text(body, "name", "koii sound").to_owned();
                let channels = integer(body, "channels", 1, "channels must be 1 or 2")?;
                let settings = body
                    .get("settings")
                    .filter(|value| !value.is_null())
                    .cloned();
                if body.get("only_empty").is_some_and(truthy) {
                    samples
                        .upload_empty(slot, pcm, name, channels, settings)
                        .await
                } else {
                    samples.upload(slot, pcm, name, channels, settings).await
                }
            }
            Self::RenameSample => {
                samples
                    .rename(slot()?, named("name")?, named("expected_name")?)
                    .await
            }
            Self::DeleteUpload => Ok(json!(uploads.delete(slot()?).await?)),
            Self::Pads => pads.get(optional("group"), optional("pad")).await,
            Self::SetPad => {
                let pad = named("pad")?;
                let settings = required_present(body, "settings")?.clone();
                if body.contains_key("project") {
                    pads.set_in_project(project()?, pad, settings).await
                } else {
                    pads.set(pad, settings).await
                }
            }
            Self::TrimPad => {
                let frame = |key| {
                    required_present(body, key)?
                        .as_u64()
                        .and_then(|n| u32::try_from(n).ok())
                        .ok_or_else(|| {
                            LibraryError::Input(format!("{key} must be a nonnegative frame number"))
                        })
                };
                pads.trim_in_project(
                    project()?,
                    named("pad")?,
                    slot()?,
                    frame("start")?,
                    frame("end")?,
                )
                .await
            }
            Self::UndoPad => pads.undo().await,
            Self::Project => Ok(json!({"project": pads.active_project().await?})),
            Self::OpenProject => pads.open_project(project()?).await,
            Self::Packs => Ok(json!({"packs": packs.listing().await?, "status": packs.status()})),
            Self::InstallPack => {
                packs
                    .start_install(required_text(body, "name")?, project()?, studio.clone())
                    .await
            }
            Self::RemovePack => packs.start_remove(required_text(body, "name")?).await,
            Self::UploadDesign => {
                uploads
                    .send(
                        UploadInput::Design(required_present(body, "design")?.clone()),
                        optional_slot()?,
                        None,
                    )
                    .await
            }
            Self::SoundSettings => {
                samples
                    .change_instrument(slot()?, required_present(body, "instrument")?.clone())
                    .await
            }
            Self::UploadKit => {
                uploads
                    .start_kit(
                        default_text(body, "style", "custom"),
                        first_slot()?,
                        body.get("designs")
                            .and_then(Value::as_array)
                            .map(Vec::as_slice),
                    )
                    .await
            }
            Self::KitStatus => Ok(uploads.status()),
            Self::UploadSource => {
                uploads
                    .send(
                        UploadInput::Source {
                            id: named("id")?,
                            playmode: default_text(body, "playmode", "oneshot").to_owned(),
                            root: body.get("root").cloned().unwrap_or_else(|| json!("auto")),
                            loop_mode: default_text(body, "loop", "off").to_owned(),
                        },
                        optional_slot()?,
                        None,
                    )
                    .await
            }
            Self::UploadSlices => {
                required_present(body, "ids")?;
                let ids = parse_strings(body, "ids")?;
                uploads.start_slices(&ids, first_slot()?).await
            }
            Self::UploadBounce => {
                uploads
                    .send(UploadInput::Bounce(named("id")?), optional_slot()?, None)
                    .await
            }
        }
    }
}

#[derive(Clone, Copy)]
enum SoundCommand {
    Preview,
    Source,
    SourceDesign,
    AddSource,
    SaveEdit,
    RenameSource,
    DeleteSource,
    Chop,
    SaveBounce,
    Vary,
    Morph,
    Kit,
}

async fn sound_command(
    studio: &SharedStudio,
    command: SoundCommand,
    body: Map<String, Value>,
) -> Result<Value, LibraryError> {
    let (sources, factory, events) = {
        let studio = studio.lock().await;
        (studio.sources(), studio.factory(), studio.events())
    };
    let worker = PREVIEW_WORKERS
        .acquire()
        .await
        .map_err(|error| LibraryError::Internal(error.to_string()))?;
    tokio::task::spawn_blocking(move || {
        let _worker = worker;
        let result = command.run(&sources, &factory, &body)?;
        if matches!(
            command,
            SoundCommand::AddSource
                | SoundCommand::SaveEdit
                | SoundCommand::Chop
                | SoundCommand::SaveBounce
        ) {
            designs_changed(&events);
        }
        Ok(result)
    })
    .await
    .map_err(|error| LibraryError::Internal(format!("sound task failed: {error}")))?
}

impl SoundCommand {
    fn run(
        self,
        sources: &Sources,
        factory: &FactoryIndex,
        body: &Map<String, Value>,
    ) -> Result<Value, LibraryError> {
        match self {
            Self::Preview => {
                let design = required_present(body, "design")?;
                let rendered = synth::preview(design, |id| sources.load(id))?;
                let similar = if body.get("similar").is_none_or(truthy) {
                    factory.nearest(&rendered.pcm, rendered.channels, 3)
                } else {
                    Vec::new()
                };
                return Ok(json!({
                    "design": rendered.design, "wav": encoded_wav(&rendered.pcm, rendered.channels)?,
                    "analysis": rendered.analysis, "device": rendered.device, "similar": similar,
                    "fingerprints": factory.status(),
                }));
            }
            Self::Vary => {
                return Ok(json!(variation::vary(
                    required_present(body, "design")?,
                    numeric(body, "amount", Some(0.3))?,
                    &parse_strings(body, "locks")?,
                    numeric(body, "count", Some(1.0))? as i64,
                    body.get("seed")
                        .filter(|v| !v.is_null())
                        .map(|v| v
                            .as_i64()
                            .map_or_else(|| numeric_value(v, "seed").map(|v| v as i64), Ok))
                        .transpose()?,
                )?))
            }
            Self::Morph => {
                return variation::morph(
                    required_present(body, "a")?,
                    required_present(body, "b")?,
                    numeric(body, "t", None)?,
                )
            }
            Self::Kit => return Ok(json!(kit::kit(required_text(body, "style")?)?)),
            Self::AddSource => {
                return sources.add_wav(
                    &decode_audio(body, "wav")?,
                    default_text(body, "name", "recording"),
                    default_text(body, "origin", "file"),
                )
            }
            Self::SaveBounce => {
                return sources.save_bounce(
                    &decode_audio(body, "wav")?,
                    default_text(body, "name", "bounce"),
                    numeric(body, "bars", None)?,
                    numeric(body, "bpm", None)?,
                    numeric(body, "latency", Some(0.0))?,
                )
            }
            _ => (),
        }
        let id = required_text(body, "id")?;
        match self {
            Self::SourceDesign => sources.design(id, default_text(body, "name", "resampled")),
            Self::Source => {
                let audio = sources.load(id)?;
                let edited = synth::preview_source(&audio, edits(body)?)?;
                Ok(json!({
                    "info": sources.info(id)?, "wav": encoded_wav(&edited.pcm, edited.channels)?,
                    "analysis": edited.analysis, "onsets": edited.onsets, "fits_device": edited.fits_device,
                }))
            }
            Self::SaveEdit => {
                sources.save_edit(id, edits(body)?, body.get("name").and_then(Value::as_str))
            }
            Self::RenameSource => sources.rename(id, required_text(body, "name")?),
            Self::DeleteSource => {
                sources.delete(id)?;
                Ok(Value::Null)
            }
            Self::Chop => {
                let starts = body
                    .get("starts")
                    .filter(|value| !value.is_null())
                    .map(|value| {
                        let starts = value.as_array().ok_or_else(|| {
                            LibraryError::Input("starts must be a list".to_owned())
                        })?;
                        starts
                            .iter()
                            .map(|value| numeric_value(value, "start"))
                            .collect::<Result<Vec<_>, _>>()
                    })
                    .transpose()?;
                let slices = body
                    .get("slices")
                    .filter(|value| !value.is_null())
                    .map(|value| numeric_value(value, "slices").map(|n| n as i64))
                    .transpose()?;
                Ok(json!(sources.chop(
                    id,
                    edits(body)?,
                    starts.as_deref(),
                    slices,
                    numeric(body, "sensitivity", Some(0.5))?
                )?))
            }
            _ => unreachable!("sound commands without a source ID are handled above"),
        }
    }
}

pub(crate) fn designs_changed(events: &Events) {
    events.publish("designs", json!({"stage": "changed"}));
}

fn edits(body: &Map<String, Value>) -> Result<&[Value], LibraryError> {
    match body.get("edits").filter(|items| truthy(items)) {
        None => Ok(&[]),
        Some(steps) => steps
            .as_array()
            .map(Vec::as_slice)
            .ok_or_else(|| LibraryError::Input("edits must be a list".to_owned())),
    }
}

fn parse_strings(body: &Map<String, Value>, key: &str) -> Result<Vec<String>, LibraryError> {
    let Some(value) = body.get(key).filter(|value| truthy(value)) else {
        return Ok(Vec::new());
    };
    let list = value
        .as_array()
        .ok_or_else(|| LibraryError::Input(format!("{key} must be a list")))?;
    list.iter()
        .map(|value| {
            value
                .as_str()
                .map(str::to_owned)
                .ok_or_else(|| LibraryError::Input(format!("{key} must contain text")))
        })
        .collect()
}

fn decode_audio(body: &Map<String, Value>, key: &str) -> Result<Vec<u8>, LibraryError> {
    STANDARD
        .decode(required_text(body, key)?)
        .map_err(|error| LibraryError::Input(format!("'{key}' must be base64-encoded ({error})")))
}

fn required_text<'a>(body: &'a Map<String, Value>, key: &str) -> Result<&'a str, LibraryError> {
    required_present(body, key)?
        .as_str()
        .ok_or_else(|| LibraryError::Input(format!("'{key}' must be text")))
}

fn default_text<'a>(body: &'a Map<String, Value>, key: &str, default: &'a str) -> &'a str {
    body.get(key)
        .and_then(Value::as_str)
        .filter(|value| !value.is_empty())
        .unwrap_or(default)
}

fn numeric(
    body: &Map<String, Value>,
    key: &str,
    default: Option<f64>,
) -> Result<f64, LibraryError> {
    match body.get(key) {
        Some(value) => numeric_value(value, key),
        None => default.ok_or_else(|| LibraryError::Input(format!("'{key}' is required"))),
    }
}

fn numeric_value(value: &Value, key: &str) -> Result<f64, LibraryError> {
    value
        .as_f64()
        .or_else(|| value.as_str().and_then(|value| value.trim().parse().ok()))
        .or_else(|| value.as_bool().map(|value| f64::from(u8::from(value))))
        .filter(|value| value.is_finite())
        .ok_or_else(|| LibraryError::Input(format!("'{key}' must be a number")))
}

fn read_slot(body: &Map<String, Value>, key: &str) -> Result<Option<u16>, LibraryError> {
    if body
        .get(key)
        .is_none_or(|value| value.is_null() || *value == "")
    {
        return Ok(None);
    }
    integer(body, key, 0, "sample slots are 1–999").map(Some)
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
    let preview = form_urlencoded::parse(uri.query().unwrap_or_default().as_bytes())
        .any(|(name, value)| name == "preview" && value == "1");
    let slot = form_urlencoded::parse(uri.query().unwrap_or_default().as_bytes())
        .find(|(name, value)| name == "slot" && !value.is_empty())
        .map(|(_, value)| value);
    let slot = match slot.as_deref().unwrap_or("0").trim().parse::<u16>() {
        Ok(slot) => slot,
        Err(_) => return error_response(StatusCode::BAD_REQUEST, "sample slots are 1–999"),
    };
    let samples = studio.lock().await.samples();
    let result = if preview {
        samples.wave_preview(slot).await
    } else {
        samples.wav(slot).await
    };
    match result {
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

include!(concat!(env!("OUT_DIR"), "/workbench.rs"));

async fn static_file(path: &str) -> Response {
    let name = if path == "/" {
        "index.html"
    } else {
        path.trim_start_matches('/')
    };

    if cfg!(debug_assertions) {
        let root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../studio/dist");
        if let Ok(root) = tokio::fs::canonicalize(root).await {
            if let Ok(file) = tokio::fs::canonicalize(root.join(name)).await {
                if file.starts_with(&root) && file.is_file() {
                    if let Ok(bytes) = tokio::fs::read(&file).await {
                        return bytes_response(bytes, content_type(&file));
                    }
                }
            }
        }
    }

    if let Ok(index) = WORKBENCH_ASSETS.binary_search_by_key(&name, |&(name, _)| name) {
        let body = Body::from(Bytes::from_static(WORKBENCH_ASSETS[index].1));
        return no_store(
            (
                [(header::CONTENT_TYPE, content_type(Path::new(name)))],
                body,
            )
                .into_response(),
        );
    }
    if name == "index.html" {
        return error_response(
            StatusCode::SERVICE_UNAVAILABLE,
            "Build the workbench with 'pnpm --dir apps/studio build' and rebuild koii-studio-server.",
        );
    }
    error_response(StatusCode::NOT_FOUND, "not found")
}

fn content_type(path: &Path) -> &'static str {
    match path.extension().and_then(|ext| ext.to_str()) {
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
    }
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
