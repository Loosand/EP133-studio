use crate::events::{lock, Events};
use crate::pads::Pads;
use crate::samples::{SampleBatch, Samples};
use crate::sources::load_for_device;
use crate::studio::SharedStudio;
use crate::uploads::{is_owned, occupied, Uploads};
use chrono::Local;
use indexmap::IndexMap;
use koii_device::{decode_wav, DEVICE_RATE};
use koii_studio::{synth, LibraryError};
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::collections::{BTreeMap, HashMap, HashSet};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::SystemTime;

const FORMAT: u32 = 1;
const PAD_SETTINGS: [&str; 6] = ["channel", "mode", "level", "attack", "release", "pan"];

#[derive(Deserialize)]
struct Sample {
    id: String,
    file: PathBuf,
    name: String,
    settings: Option<Value>,
}

#[derive(Deserialize)]
struct Manifest {
    format: u32,
    name: String,
    title: Option<String>,
    #[serde(default)]
    description: String,
    #[serde(default)]
    credits: Vec<Value>,
    #[serde(default)]
    samples: Vec<Sample>,
    #[serde(default)]
    pads: IndexMap<String, Map<String, Value>>,
    #[serde(default)]
    patterns: IndexMap<String, String>,
    #[serde(default)]
    songs: IndexMap<String, String>,
}

struct Pack {
    folder: PathBuf,
    manifest: Manifest,
}

impl Pack {
    fn name(&self) -> &str {
        &self.manifest.name
    }

    fn title(&self) -> &str {
        self.manifest.title.as_deref().unwrap_or(self.name())
    }

    fn sample_path(&self, sample: &Sample) -> Result<PathBuf, LibraryError> {
        let root = self
            .folder
            .canonicalize()
            .map_err(|source| file_error(&self.folder, source))?;
        let path = root.join(&sample.file);
        let resolved = path
            .canonicalize()
            .map_err(|source| file_error(&path, source))?;
        if !resolved.starts_with(&root) || resolved == root {
            return Err(input(format!(
                "{}: sample {} points outside the pack",
                self.name(),
                sample.id
            )));
        }
        Ok(resolved)
    }
}

#[derive(Deserialize, Serialize, Clone)]
struct Installed {
    project: u16,
    slots: IndexMap<String, u16>,
    #[serde(default)]
    designs: IndexMap<String, u16>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    installed: Option<String>,
    #[serde(flatten)]
    other: BTreeMap<String, Value>,
}

impl Installed {
    fn new(project: u16) -> Self {
        Self {
            project,
            slots: IndexMap::new(),
            designs: IndexMap::new(),
            installed: None,
            other: BTreeMap::new(),
        }
    }
}

#[derive(Clone, Copy)]
struct Size {
    bytes: u64,
    changed: Option<SystemTime>,
    device_bytes: u64,
}

#[derive(Clone)]
pub struct Packs(Arc<State>);

struct State {
    folder: PathBuf,
    installed: PathBuf,
    events: Events,
    samples: Samples,
    pads: Pads,
    uploads: Uploads,
    sizes: Mutex<HashMap<PathBuf, Size>>,
    status: Mutex<Value>,
}

enum Job {
    Install { project: u16, studio: SharedStudio },
    Remove,
}

impl Packs {
    pub fn new(
        home: &Path,
        events: Events,
        samples: Samples,
        pads: Pads,
        uploads: Uploads,
    ) -> Self {
        Self(Arc::new(State {
            folder: home.join("packs"),
            installed: home.join("packs-installed.json"),
            events,
            samples,
            pads,
            uploads,
            sizes: Mutex::default(),
            status: Mutex::new(json!({"running": false})),
        }))
    }

    pub fn folder(&self) -> &Path {
        &self.0.folder
    }

    pub fn status(&self) -> Value {
        lock(&self.0.status).clone()
    }

    pub async fn listing(&self) -> Result<Vec<Value>, LibraryError> {
        let state = self.0.clone();
        blocking(move || state.list()).await
    }

    pub async fn start_install(
        &self,
        name: &str,
        project: u16,
        studio: SharedStudio,
    ) -> Result<Value, LibraryError> {
        self.start(name, Job::Install { project, studio }).await
    }

    pub async fn start_remove(&self, name: &str) -> Result<Value, LibraryError> {
        self.start(name, Job::Remove).await
    }

