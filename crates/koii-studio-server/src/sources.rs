use crate::events::lock;
use koii_device::{decode_wav, latest_backup, pcm_to_wav, DecodedWav, DEVICE_RATE};
use koii_studio::{design, synth, LibraryError, SourceIndex};
use serde_json::{json, Value};
use std::collections::VecDeque;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

const SLOT_PREFIX: &str = "slot:";
const CACHE_LIMIT: usize = 24;

#[derive(Clone)]
pub struct Sources(Arc<State>);

struct State {
    backups: PathBuf,
    index: SourceIndex,
    cache: Mutex<VecDeque<(String, synth::SourceAudio)>>,
}

impl Sources {
    pub fn new(home: &Path) -> Self {
        Self(Arc::new(State {
            backups: home.join("backups"),
            index: SourceIndex::new(home),
            cache: Mutex::default(),
        }))
    }

    pub fn load(&self, id: &str) -> Result<synth::SourceAudio, LibraryError> {
        let mut cache = lock(&self.0.cache);
        if let Some((_, audio)) = cache.iter().find(|(key, _)| key == id) {
            return Ok(audio.clone());
        }
        let path = self.path(id)?;
        let bytes = fs::read(&path).map_err(|source| LibraryError::Io { path, source })?;
        let wave = decode_source(&bytes)?;
        let audio = synth::resample_source(wave.channels, wave.sample_rate)?;
        if audio.first().is_none_or(Vec::is_empty) {
            return Err(LibraryError::Input(format!(
                "source '{id}' contains no audio"
            )));
        }
        let audio = synth::SourceAudio::from(audio);
        if cache.len() >= CACHE_LIMIT {
            cache.pop_front();
        }
        cache_source(&mut cache, id, audio.clone());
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
        self.sample_design(id, name, "oneshot", &json!("auto"), "off", None)
    }

    fn sample_design(
        &self,
        id: &str,
        name: &str,
        playmode: &str,
        root: &Value,
        loop_mode: &str,
        tempo: Option<(f64, f64)>,
    ) -> Result<Value, LibraryError> {
        let info = self.info(id)?;
        let mut instrument = json!({"playmode": playmode, "root": root, "loop": loop_mode});
        if let Some((bpm, bars)) = tempo {
            instrument["tempo"] = json!("bpm");
            instrument["bpm"] = json!(bpm);
            instrument["bars"] = json!(bars);
        }
        design::validate(&json!({
            "name": name,
            "length": info["seconds"].as_f64().unwrap_or_default().clamp(0.02, 20.0),
            "stereo": info["channels"] == 2,
            "instrument": instrument,
            "layers": [{
                "engine": "sample", "pitch": 261.63, "params": {"source": id},
                "amp": {"attack": 0, "hold": 0, "decay": 1000, "sustain": 1, "release": 2, "curve": 0.5},
            }],
        }))
    }

    pub fn add_wav(&self, data: &[u8], name: &str, origin: &str) -> Result<Value, LibraryError> {
        let mut wave = decode_source(data)?;
        if wave.channels.len() > 2 {
            wave.channels = vec![synth::downmix(&wave.channels)];
        }
        let audio = synth::resample_source(wave.channels, wave.sample_rate)?;
        self.store_audio(audio, name, origin, json!({}))
    }

    pub fn save_edit(
        &self,
        id: &str,
        edits: &[Value],
        name: Option<&str>,
    ) -> Result<Value, LibraryError> {
        let original = self.info(id)?;
        let source = self.load(id)?;
        let audio = synth::edited_source(&source, edits)?.into_owned();
        let default_name = format!("{} edit", original["name"].as_str().unwrap_or_default());
        self.store_audio(
            audio,
            name.filter(|name| !name.is_empty())
                .unwrap_or(&default_name),
            "edit",
            json!({"from": id, "edits": edits}),
        )
    }

    pub fn chop(
        &self,
        id: &str,
        edits: &[Value],
        starts: Option<&[f64]>,
        slices: Option<i64>,
        sensitivity: f64,
    ) -> Result<Vec<Value>, LibraryError> {
        let source = self.load(id)?;
        let audio = synth::edited_source(&source, edits)?;
        let pieces = synth::chop_source(&audio, starts, slices, sensitivity)?;
        let info = self.info(id)?;
        let name = info["name"].as_str().unwrap_or_default();
        pieces
            .into_iter()
            .enumerate()
            .map(|(index, piece)| {
                self.store_audio(
                    piece,
                    &format!("{name} {}", index + 1),
                    "slice",
                    json!({"from": id}),
                )
            })
            .collect()
    }

    pub fn rename(&self, id: &str, name: &str) -> Result<Value, LibraryError> {
        self.0.index.rename(id, name)
    }

    pub fn delete(&self, id: &str) -> Result<(), LibraryError> {
        let mut cache = lock(&self.0.cache);
        let result = self.0.index.delete(id);
        if result.is_ok() || self.0.index.info(id).is_err() {
            cache.retain(|(key, _)| key != id);
        }
        result
    }

