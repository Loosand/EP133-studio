use crate::events::{lock, Events};
use koii_device::{backup_device, latest_backup, pcm_to_wav, DeviceFiles, Progress, Sound};
use koii_notation::note_name;
use koii_studio::LibraryError;
use serde_json::{json, Value};
use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};

struct State {
    home: PathBuf,
    cache: Mutex<Option<Vec<Sound>>>,
    events: Events,
    files: DeviceFiles,
    backup: Mutex<Backup>,
}

#[derive(Default)]
struct Backup {
    running: bool,
    cancel: Arc<AtomicBool>,
    progress: Option<Progress>,
}

struct BackupStatus {
    running: bool,
    progress: Option<Progress>,
    latest: Option<PathBuf>,
}

#[derive(Clone)]
pub struct Samples(Arc<State>);

impl Samples {
    pub fn new(home: PathBuf, events: Events) -> Self {
        Self(Arc::new(State {
            home,
            cache: Mutex::new(None),
            events,
            files: DeviceFiles::default(),
            backup: Mutex::default(),
        }))
    }

    pub fn start_backup(&self) -> Result<String, LibraryError> {
        let mut job = lock(&self.0.backup);
        if job.running {
            return Ok("a backup is already running".to_owned());
        }
        let root = self.0.home.join("backups");
        let note = latest_backup(&root)
            .and_then(|path| {
                path.file_name()
                    .map(|name| name.to_string_lossy().into_owned())
            })
            .map_or_else(
                || " (the first one reads everything, roughly 20 minutes for 30 MB)".to_owned(),
                |name| format!("; unchanged samples are copied from {name}"),
            );
        job.running = true;
        let cancel = Arc::new(AtomicBool::new(false));
        job.cancel = cancel.clone();
        job.progress = Some(Progress::with_message("starting", ""));
        let state = self.0.clone();
        let thread = std::thread::Builder::new()
            .name("koii-studio-backup".to_owned())
            .spawn(move || {
                if let Err(error) = backup_device(&state.files, &root, &cancel, |progress| {
                    state.backup_progress(progress);
                }) {
                    state.backup_progress(Progress::with_message("failed", error.to_string()));
                }
                lock(&state.backup).running = false;
            });
        if let Err(error) = thread {
            *job = Backup::default();
            return Err(LibraryError::Input(format!(
                "couldn't start backup: {error}"
            )));
        }
        Ok(format!(
            "backup started in the background{note}. Progress shows in the visualiser and in status()"
        ))
    }

    pub fn cancel_backup(&self) -> &'static str {
        let job = lock(&self.0.backup);
        if !job.running {
            return "no backup is running";
        }
        job.cancel.store(true, Ordering::Release);
        "cancelling the backup after the current sample"
    }

    pub fn backup_status(&self) -> Value {
        let BackupStatus {
            running,
            progress,
            latest,
        } = self.backup_snapshot();
        json!({
            "running": running,
            "stage": progress.as_ref().map(|progress| progress.stage),
            "done": progress.as_ref().map_or(0, |progress| progress.done),
            "total": progress.as_ref().map_or(0, |progress| progress.total),
            "message": progress.as_ref().map_or("", |progress| progress.message.as_str()),
            "latest": latest,
        })
    }

    pub fn backup_status_text(&self) -> String {
        let BackupStatus {
            running,
            progress,
            latest,
        } = self.backup_snapshot();
        if let Some(progress) = progress.as_ref().filter(|_| running) {
            return format!(
                "backup running: {} {}/{} {}",
                progress.stage, progress.done, progress.total, progress.message
            );
        }
        let mut status = latest.map_or_else(
            || "no complete backup yet".to_owned(),
            |path| format!("latest complete backup: {}", path.display()),
        );
        if let Some(progress) = progress {
            status.push_str(&format!(
                "; last run: {}, {}",
                progress.stage, progress.message
            ));
        }
        status
    }

    fn backup_snapshot(&self) -> BackupStatus {
        let (running, progress) = {
            let job = lock(&self.0.backup);
            (job.running, job.progress.clone())
        };
        BackupStatus {
            running,
            progress,
            latest: latest_backup(&self.0.home.join("backups")),
        }
    }

    pub async fn listing(&self, refresh: bool) -> Result<Value, LibraryError> {
        let state = self.0.clone();
        blocking(move || state.listing(refresh)).await
    }

    pub async fn summary(&self, query: Option<String>) -> Result<String, LibraryError> {
        let listing = self.listing(false).await?;
        let needle = query.as_deref().unwrap_or("").to_lowercase();
        let matches: Vec<_> = listing["sounds"]
            .as_array()
            .into_iter()
            .flatten()
            .filter(|sound| {
                sound["name"]
                    .as_str()
                    .unwrap_or("")
                    .to_lowercase()
                    .contains(&needle)
            })
            .collect();
        let mut header = format!(
            "{} sounds, {} empty slots, {:.1} MB of audio",
            listing["occupied"],
            listing["empty"],
            listing["bytes"].as_f64().unwrap_or_default() / 1e6,
        );
        if let Some(query) = query.filter(|q| !q.is_empty()) {
            header.push_str(&format!("; {} match '{query}'", matches.len()));
        }
        let mut lines = vec![header];
        for sound in matches.iter().take(60) {
            let slot = sound["slot"].as_u64().unwrap_or_default();
            let name = sound["name"].as_str().unwrap_or("");
            let seconds = sound["seconds"].as_f64().unwrap_or_default();
            let mut extras = Vec::new();
            if let Some(root) = sound["root"].as_str() {
                extras.push(format!("root {root}"));
            }
            if let Some(mode) = sound["playmode"].as_str().filter(|mode| !mode.is_empty()) {
                extras.push(mode.to_owned());
            }
            if sound["channels"].as_i64() == Some(2) {
                extras.push("stereo".to_owned());
            }
            let extra = if extras.is_empty() {
                String::new()
            } else {
                format!("  {}", extras.join(" · "))
            };
            lines.push(format!("  {slot:>3}  {name:<20} {seconds:.2}s{extra}"));
        }
        if matches.len() > 60 {
            lines.push(format!(
                "  … and {} more (narrow it with a search)",
                matches.len() - 60
            ));
        }
        Ok(lines.join("\n"))
    }

    pub async fn wav(&self, slot: u16) -> Result<(Vec<u8>, String), LibraryError> {
        let state = self.0.clone();
        blocking(move || {
            let (pcm, sound) = state.files.read_sound(slot).map_err(device)?;
            let wav = pcm_to_wav(&pcm, sound.sample_rate(), sound.channels()).map_err(device)?;
            Ok((wav, sound.name))
        })
        .await
    }

    pub async fn audition(&self, slot: u16) -> Result<String, LibraryError> {
        let state = self.0.clone();
        blocking(move || {
            state.files.audition(slot).map_err(device)?;
            Ok(format!("playing slot {slot} on the EP-133"))
        })
        .await
    }

    pub async fn suggest_slot(&self) -> Result<u16, LibraryError> {
        let state = self.0.clone();
        blocking(move || {
            let sounds = state.sounds(false)?;
            let busy: std::collections::BTreeSet<_> =
                sounds.iter().map(|sound| sound.slot).collect();
            (600..=999)
                .chain(1..600)
                .find(|slot| !busy.contains(slot))
                .ok_or_else(|| {
                    LibraryError::Input("there are no empty slots on the device".to_owned())
                })
        })
        .await
    }
}

