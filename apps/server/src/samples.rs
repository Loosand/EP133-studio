use crate::events::{lock, Events};
use chrono::Local;
use koii_device::{
    backed_up_pcm, backup_device, clean_sample_name, latest_backup, pcm_to_wav, validate_upload,
    wav_for_device, DeviceFiles, Progress, Sound, UploadProgress, DEVICE_RATE,
};
use koii_notation::note_name;
use koii_studio::{design, LibraryError};
use serde_json::{json, Map, Value};
use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};

#[cfg(test)]
pub(crate) mod tests;

struct State {
    home: PathBuf,
    cache: Mutex<SampleCache>,
    preview_revision: AtomicU64,
    events: Events,
    files: DeviceFiles,
    backup: Mutex<Backup>,
    writer: Mutex<Option<String>>,
    operation: Mutex<()>,
}

#[derive(Default)]
struct SampleCache {
    details: Option<Vec<Sound>>,
    directory: Option<Vec<Sound>>,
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

type Uploads = BTreeMap<u16, Value>;

#[derive(Clone)]
pub struct Samples(Arc<State>);

/// The only writer allowed to issue sample operations until all clones drop.
pub struct SampleBatch(Arc<Batch>);

struct Batch {
    samples: Samples,
}

impl Drop for Batch {
    fn drop(&mut self) {
        *lock(&self.samples.0.writer) = None;
    }
}

impl SampleBatch {
    pub async fn upload(
        &self,
        slot: u16,
        pcm: Vec<u8>,
        name: String,
        channels: u16,
        settings: Option<Value>,
    ) -> Result<Value, LibraryError> {
        let batch = self.0.clone();
        blocking(move || {
            batch
                .samples
                .0
                .upload(slot, &pcm, &name, channels, settings, false)
        })
        .await
    }

    pub async fn delete_upload_if_ours(&self, slot: u16) -> Result<bool, LibraryError> {
        let batch = self.0.clone();
        blocking(move || batch.samples.0.delete_upload(slot, true)).await
    }
}

impl Samples {
    pub fn new(home: PathBuf, events: Events) -> Self {
        Self::with_device(home, events, DeviceFiles::default())
    }

    pub fn with_device(home: PathBuf, events: Events, files: DeviceFiles) -> Self {
        Self(Arc::new(State {
            home,
            cache: Mutex::default(),
            preview_revision: AtomicU64::default(),
            events,
            files,
            backup: Mutex::default(),
            writer: Mutex::default(),
            operation: Mutex::default(),
        }))
    }

    pub fn claim_batch(&self, owner: impl Into<String>) -> Result<SampleBatch, LibraryError> {
        let mut writer = lock(&self.0.writer);
        if let Some(owner) = writer.as_deref() {
            return Err(LibraryError::Input(if owner == "a backup" {
                "wait for the backup to finish".to_owned()
            } else {
                format!("{owner} is still writing to the device; wait for it to finish")
            }));
        }
        *writer = Some(owner.into());
        Ok(SampleBatch(Arc::new(Batch {
            samples: self.clone(),
        })))
    }

    pub fn start_backup(&self) -> Result<String, LibraryError> {
        let mut job = lock(&self.0.backup);
        if job.running {
            return Ok("a backup is already running".to_owned());
        }
        let _batch = self.claim_batch("a backup")?;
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
                let batch = _batch;
                if let Err(error) = backup_device(&state.files, &root, &cancel, |progress| {
                    state.backup_progress(progress);
                }) {
                    state.backup_progress(Progress::with_message("failed", error.to_string()));
                }
                lock(&state.backup).running = false;
                drop(batch);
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
        blocking(move || state.listing(refresh, false)).await
    }

