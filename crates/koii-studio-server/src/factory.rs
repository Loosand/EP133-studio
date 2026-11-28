use crate::events::lock;
use indexmap::IndexMap;
use koii_device::{decode_wav, latest_backup};
use koii_studio::synth::{fingerprints, resample_source, Preview};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::BTreeMap;
use std::fs::{self, File, OpenOptions};
use std::io::{self, BufReader};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

const VERSION: u32 = 2;
const FEATURES: usize = 13;
const WEIGHTS: [f64; FEATURES] = [
    1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.5, 0.8, 1.5, 1.0, 0.8,
];

type Cache = BTreeMap<String, Vec<f64>>;
type Fingerprint = [f64; FEATURES];

#[derive(Clone)]
pub struct FactoryIndex(Arc<Index>);

struct Index {
    root: PathBuf,
    backups: PathBuf,
    state: Mutex<State>,
}

#[derive(Default)]
struct State {
    library: Arc<[Reference]>,
    backup: Option<PathBuf>,
    building: bool,
}

struct Reference {
    name: String,
    slot: u16,
    features: Fingerprint,
}

#[derive(Deserialize)]
struct Manifest {
    #[serde(default)]
    sounds: Vec<Sound>,
}

#[derive(Deserialize)]
struct Sound {
    slot: u16,
    name: String,
    file: String,
    #[serde(default)]
    crc: Value,
}

#[derive(Deserialize)]
struct CacheFile {
    version: u32,
    #[serde(default)]
    fingerprints: Cache,
}

impl FactoryIndex {
    pub fn new(home: &Path) -> Self {
        Self(Arc::new(Index {
            root: home.to_owned(),
            backups: home.join("backups"),
            state: Mutex::new(State::default()),
        }))
    }

    pub fn status(&self) -> Value {
        let state = lock(&self.0.state);
        let backup = state
            .backup
            .as_ref()
            .and_then(|path| path.file_name())
            .and_then(|name| name.to_str());
        json!({
            "ready": !state.library.is_empty() && !state.building,
            "building": state.building,
            "sounds": state.library.len(),
            "backup": backup,
        })
    }

    pub fn nearest(&self, pcm: &[u8], channels: u16, count: usize) -> Vec<Value> {
        self.ensure();
        let library = lock(&self.0.state).library.clone();
        if library.is_empty() || channels == 0 || count == 0 {
            return Vec::new();
        }
        let channels = usize::from(channels);
        let mut audio: Vec<_> = (0..channels)
            .map(|_| Vec::with_capacity(pcm.len() / (2 * channels)))
            .collect();
        for frame in pcm.chunks_exact(2 * channels) {
            for (channel, sample) in audio.iter_mut().zip(frame.chunks_exact(2)) {
                let sample = i16::from_le_bytes([sample[0], sample[1]]);
                channel.push(f32::from(sample) / 32_767.0);
            }
        }
        nearest(&fingerprints(&audio), &library, count)
    }

    fn ensure(&self) {
        let Some(backup) = latest_backup(&self.0.backups) else {
            return;
        };
        {
            let mut state = lock(&self.0.state);
            if state.building || state.backup.as_ref() == Some(&backup) {
                return;
            }
            state.building = true;
        }
        let index = self.0.clone();
        let worker = std::thread::Builder::new()
            .name("koii-studio-fingerprints".to_owned())
            .spawn(move || {
                let result = build(&index.root, &backup);
                if let Err(error) = &result {
                    eprintln!(
                        "couldn't fingerprint the sounds in {}: {error}",
                        backup.display()
                    );
                }
                let mut state = lock(&index.state);
                if let Ok(library) = result {
                    state.library = library.into();
                    state.backup = Some(backup);
                }
                state.building = false;
            });
        if let Err(error) = worker {
            lock(&self.0.state).building = false;
            eprintln!("couldn't start the sound fingerprint worker: {error}");
        }
    }
}

fn build(root: &Path, backup: &Path) -> io::Result<Vec<Reference>> {
    let manifest: Manifest =
        serde_json::from_reader(BufReader::new(File::open(backup.join("manifest.json"))?))?;
    let cache = read_cache(root);
    let mut additions = Cache::new();
    let mut library = IndexMap::with_capacity(manifest.sounds.len());
    for sound in manifest.sounds {
        let key = cache_key(&sound.crc);
        let cached = additions.get(&key).or_else(|| cache.get(&key));
        let features = if let Some(features) = cached.and_then(|features| unpack(features)) {
            features
        } else {
            let path = Path::new(&sound.file);
            if path.file_name().is_none_or(|name| name != path.as_os_str()) {
                return Err(io::Error::new(
                    io::ErrorKind::InvalidData,
                    "invalid backup WAV path",
                ));
            }
            let bytes = fs::read(backup.join("sounds").join(path))?;
            let wav = decode_wav(&bytes).map_err(io::Error::other)?;
            let audio = resample_source(wav.channels, wav.sample_rate).map_err(io::Error::other)?;
            let mut features = fingerprints(&audio);
            features
                .iter_mut()
                .for_each(|feature| *feature = round(*feature, 4));
            additions.insert(key, features.to_vec());
            features
        };
        library.insert(
            sound.slot,
            Reference {
                name: sound.name,
                slot: sound.slot,
                features,
            },
        );
    }
    write_cache(root, additions)?;
    Ok(library.into_values().collect())
}