    async fn start(&self, name: &str, job: Job) -> Result<Value, LibraryError> {
        let state = self.0.clone();
        let name = name.to_owned();
        let pack = blocking(move || state.get(&name)).await?;
        let batch = self
            .0
            .samples
            .claim_batch(format!("the '{}' pack", pack.name()))?;
        let (stage, message) = match &job {
            Job::Install { project, .. } => (
                "starting",
                format!("installing '{}' into project {project}…", pack.title()),
            ),
            Job::Remove => ("removing", format!("removing '{}'…", pack.name())),
        };
        let status = json!({"running": true, "pack": pack.name(), "stage": stage, "done": 0, "total": 0, "error": null});
        *lock(&self.0.status) = status.clone();
        let mut response = status;
        response["message"] = json!(message);
        let state = self.0.clone();
        tokio::spawn(async move {
            let outcome = match job {
                Job::Install { project, studio } => {
                    state.install(pack, project, studio, &batch).await
                }
                Job::Remove => state.remove(pack, &batch).await,
            };
            let mut status = lock(&state.status);
            drop(batch);
            status["running"] = json!(false);
            match outcome {
                Ok(message) => {
                    status["stage"] = json!("done");
                    status["message"] = json!(message);
                }
                Err(error) => {
                    status["stage"] = json!("failed");
                    status["error"] = json!(error.to_string());
                }
            }
            state.events.publish("pack", status.clone());
        });
        Ok(response)
    }
}

#[cfg(test)]
mod tests;

impl State {
    fn packs(&self) -> Result<Vec<Pack>, LibraryError> {
        let entries = match fs::read_dir(&self.folder) {
            Ok(entries) => entries,
            Err(error) if error.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
            Err(error) => return Err(file_error(&self.folder, error)),
        };
        let mut folders: Vec<_> = entries
            .filter_map(Result::ok)
            .map(|entry| entry.path())
            .filter(|path| path.join("pack.json").is_file())
            .collect();
        folders.sort_unstable();
        Ok(folders
            .into_iter()
            .filter_map(|folder| match read_pack(folder) {
                Ok(pack) => Some(pack),
                Err(error) => {
                    eprintln!("skipping a pack: {error}");
                    None
                }
            })
            .collect())
    }

    fn get(&self, name: &str) -> Result<Pack, LibraryError> {
        let mut packs = self.packs()?;
        if let Some(index) = packs.iter().position(|pack| pack.name() == name) {
            return Ok(packs.swap_remove(index));
        }
        let names = if packs.is_empty() {
            "none".to_owned()
        } else {
            packs.iter().map(Pack::name).collect::<Vec<_>>().join(", ")
        };
        Err(input(format!("no pack called '{name}'; packs: {names}")))
    }

    fn list(&self) -> Result<Vec<Value>, LibraryError> {
        let saved = self.read_state()?;
        self.packs()?.into_iter().map(|pack| {
            let installed = saved.get(pack.name()).map(|info| {
                let mut slots = info.slots.values().copied().collect::<Vec<_>>();
                slots.sort_unstable();
                json!({"project": info.project, "slots": slots})
            });
            let mut songs: Vec<_> = pack.manifest.songs.keys().collect();
            songs.sort_unstable();
            let mut bytes = 0;
            for sample in &pack.manifest.samples {
                bytes += self.device_size(&pack.sample_path(sample)?)?;
            }
            Ok(json!({
                "name": pack.name(), "title": pack.title(), "description": pack.manifest.description,
                "credits": pack.manifest.credits, "samples": pack.manifest.samples.len(), "bytes": bytes,
                "songs": songs, "patterns": pack.manifest.patterns.len(), "installed": installed,
            }))
        }).collect()
    }

    fn device_size(&self, path: &Path) -> Result<u64, LibraryError> {
        let info = path.metadata().map_err(|source| file_error(path, source))?;
        let changed = info.modified().ok();
        if let Some(summary) = lock(&self.sizes)
            .get(path)
            .filter(|summary| summary.bytes == info.len() && summary.changed == changed)
        {
            return Ok(summary.device_bytes);
        }
        let wav = fs::read(path).map_err(|source| file_error(path, source))?;
        let wav = decode_wav(&wav).map_err(|error| input(error.to_string()))?;
        let frames = wav.channels.first().map_or(0, Vec::len) as u64;
        let device_bytes = (frames * u64::from(DEVICE_RATE) / u64::from(wav.sample_rate))
            * 2
            * wav.channels.len().min(2) as u64;
        lock(&self.sizes).insert(
            path.to_owned(),
            Size {
                bytes: info.len(),
                changed,
                device_bytes,
            },
        );
        Ok(device_bytes)
    }