impl State {
    fn backup_progress(&self, progress: Progress) {
        let mut job = lock(&self.backup);
        self.events.publish("backup", json!({
            "stage": progress.stage, "done": progress.done, "total": progress.total,
            "message": progress.message, "bytes_read": progress.bytes_read, "reused": progress.reused,
        }));
        job.progress = Some(progress);
    }

    fn sounds(&self, refresh: bool) -> Result<Vec<Sound>, LibraryError> {
        let mut cache = lock(&self.cache);
        if cache.is_none() || refresh {
            let sounds = self.files.list_sounds(true).map_err(device)?;
            self.events
                .publish("samples", json!({"stage": "listed", "count": sounds.len()}));
            *cache = Some(sounds);
        }
        Ok(cache.as_ref().cloned().unwrap_or_default())
    }

    fn listing(&self, refresh: bool) -> Result<Value, LibraryError> {
        let sounds = self.sounds(refresh)?;
        let path = self.home.join("uploads.json");
        let uploads: BTreeMap<u16, Value> = match fs::read(&path) {
            Ok(bytes) => serde_json::from_slice(&bytes)
                .map_err(|source| LibraryError::Json { path, source })?,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => BTreeMap::new(),
            Err(source) => return Err(LibraryError::Io { path, source }),
        };
        let items: Vec<_> = sounds
            .iter()
            .map(|sound| {
                let ours = uploads.get(&sound.slot).is_some_and(|entry| {
                    sound.crc().is_some_and(|crc| {
                        entry["crc"].as_u64() == Some(u64::from(crc))
                            || entry["device_crc"].as_u64() == Some(u64::from(crc))
                    })
                });
                describe(sound, ours)
            })
            .collect();
        let bytes: u64 = sounds.iter().map(|sound| u64::from(sound.bytes)).sum();
        Ok(
            json!({"sounds": items, "occupied": sounds.len(), "empty": 999 - sounds.len(), "bytes": bytes}),
        )
    }
}

fn describe(sound: &Sound, ours: bool) -> Value {
    let root = sound.metadata["sound.rootnote"]
        .as_f64()
        .filter(|n| (0.0..=127.0).contains(n))
        .map(|n| note_name(n as u8));
    json!({
        "slot": sound.slot, "name": sound.name, "bytes": sound.bytes,
        "seconds": (sound.seconds() * 1000.0).round_ties_even() / 1000.0,
        "channels": sound.channels(), "samplerate": sound.sample_rate(), "root": root,
        "playmode": sound.metadata["sound.playmode"], "crc": sound.crc(), "ours": ours,
    })
}

async fn blocking<T: Send + 'static>(
    job: impl FnOnce() -> Result<T, LibraryError> + Send + 'static,
) -> Result<T, LibraryError> {
    tokio::task::spawn_blocking(job)
        .await
        .map_err(|error| LibraryError::Input(format!("device task failed: {error}")))?
}

fn device(error: koii_device::DeviceError) -> LibraryError {
    LibraryError::Input(error.to_string())
}
