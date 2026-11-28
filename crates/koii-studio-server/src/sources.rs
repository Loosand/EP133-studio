use crate::events::lock;
use koii_device::{decode_wav, latest_backup, DEVICE_RATE};
use koii_studio::{design, synth, LibraryError, SourceIndex};
use serde_json::{json, Value};
use std::collections::VecDeque;
use std::ffi::OsStr;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

const SLOT_PREFIX: &str = "slot:";
const CACHE_LIMIT: usize = 24;

#[derive(Clone)]
pub struct Sources(Arc<State>);

struct State {
    folder: PathBuf,
    backups: PathBuf,
    index: SourceIndex,
    cache: Mutex<VecDeque<(String, synth::SourceAudio)>>,
}

impl Sources {
    pub fn new(home: &Path) -> Self {
        Self(Arc::new(State {
            folder: home.join("sources"),
            backups: home.join("backups"),
            index: SourceIndex::new(home),
            cache: Mutex::default(),
        }))
    }

    pub fn has_backup(&self) -> bool {
        latest_backup(&self.0.backups).is_some()
    }

    pub fn load(&self, id: &str) -> Result<synth::SourceAudio, LibraryError> {
        let cached = || {
            lock(&self.0.cache)
                .iter()
                .find(|(key, _)| key == id)
                .map(|(_, audio)| Arc::clone(audio))
        };
        if let Some(audio) = cached() {
            return Ok(audio);
        }
        let path = self.path(id)?;
        let bytes = fs::read(&path).map_err(|source| LibraryError::Io { path, source })?;
        let wave = decode_wav(&bytes).map_err(|error| {
            let message = if !bytes.starts_with(b"RIFF") || bytes.get(8..12) != Some(b"WAVE") {
                "that isn't a WAV file".to_owned()
            } else {
                error.to_string()
            };
            LibraryError::Input(message)
        })?;
        let audio = synth::resample_source(wave.channels, wave.sample_rate)?;
        if audio.first().is_none_or(Vec::is_empty) {
            return Err(LibraryError::Input(format!(
                "source '{id}' contains no audio"
            )));
        }
        let audio = synth::SourceAudio::from(audio);
        let mut cache = lock(&self.0.cache);
        if let Some((_, existing)) = cache.iter().find(|(key, _)| key == id) {
            return Ok(existing.clone());
        }
        if cache.len() >= CACHE_LIMIT {
            cache.pop_front();
        }
        cache.push_back((id.to_owned(), audio.clone()));
        Ok(audio)
    }

    pub fn info(&self, id: &str) -> Result<Value, LibraryError> {
        if let Some(slot) = id.strip_prefix(SLOT_PREFIX) {
            let audio = self.load(id)?;
            let seconds = audio[0].len() as f64 / f64::from(DEVICE_RATE);
            Ok(json!({
                "id": id, "name": format!("device sound {slot}"), "origin": "backup",
                "seconds": (seconds * 1000.0).round_ties_even() / 1000.0, "channels": audio.len(),
            }))
        } else {
            self.0.index.info(id)
        }
    }

    pub fn design(&self, id: &str, name: &str) -> Result<Value, LibraryError> {
        let info = self.info(id)?;
        design::validate(&json!({
            "name": name,
            "length": info["seconds"].as_f64().unwrap_or_default().clamp(0.02, 20.0),
            "stereo": info["channels"] == 2,
            "layers": [{
                "engine": "sample", "pitch": 261.63, "params": {"source": id},
                "amp": {"attack": 0, "hold": 0, "decay": 1000, "sustain": 1, "release": 2, "curve": 0.5},
            }],
        }))
    }

    fn path(&self, id: &str) -> Result<PathBuf, LibraryError> {
        let Some(slot) = id.strip_prefix(SLOT_PREFIX) else {
            self.0.index.info(id)?;
            let name = Path::new(id).file_name();
            if name != Some(OsStr::new(id)) {
                return Err(LibraryError::Input(format!("no source '{id}'")));
            }
            return Ok(self.0.folder.join(format!("{id}.wav")));
        };
        let slot = slot
            .parse::<u64>()
            .ok()
            .filter(|_| slot.bytes().all(|byte| byte.is_ascii_digit()))
            .ok_or_else(|| LibraryError::Input(format!("'{id}' isn't a slot number")))?;
        let backup = latest_backup(&self.0.backups).ok_or_else(|| {
            LibraryError::Input(
                "sampling device sounds needs a backup (backup_device) to read them from"
                    .to_owned(),
            )
        })?;
        let prefix = format!("{slot:03} ");
        fs::read_dir(backup.join("sounds"))
            .ok()
            .into_iter()
            .flatten()
            .filter_map(Result::ok)
            .find(|entry| {
                entry
                    .file_name()
                    .to_str()
                    .is_some_and(|name| name.starts_with(&prefix) && name.ends_with(".wav"))
            })
            .map(|entry| entry.path())
            .ok_or_else(|| LibraryError::Input(format!("slot {slot} isn't in the latest backup")))
    }
}