    async fn install(
        &self,
        pack: Pack,
        project: u16,
        studio: SharedStudio,
        batch: &SampleBatch,
    ) -> Result<String, LibraryError> {
        if !(1..=9).contains(&project) {
            return Err(input(format!("projects are 1–9, not {project}")));
        }
        let mut installed = self.read_state()?;
        let mut record = installed
            .get(pack.name())
            .cloned()
            .unwrap_or_else(|| Installed::new(project));
        record.designs.clear();
        let manifest = &pack.manifest;
        let total = manifest.samples.len() + manifest.pads.len() + 1;
        let current = self.samples.listing(true).await?;
        let mut used = occupied(&current);
        for (index, sample) in manifest.samples.iter().enumerate() {
            self.progress("uploading", index, total, &sample.name);
            if record
                .slots
                .get(&sample.id)
                .is_some_and(|&slot| is_owned(&current, slot))
            {
                continue;
            }
            let path = pack.sample_path(sample)?;
            let (pcm, channels) = blocking(move || {
                let wav = fs::read(&path).map_err(|source| file_error(&path, source))?;
                let audio = load_for_device(&wav, true)?;
                Ok((synth::encode_pcm(&audio), audio.len() as u16))
            })
            .await?;
            let slot = self.samples.suggest_slot_excluding(&used).await?;
            batch
                .upload(
                    slot,
                    pcm,
                    sample.name.clone(),
                    channels,
                    sample.settings.clone(),
                )
                .await?;
            used.insert(slot);
            record.slots.insert(sample.id.clone(), slot);
            installed.insert(pack.name().to_owned(), record.clone());
            self.write_state(&installed)?;
        }

        self.pads.open_project(project).await?;
        record.project = project;
        for (index, (pad, source)) in manifest.pads.iter().enumerate() {
            self.progress("pads", manifest.samples.len() + index, total, pad);
            let mut settings: Map<_, _> = PAD_SETTINGS
                .into_iter()
                .filter_map(|key| source.get(key).map(|value| (key.to_owned(), value.clone())))
                .collect();
            if let Some(sample) = source.get("sample").and_then(Value::as_str) {
                let slot = record
                    .slots
                    .get(sample)
                    .ok_or_else(|| input(format!("no uploaded sample '{sample}'")))?;
                settings.insert("sound".to_owned(), json!(slot));
            } else if let Some(sound) = source.get("sound") {
                settings.insert("sound".to_owned(), sound.clone());
            } else if let Some(design) = source.get("design").and_then(Value::as_str) {
                let slot = if let Some(&slot) = record.designs.get(design) {
                    slot
                } else {
                    let slot = self.uploads.ensure_saved(design, batch).await?;
                    record.designs.insert(design.to_owned(), slot);
                    slot
                };
                settings.insert("sound".to_owned(), json!(slot));
            }
            self.pads
                .set_in_project(project, pad.clone(), Value::Object(settings))
                .await?;
        }
        self.progress("library", total - 1, total, "");
        {
            let mut studio = studio.lock().await;
            for (name, text) in &manifest.patterns {
                studio.save_pattern(name, text)?;
            }
            for (name, arrangement) in &manifest.songs {
                studio.save_song(name, arrangement, None)?;
            }
        }
        record.installed = Some(Local::now().format("%Y-%m-%dT%H:%M:%S%z").to_string());
        installed.insert(pack.name().to_owned(), record);
        self.write_state(&installed)?;
        self.events.publish("samples", json!({"stage": "changed"}));
        let mut songs: Vec<_> = manifest.songs.keys().map(String::as_str).collect();
        songs.sort_unstable();
        let songs = if songs.is_empty() {
            "none".to_owned()
        } else {
            songs.join(", ")
        };
        Ok(format!(
            "'{}' is in project {project}: {} samples, {} pads; songs: {songs}",
            pack.title(),
            manifest.samples.len(),
            manifest.pads.len()
        ))
    }

    async fn remove(&self, pack: Pack, batch: &SampleBatch) -> Result<String, LibraryError> {
        let mut installed = self.read_state()?;
        let record = installed
            .get(pack.name())
            .ok_or_else(|| input(format!("'{}' isn't installed", pack.name())))?;
        let project = record.project;
        self.pads.open_project(project).await?;
        let pads: Vec<_> = pack
            .manifest
            .pads
            .iter()
            .filter_map(|(pad, source)| {
                let name = source.get("sample")?.as_str()?;
                Some((pad, record.slots.get(name).copied()))
            })
            .collect();
        let total = pads.len() + record.slots.len();
        let mut emptied = 0;
        for (index, (pad, slot)) in pads.iter().enumerate() {
            self.progress("emptying pads", index, total, pad);
            if let Some(slot) = slot {
                if self
                    .pads
                    .clear_sample_in_project(project, (*pad).clone(), *slot)
                    .await?
                {
                    emptied += 1;
                }
            }
        }
        let mut deleted = 0;
        for (index, (name, &slot)) in record.slots.iter().enumerate() {
            self.progress("deleting", index + pads.len(), total, name);
            if batch.delete_upload_if_ours(slot).await? {
                deleted += 1;
            }
        }
        installed.remove(pack.name());
        self.write_state(&installed)?;
        self.events.publish("samples", json!({"stage": "changed"}));
        Ok(format!("removed '{}': {deleted} samples deleted, {emptied} pads emptied in project {project}; its songs stay in the library", pack.name()))
    }