    pub fn bounce_plan(bars: f64, bpm: f64) -> Result<Value, LibraryError> {
        synth::bounce_plan(bars, bpm)
    }

    pub fn save_bounce(
        &self,
        data: &[u8],
        name: &str,
        bars: f64,
        bpm: f64,
        latency: f64,
    ) -> Result<Value, LibraryError> {
        let audio = load_for_device(data, true)?;
        let audio = synth::trim_bounce(&audio, bars, bpm, latency)?;
        self.store_audio(audio, name, "bounce", json!({"bpm": bpm, "bars": bars}))
    }

    pub fn prepare_upload(
        &self,
        id: &str,
        playmode: &str,
        root: &Value,
        loop_mode: &str,
        tempo: Option<(f64, f64)>,
    ) -> Result<synth::PreparedUpload, LibraryError> {
        let info = self.info(id)?;
        let name = info["name"].as_str().unwrap_or_default();
        let design = self.sample_design(id, name, playmode, root, loop_mode, tempo)?;
        synth::prepare_source_audio(&self.load(id)?, &design)
    }

    pub fn prepare_bounce(&self, id: &str) -> Result<synth::PreparedUpload, LibraryError> {
        let info = self.info(id)?;
        let (Some(bpm), Some(bars)) = (info["bpm"].as_f64(), info["bars"].as_f64()) else {
            return Err(LibraryError::Input(format!(
                "source '{id}' isn't a bounce (it has no tempo)"
            )));
        };
        let tempo = synth::device_bounce_tempo(bpm, bars)?;
        self.prepare_upload(id, "oneshot", &json!("none"), "off", Some(tempo))
    }

    fn store_audio(
        &self,
        audio: Vec<Vec<f32>>,
        name: &str,
        origin: &str,
        extra: Value,
    ) -> Result<Value, LibraryError> {
        if !(1..=2).contains(&audio.len()) || audio[0].len() < 32 {
            return Err(LibraryError::Input(
                "a source must be mono or stereo and not empty".to_owned(),
            ));
        }
        let channels = audio.len();
        let seconds = audio[0].len() as f64 / f64::from(DEVICE_RATE);
        let pcm = synth::encode_pcm(&audio);
        let wav = pcm_to_wav(&pcm, DEVICE_RATE, channels as u16)
            .map_err(|error| LibraryError::Internal(error.to_string()))?;
        let name = if name.is_empty() { "source" } else { name };
        let mut meta = json!({
            "name": name.chars().take(40).collect::<String>(),
            "origin": origin, "seconds": round(seconds, 1000.0), "channels": channels,
        });
        if let Some(extra) = extra.as_object() {
            for (key, value) in extra {
                meta[key] = value.clone();
            }
        }
        let mut cache = lock(&self.0.cache);
        let saved = self.0.index.store_wav(&wav, meta)?;
        if let Some(id) = saved["id"].as_str() {
            cache_source(&mut cache, id, audio.into());
        }
        Ok(saved)
    }

    fn path(&self, id: &str) -> Result<PathBuf, LibraryError> {
        let Some(slot) = id.strip_prefix(SLOT_PREFIX) else {
            self.0.index.info(id)?;
            return self.0.index.wav_path(id);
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

/// Load a WAV with the sampler's polyphase resampler and one-minute limit.
pub fn load_for_device(data: &[u8], keep_stereo: bool) -> Result<Vec<Vec<f32>>, LibraryError> {
    let mut wave = decode_source(data)?;
    let seconds = wave.channels[0].len() as f64 / f64::from(wave.sample_rate);
    if seconds > 60.0 {
        return Err(LibraryError::Input(format!(
            "that's {seconds:.0}s; sources can be at most 60s"
        )));
    }
    if wave.channels.len() > 2 || (wave.channels.len() == 2 && !keep_stereo) {
        wave.channels = vec![synth::downmix(&wave.channels)];
    }
    synth::resample_source(wave.channels, wave.sample_rate)
}

fn decode_source(bytes: &[u8]) -> Result<DecodedWav, LibraryError> {
    decode_wav(bytes).map_err(|error| {
        let message = if !bytes.starts_with(b"RIFF") || bytes.get(8..12) != Some(b"WAVE") {
            "that isn't a WAV file".to_owned()
        } else {
            error.to_string()
        };
        LibraryError::Input(message)
    })
}

fn cache_source(
    cache: &mut VecDeque<(String, synth::SourceAudio)>,
    id: &str,
    audio: synth::SourceAudio,
) {
    if let Some((_, previous)) = cache.iter_mut().find(|(key, _)| key == id) {
        *previous = audio;
        return;
    }
    cache.push_back((id.to_owned(), audio));
}

fn round(value: f64, scale: f64) -> f64 {
    (value * scale).round_ties_even() / scale
}