fn cache_key(crc: &Value) -> String {
    match crc {
        Value::Null => "None".to_owned(),
        Value::Bool(true) => "True".to_owned(),
        Value::Bool(false) => "False".to_owned(),
        Value::String(text) => text.clone(),
        value => value.to_string(),
    }
}

fn unpack(cached: &[f64]) -> Option<Fingerprint> {
    if let Ok(features) = cached.try_into() {
        return Some(features);
    }
    // Python's silent-sound early return used twelve zeroes in the version-2 cache.
    (cached.len() == FEATURES - 1 && cached.iter().all(|value| *value == 0.0))
        .then_some([0.0; FEATURES])
}

fn read_cache(root: &Path) -> Cache {
    File::open(root.join("fingerprints.json"))
        .ok()
        .and_then(|file| serde_json::from_reader::<_, CacheFile>(BufReader::new(file)).ok())
        .filter(|cached| cached.version == VERSION)
        .map_or_else(BTreeMap::new, |cached| cached.fingerprints)
}

fn write_cache(root: &Path, cache: Cache) -> io::Result<()> {
    fs::create_dir_all(root)?;
    let lock = OpenOptions::new()
        .create(true)
        .truncate(false)
        .read(true)
        .write(true)
        .open(root.join(".fingerprints.lock"))?;
    lock.lock()?;
    let mut merged = read_cache(root);
    merged.extend(cache);
    let mut temporary = tempfile::NamedTempFile::new_in(root)?;
    serde_json::to_writer(
        temporary.as_file_mut(),
        &json!({"version": VERSION, "fingerprints": merged}),
    )?;
    temporary.as_file().sync_all()?;
    temporary
        .persist(root.join("fingerprints.json"))
        .map_err(|error| error.error)?;
    Ok(())
}

fn nearest(target: &Fingerprint, library: &[Reference], count: usize) -> Vec<Value> {
    let mut ranked: Vec<_> = library
        .iter()
        .map(|sound| {
            let squared = sound
                .features
                .iter()
                .zip(target)
                .zip(WEIGHTS)
                .map(|((&sound, &target), weight)| weight * (sound - target).powi(2))
                .sum::<f64>();
            (round(squared.sqrt(), 3), sound)
        })
        .collect();
    ranked.sort_by(|a, b| a.0.total_cmp(&b.0));
    ranked.into_iter().take(count).map(|(distance, sound)| {
        json!({"slot": sound.slot, "name": sound.name, "distance": distance})
    }).collect()
}

fn round(value: f64, places: usize) -> f64 {
    format!("{value:.places$}").parse().unwrap_or(value)
}

/// Format the sound metrics for the MCP design, variation and morph tools.
pub fn describe(preview: &Preview, similar: &[Value]) -> String {
    let report = &preview.analysis;
    let device = &preview.device;
    let settings = &device["settings"];
    let pitch = &report["pitch"];
    let pitched = if let Some(frequency) = pitch["frequency"]
        .as_f64()
        .filter(|_| number(&pitch["confidence"]) > 0.7)
    {
        let name = text(&pitch["name"]);
        let cents = number(&pitch["cents"]).round_ties_even() as i64;
        format!("{name} ({frequency:.1} Hz, {cents:+} cents)")
    } else {
        "unpitched".to_owned()
    };
    let name = text(&preview.design["name"]);
    let seconds = number(&report["seconds"]);
    let channels = if report["channels"] == 2 {
        "stereo"
    } else {
        "mono"
    };
    let lufs = number(&report["lufs"]);
    let peak = number(&report["peak_db"]);
    let brightness = number(&report["brightness"]);
    let attack = number(&report["attack"]) * 1000.0;
    let decay = number(&report["decay"]);
    let playmode = text(&settings["sound.playmode"]);
    let root = &settings["sound.rootnote"];
    let loop_start = settings["sound.loopstart"].as_i64().unwrap_or(-1);
    let repeats = if loop_start >= 0 {
        format!(", loop {loop_start}–{}", settings["sound.loopend"])
    } else {
        String::new()
    };
    let upload_seconds = number(&device["upload_seconds"]);
    let mut lines = vec![
        format!("'{name}': {seconds:.2}s, {channels}, {pitched}"),
        format!("loudness {lufs:.1} LUFS (peak {peak:.1} dBFS), brightness {brightness:.0} Hz, attack {attack:.0} ms, decays to −40 dB in {decay:.2}s"),
        format!("on the device: {playmode}, root {root}{repeats}; about {upload_seconds:.0}s to upload"),
    ];
    if let Some(notes) = device["notes"].as_array() {
        lines.extend(
            notes
                .iter()
                .filter_map(Value::as_str)
                .map(|note| format!("  · {note}")),
        );
    }
    if !similar.is_empty() {
        let names = similar
            .iter()
            .map(|sound| format!("{} {}", sound["slot"], text(&sound["name"])))
            .collect::<Vec<_>>()
            .join(", ");
        lines.push(format!("closest sounds already on the device: {names}"));
    }
    lines.join("\n")
}

fn text(value: &Value) -> &str {
    value.as_str().unwrap_or_default()
}

fn number(value: &Value) -> f64 {
    value.as_f64().unwrap_or_default()
}