    fn progress(&self, stage: &str, done: usize, total: usize, detail: &str) {
        let mut status = lock(&self.status);
        status["stage"] = json!(stage);
        status["done"] = json!(done);
        status["total"] = json!(total);
        status["detail"] = json!(detail);
        self.events.publish("pack", status.clone());
    }

    fn read_state(&self) -> Result<BTreeMap<String, Installed>, LibraryError> {
        match fs::read(&self.installed) {
            Ok(bytes) => serde_json::from_slice(&bytes).map_err(|source| LibraryError::Json {
                path: self.installed.clone(),
                source,
            }),
            Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(BTreeMap::new()),
            Err(error) => Err(file_error(&self.installed, error)),
        }
    }

    fn write_state(&self, installed: &BTreeMap<String, Installed>) -> Result<(), LibraryError> {
        let home = self.installed.parent().unwrap_or(Path::new("."));
        fs::create_dir_all(home).map_err(|source| file_error(home, source))?;
        let mut temporary =
            tempfile::NamedTempFile::new_in(home).map_err(|source| file_error(home, source))?;
        serde_json::to_writer_pretty(temporary.as_file_mut(), installed).map_err(|source| {
            LibraryError::Json {
                path: self.installed.clone(),
                source,
            }
        })?;
        temporary
            .as_file()
            .sync_all()
            .map_err(|source| file_error(&self.installed, source))?;
        temporary
            .persist(&self.installed)
            .map_err(|error| file_error(&self.installed, error.error))?;
        Ok(())
    }
}

fn read_pack(folder: PathBuf) -> Result<Pack, LibraryError> {
    let name = folder
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or_default();
    let path = folder.join("pack.json");
    let bytes = fs::read(path)
        .map_err(|error| input(format!("{name} has no readable pack.json ({error})")))?;
    let manifest: Manifest = serde_json::from_slice(&bytes)
        .map_err(|error| input(format!("{name} has no readable pack.json ({error})")))?;
    if manifest.format != FORMAT {
        return Err(input(format!(
            "{name}: pack format {}, koii studio reads format {FORMAT}",
            manifest.format
        )));
    }
    let ids: HashSet<_> = manifest
        .samples
        .iter()
        .map(|sample| sample.id.as_str())
        .collect();
    for (pad, source) in &manifest.pads {
        let cleaned = pad.trim().to_ascii_uppercase();
        let valid = cleaned.split_at_checked(1).is_some_and(|(group, key)| {
            matches!(group, "A" | "B" | "C" | "D")
                && (matches!(key, "." | "ENTER" | "E" | "ENT")
                    || (key.len() == 1 && key.as_bytes()[0].is_ascii_digit()))
        });
        if !valid {
            return Err(input(format!("'{pad}' isn't a pad. Pads are a group A–D and a key: A. A0 AEnter A1 … A9 (e.g. D1)")));
        }
        let kinds = ["sample", "sound", "design"];
        if kinds
            .iter()
            .filter(|key| source.contains_key(**key))
            .count()
            > 1
        {
            return Err(input(format!(
                "{name}: pad {pad} names more than one sound"
            )));
        }
        if let Some(sample) = source
            .get("sample")
            .and_then(Value::as_str)
            .filter(|sample| !ids.contains(sample))
        {
            return Err(input(format!(
                "{name}: pad {pad} uses sample '{sample}', which isn't in the pack"
            )));
        }
        let unknown: Vec<_> = source
            .keys()
            .filter(|key| !kinds.contains(&key.as_str()) && !PAD_SETTINGS.contains(&key.as_str()))
            .map(|key| format!("'{key}'"))
            .collect();
        if !unknown.is_empty() {
            return Err(input(format!(
                "{name}: pad {pad} has unknown settings [{}]",
                unknown.join(", ")
            )));
        }
    }
    Ok(Pack { folder, manifest })
}

fn input(message: impl Into<String>) -> LibraryError {
    LibraryError::Input(message.into())
}

fn file_error(path: &Path, source: io::Error) -> LibraryError {
    LibraryError::Io {
        path: path.to_owned(),
        source,
    }
}

async fn blocking<T: Send + 'static>(
    action: impl FnOnce() -> Result<T, LibraryError> + Send + 'static,
) -> Result<T, LibraryError> {
    tokio::task::spawn_blocking(action)
        .await
        .map_err(|error| LibraryError::Internal(format!("pack job failed: {error}")))?
}