    pub async fn directory(&self, refresh: bool) -> Result<Value, LibraryError> {
        let state = self.0.clone();
        blocking(move || state.listing(refresh, true)).await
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

    pub async fn wave_preview(&self, slot: u16) -> Result<(Vec<u8>, String), LibraryError> {
        let state = self.0.clone();
        let revision = state.preview_revision.fetch_add(1, Ordering::Relaxed) + 1;
        blocking(move || {
            let current = || state.preview_revision.load(Ordering::Relaxed) == revision;
            if let Some((crc, pcm)) =
                backed_up_pcm(&state.home.join("backups"), slot).filter(|_| current())
            {
                if let Ok(info) = state.files.sound_info(slot) {
                    if current() && info.crc() == Some(crc) && info.bytes as usize == pcm.len() {
                        let wav = pcm_to_wav(&pcm, info.sample_rate(), info.channels())
                            .map_err(device)?;
                        return Ok((wav, info.name));
                    }
                }
            }
            let (pcm, sound) = state
                .files
                .read_sound_while(slot, current)
                .map_err(device)?;
            let wav = pcm_to_wav(&pcm, sound.sample_rate(), sound.channels()).map_err(device)?;
            Ok((wav, sound.name))
        })
        .await
    }

    pub async fn audition(&self, slot: u16) -> Result<String, LibraryError> {
        let state = self.0.clone();
        state.preview_revision.fetch_add(1, Ordering::Relaxed);
        blocking(move || {
            state.files.audition(slot).map_err(device)?;
            Ok(format!("playing slot {slot} on the EP-133"))
        })
        .await
    }

    pub async fn suggest_slot(&self) -> Result<u16, LibraryError> {
        self.suggest_slot_excluding(&BTreeSet::new()).await
    }

    pub async fn suggest_slot_excluding(
        &self,
        excluded: &BTreeSet<u16>,
    ) -> Result<u16, LibraryError> {
        let state = self.0.clone();
        let mut taken = excluded.clone();
        blocking(move || {
            taken.extend(state.slot_ids()?);
            suggest(taken)
        })
        .await
    }

    pub(super) fn names(&self) -> Result<BTreeMap<u16, String>, LibraryError> {
        Ok(self
            .0
            .sound_directory(false)?
            .into_iter()
            .map(|sound| (sound.slot, sound.name))
            .collect())
    }

    pub async fn upload(
        &self,
        slot: u16,
        pcm: Vec<u8>,
        name: String,
        channels: u16,
        settings: Option<Value>,
    ) -> Result<Value, LibraryError> {
        self.claim_batch("a sample upload")?
            .upload(slot, pcm, name, channels, settings)
            .await
    }

    pub async fn upload_file(
        &self,
        path: String,
        slot: Option<u16>,
        name: Option<String>,
        keep_stereo: bool,
    ) -> Result<Value, LibraryError> {
        let batch = self.claim_batch("a sample upload")?;
        blocking(move || {
            let path = expand_home(&path);
            if !path.is_file() {
                return Err(LibraryError::Input(format!(
                    "no file at {}",
                    path.display()
                )));
            }
            let file_name = path
                .file_name()
                .and_then(|base| base.to_str())
                .unwrap_or_default();
            let unreadable = |error: &dyn std::fmt::Display| {
                LibraryError::Input(format!(
                    "couldn't read {file_name} as a PCM WAV file ({error})"
                ))
            };
            let bytes = fs::read(&path).map_err(|error| unreadable(&error))?;
            let pcm = wav_for_device(&bytes, keep_stereo).map_err(|error| unreadable(&error))?;
            let state = &batch.0.samples.0;
            let slot = match slot.filter(|&slot| slot != 0) {
                Some(slot) => slot,
                None => suggest(state.slot_ids()?)?,
            };
            let stem = path
                .file_stem()
                .and_then(|stem| stem.to_str())
                .unwrap_or_default();
            let name = name
                .as_deref()
                .filter(|name| !name.is_empty())
                .unwrap_or(stem);
            state.upload(slot, &pcm.bytes, name, pcm.channels, None, false)
        })
        .await
    }

    pub async fn delete_upload(&self, slot: u16) -> Result<String, LibraryError> {
        let batch = self.claim_batch("a sample deletion")?;
        blocking(move || batch.0.samples.0.delete_upload(slot, false)).await?;
        Ok(format!("deleted koii studio's upload in slot {slot}"))
    }

    pub async fn upload_empty(
        &self,
        slot: u16,
        pcm: Vec<u8>,
        name: String,
        channels: u16,
        settings: Option<Value>,
    ) -> Result<Value, LibraryError> {
        let batch = self.claim_batch("a sample import")?;
        blocking(move || {
            batch
                .0
                .samples
                .0
                .upload(slot, &pcm, &name, channels, settings, true)
        })
        .await
    }

    pub async fn rename(
        &self,
        slot: u16,
        name: String,
        expected_name: String,
    ) -> Result<Value, LibraryError> {
        let batch = self.claim_batch("a sample rename")?;
        blocking(move || batch.0.samples.0.rename(slot, &name, &expected_name)).await
    }

    pub async fn change_instrument(
        &self,
        slot: u16,
        instrument: Value,
    ) -> Result<Value, LibraryError> {
        let batch = self.claim_batch("a sample settings change")?;
        blocking(move || batch.0.samples.0.change_instrument(slot, &instrument)).await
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
        if cache.details.is_none() || refresh {
            let sounds = self.files.list_sounds(true).map_err(device)?;
            self.events
                .publish("samples", json!({"stage": "listed", "count": sounds.len()}));
            cache.details = Some(sounds);
            cache.directory = None;
        }
        Ok(cache.details.clone().unwrap_or_default())
    }

    fn sound_directory(&self, refresh: bool) -> Result<Vec<Sound>, LibraryError> {
        let mut cache = lock(&self.cache);
        if !refresh {
            if let Some(sounds) = cache.details.as_ref().or(cache.directory.as_ref()) {
                return Ok(sounds.clone());
            }
        }
        let uploads = self.uploads()?;
        let sounds = self
            .files
            .list_sounds_with_metadata(|slot| uploads.contains_key(&slot))
            .map_err(device)?;
        cache.details = None;
        cache.directory = Some(sounds.clone());
        Ok(sounds)
    }

    fn slot_ids(&self) -> Result<BTreeSet<u16>, LibraryError> {
        Ok(self
            .sound_directory(false)?
            .into_iter()
            .map(|sound| sound.slot)
            .collect())
    }

    fn uploads(&self) -> Result<Uploads, LibraryError> {
        let path = self.home.join("uploads.json");
        match fs::read(&path) {
            Ok(bytes) => {
                serde_json::from_slice(&bytes).map_err(|source| LibraryError::Json { path, source })
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(BTreeMap::new()),
            Err(source) => Err(LibraryError::Io { path, source }),
        }
    }

    fn save_uploads(&self, uploads: &Uploads) -> Result<(), LibraryError> {
        save_json(&self.home.join("uploads.json"), uploads)
    }

    fn listing(&self, refresh: bool, directory: bool) -> Result<Value, LibraryError> {
        let sounds = if directory {
            self.sound_directory(refresh)?
        } else {
            self.sounds(refresh)?
        };
        let uploads = self.uploads()?;
        let items: Vec<_> = sounds
            .iter()
            .map(|sound| {
                let mut value =
                    if directory && sound.metadata.as_object().is_some_and(Map::is_empty) {
                        json!({"slot": sound.slot, "name": sound.name, "bytes": sound.bytes})
                    } else {
                        describe(sound)
                    };
                value["ours"] = json!(ours(sound, &uploads));
                value
            })
            .collect();
        let bytes: u64 = sounds.iter().map(|sound| u64::from(sound.bytes)).sum();
        Ok(
            json!({"sounds": items, "occupied": sounds.len(), "empty": 999 - sounds.len(), "bytes": bytes}),
        )
    }

    fn upload(
        &self,
        slot: u16,
        pcm: &[u8],
        name: &str,
        channels: u16,
        settings: Option<Value>,
        only_empty: bool,
    ) -> Result<Value, LibraryError> {
        if latest_backup(&self.home.join("backups")).is_none() {
            return Err(LibraryError::Input(
                "take a backup first (backup_device), so nothing can be lost".to_owned(),
            ));
        }
        let settings = object(settings)?;
        validate_upload(slot, pcm, channels, &settings).map_err(device)?;
        let seconds = pcm.len() as f64 / (2.0 * f64::from(channels) * f64::from(DEVICE_RATE));
        if seconds > 20.0 {
            return Err(LibraryError::Input(format!(
                "that's {seconds:.1}s; koii studio uploads at most 20s per sound"
            )));
        }
        if pcm.is_empty() {
            return Err(LibraryError::Input("there's no audio to upload".to_owned()));
        }

        let _operation = lock(&self.operation);
        let result = self.files.with_session("upload_sound", device, |session| {
            let occupied = session.sound(slot).map_err(device)?;
            if only_empty && occupied.is_some() {
                return Err(LibraryError::Input(format!("slot {slot} is occupied; refresh the library and choose an empty slot")));
            }
            let mut uploads = self.uploads()?;
            if let Some(sound) = occupied.as_ref().filter(|sound| !ours(sound, &uploads)) {
                let alternative = suggest(session.sound_slots().map_err(device)?.into_iter().collect())
                    .map(|slot| format!(" (e.g. {slot})")).unwrap_or_default();
                return Err(LibraryError::Input(format!(
                    "slot {slot} holds '{}', which koii studio didn't put there; choose an empty slot{alternative}",
                    sound.name
                )));
            }

            // Record the expected checksum durably before writing. Failed preflights
            // do not grant ownership, and incomplete writes can be retried safely.
            let crc = crc32fast::hash(pcm);
            let clean = clean_sample_name(name);
            let mut entry = json!({"name": clean, "crc": crc, "unfinished": true, "uploaded": stamp()});
            if let Some(previous) = occupied.as_ref().and_then(Sound::crc) {
                entry["device_crc"] = json!(previous);
            }
            let previous = uploads.insert(slot, entry.clone());
            self.save_uploads(&uploads)?;
            self.events.publish("upload", json!({"stage":"writing", "slot":slot, "name":clean}));
            let mut opened = false;
            let written = session.upload_sound(slot, pcm, name, channels, &settings, |progress| match progress {
                UploadProgress::Opened => opened = true,
                UploadProgress::Writing { done, total } => self.events.publish(
                    "upload", json!({"stage":"writing", "slot":slot, "done":done, "total":total})
                ),
            });
            match written {
                Ok(sound) => {
                    uploads.insert(slot, json!({"name":sound.name, "crc":sound.crc(), "uploaded":stamp()}));
                    self.save_uploads(&uploads)?;
                    Ok((sound, occupied.is_some()))
                }
                Err(error) => {
                    if opened {
                        if let Ok(metadata) = session.metadata(slot) {
                            entry["device_crc"] = metadata["crc"].clone();
                        }
                        uploads.insert(slot, entry);
                    } else if let Some(previous) = previous {
                        uploads.insert(slot, previous);
                    } else {
                        uploads.remove(&slot);
                    }
                    self.save_uploads(&uploads)?;
                    Err(device(error))
                }
            }
        });
        *lock(&self.cache) = SampleCache::default();
        let (sound, replaced) = result?;
        self.events.publish(
            "upload",
            json!({"stage":"done", "slot":slot, "name":sound.name}),
        );
        self.events.publish("samples", json!({"stage":"changed"}));
        let mut response = describe(&sound);
        response["replaced"] = json!(replaced);
        response["message"] = json!(format!(
            "uploaded '{}' to slot {slot} ({seconds:.2}s), checked against the device's checksum. To put it on a pad: press SOUND, choose the pad, then use − / + until the screen shows {slot}",
            sound.name
        ));
        Ok(response)
    }

    fn delete_upload(&self, slot: u16, only_if_ours: bool) -> Result<bool, LibraryError> {
        let _operation = lock(&self.operation);
        let result = self.files.with_session("delete_sound", device, |session| {
            let Some(sound) = session.sound(slot).map_err(device)? else {
                return if only_if_ours { Ok(false) } else {
                    Err(LibraryError::Input(format!("slot {slot} is already empty")))
                };
            };
            let mut registry = self.uploads()?;
            if !ours(&sound, &registry) {
                return if only_if_ours { Ok(false) } else {
                    Err(LibraryError::Input(format!(
                        "slot {slot} isn't a sound koii studio uploaded; it only deletes its own uploads"
                    )))
                };
            }
            session.delete_sound(slot).map_err(device)?;
            registry.remove(&slot);
            self.save_uploads(&registry)?;
            Ok(true)
        });
        *lock(&self.cache) = SampleCache::default();
        if matches!(result, Ok(true)) {
            self.events.publish("samples", json!({"stage":"changed"}));
        }
        result
    }

    fn rename(&self, slot: u16, name: &str, expected_name: &str) -> Result<Value, LibraryError> {
        if latest_backup(&self.home.join("backups")).is_none() {
            return Err(LibraryError::Input(
                "take a device backup before renaming samples".to_owned(),
            ));
        }
        let name = clean_sample_name(name);
        let _operation = lock(&self.operation);
        let result = self.files.with_session("rename_sound", device, |session| {
            let sound = session
                .sound(slot)
                .map_err(device)?
                .ok_or_else(|| LibraryError::Input(format!("slot {slot} is empty")))?;
            if sound.name == name {
                return Ok(describe(&sound));
            }
            if sound.name != expected_name {
                return Err(LibraryError::Input(format!(
                    "slot {slot} changed; refresh the library and try again"
                )));
            }
            let changes = Map::from_iter([("name".to_owned(), json!(name))]);
            session.preflight().map_err(device)?;
            session.set_metadata(slot, &changes).map_err(device)?;
            session.wait_applied();
            let stored = session
                .sound(slot)
                .map_err(device)?
                .filter(|current| current.name == name)
                .ok_or_else(|| {
                    LibraryError::Input(format!("the device didn't keep the name of slot {slot}"))
                })?;
            Ok(describe(&stored))
        });
        *lock(&self.cache) = SampleCache::default();
        if result.is_ok() {
            self.events.publish("samples", json!({"stage":"changed"}));
        }
        result
    }

    fn change_instrument(&self, slot: u16, instrument: &Value) -> Result<Value, LibraryError> {
        let instrument = instrument
            .as_object()
            .ok_or_else(|| LibraryError::Input("instrument must be an object".to_owned()))?;
        let unknown: Vec<_> = instrument
            .keys()
            .filter(|key| {
                ![
                    "playmode",
                    "attack",
                    "release",
                    "amplitude",
                    "tempo",
                    "bpm",
                    "bars",
                ]
                .contains(&key.as_str())
            })
            .map(String::as_str)
            .collect();
        if !unknown.is_empty() {
            return Err(LibraryError::Input(format!(
                "can't change {} in place; upload the sound again",
                unknown.join(", ")
            )));
        }
        let _operation = lock(&self.operation);
        let result = self.files.with_session("set_sound_settings", device, |session| {
            let uploads = self.uploads()?;
            let sound = session.sound(slot).map_err(device)?.filter(|sound| ours(sound, &uploads))
                .ok_or_else(|| LibraryError::Input(format!(
                    "slot {slot} isn't a sound koii studio uploaded; it only changes its own uploads"
                )))?;
            let settings = instrument_settings(&sound.metadata, instrument)?;
            session.preflight().map_err(device)?;
            session.set_metadata(slot, &settings).map_err(device)?;
            session.wait_applied();
            let stored = session.metadata(slot).map_err(device)?;
            let missed: Vec<_> = settings.iter().filter(|(key, expected)| !metadata_equal(&stored[*key], expected))
                .map(|(key, _)| key.as_str()).collect();
            if !missed.is_empty() {
                return Err(LibraryError::Input(format!("the device didn't keep slot {slot}'s {}", missed.join(", "))));
            }
            Ok(stored)
        });
        *lock(&self.cache) = SampleCache::default();
        if result.is_ok() {
            self.events.publish("samples", json!({"stage":"changed"}));
        }
        result
    }
}

fn describe(sound: &Sound) -> Value {
    let root = sound.metadata["sound.rootnote"]
        .as_f64()
        .filter(|n| (0.0..=127.0).contains(n))
        .map(|n| note_name(n as u8));
    json!({
        "slot": sound.slot, "name": sound.name, "bytes": sound.bytes,
        "seconds": (sound.seconds() * 1000.0).round_ties_even() / 1000.0,
        "channels": sound.channels(), "samplerate": sound.sample_rate(), "root": root,
        "playmode": sound.metadata["sound.playmode"], "crc": sound.crc(),
    })
}

fn object(settings: Option<Value>) -> Result<Map<String, Value>, LibraryError> {
    match settings {
        None | Some(Value::Null) => Ok(Map::new()),
        Some(Value::Object(settings)) => Ok(settings),
        _ => Err(LibraryError::Input("settings must be an object".to_owned())),
    }
}

fn instrument_settings(
    current: &Value,
    instrument: &Map<String, Value>,
) -> Result<Map<String, Value>, LibraryError> {
    let mut merged = Map::new();
    for (name, key, default) in [
        ("playmode", "sound.playmode", json!("oneshot")),
        ("attack", "envelope.attack", json!(0)),
        ("release", "envelope.release", json!(255)),
        ("amplitude", "sound.amplitude", json!(100)),
    ] {
        merged.insert(
            name.to_owned(),
            current.get(key).cloned().unwrap_or(default),
        );
    }
    merged.extend(instrument.clone());
    let checked = design::validate(&json!({"layers": [{}], "instrument": merged}))?;
    let instrument = &checked["instrument"];
    let mut settings = json!({
        "sound.playmode": instrument["playmode"],
        "envelope.release": instrument["release"].as_f64().unwrap_or_default() as i64,
        "envelope.attack": instrument["attack"].as_f64().unwrap_or_default() as i64,
        "sound.amplitude": instrument["amplitude"].as_f64().unwrap_or_default() as i64,
        "time.mode": instrument["tempo"],
    });
    if instrument["tempo"] == "bpm" {
        settings["sound.bpm"] = instrument["bpm"].clone();
        settings["sound.bars"] = instrument["bars"].clone();
    }
    Ok(settings.as_object().cloned().unwrap_or_default())
}

pub(super) fn metadata_equal(left: &Value, right: &Value) -> bool {
    left == right || (left.is_number() && right.is_number() && left.as_f64() == right.as_f64())
}

fn ours(sound: &Sound, uploads: &Uploads) -> bool {
    uploads.get(&sound.slot).is_some_and(|entry| {
        sound.crc().is_some_and(|crc| {
            let checksum = json!(crc);
            metadata_equal(&entry["crc"], &checksum)
                || metadata_equal(&entry["device_crc"], &checksum)
        })
    })
}

fn suggest(taken: BTreeSet<u16>) -> Result<u16, LibraryError> {
    (600..=999)
        .chain(1..600)
        .find(|slot| !taken.contains(slot))
        .ok_or_else(|| LibraryError::Input("there are no empty slots on the device".to_owned()))
}

fn expand_home(path: &str) -> PathBuf {
    if let (Some(home), Some(rest)) = (std::env::var_os("HOME"), path.strip_prefix("~/")) {
        return PathBuf::from(home).join(rest);
    }
    PathBuf::from(path)
}

fn stamp() -> String {
    Local::now().format("%Y-%m-%dT%H:%M:%S%z").to_string()
}

pub(super) fn save_json(path: &Path, value: &impl serde::Serialize) -> Result<(), LibraryError> {
    let folder = path.parent().unwrap_or(Path::new("."));
    let io = |source| LibraryError::Io {
        path: path.to_owned(),
        source,
    };
    fs::create_dir_all(folder).map_err(io)?;
    let mut temporary = tempfile::NamedTempFile::new_in(folder).map_err(io)?;
    serde_json::to_writer_pretty(&mut temporary, value).map_err(|source| LibraryError::Json {
        path: path.to_owned(),
        source,
    })?;
    temporary.as_file().sync_all().map_err(io)?;
    temporary.persist(path).map_err(|error| io(error.error))?;
    Ok(())
}

pub(super) async fn blocking<T: Send + 'static>(
    job: impl FnOnce() -> Result<T, LibraryError> + Send + 'static,
) -> Result<T, LibraryError> {
    tokio::task::spawn_blocking(job)
        .await
        .map_err(|error| LibraryError::Input(format!("device task failed: {error}")))?
}

pub(super) fn device(error: koii_device::DeviceError) -> LibraryError {
    LibraryError::Input(error.to_string())
}
