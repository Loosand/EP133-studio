#[cfg(feature = "fs")]
use crate::json_file;
#[cfg(feature = "fs")]
use chrono::{SecondsFormat, Utc};
use koii_notation::{
    AliasMap, Issue, NotationError, Pattern, Section, Song, Target, default_aliases, expand,
    parse_arrangement, parse_bpm, parse_pattern, parse_target,
};
use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;
use std::fmt;
#[cfg(feature = "fs")]
use std::fs;
use std::io;
#[cfg(feature = "fs")]
use std::path::Path;
use std::path::PathBuf;
use std::sync::{Arc, LazyLock};

const VERSION: u32 = 1;
#[cfg(feature = "fs")]
const LIBRARY_FILE: &str = "library.json";
#[cfg(feature = "fs")]
const NEW_HOME: &str = ".koii-studio";
#[cfg(feature = "fs")]
const OLD_HOME: &str = ".koii";

static VALID_NAME: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"^[A-Za-z][\p{L}\p{N}_\-]{0,63}$").expect("valid library name expression")
});
static REPEAT_NAME: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"(?i)^[x×]\d+$").expect("valid repeat name expression"));

#[derive(Clone, Debug, Eq, PartialEq, Deserialize, Serialize)]
pub struct SavedPattern {
    pub text: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub saved: Option<String>,
    #[serde(flatten)]
    extra: BTreeMap<String, Value>,
}

#[derive(Clone, Debug, Eq, PartialEq, Deserialize, Serialize)]
pub struct SavedSong {
    pub arrangement: String,
    /// Python v1 can persist a numeric string as well as an integer or null.
    pub bpm: Option<Value>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub saved: Option<String>,
    #[serde(flatten)]
    extra: BTreeMap<String, Value>,
}

/// A versioned Studio library snapshot owned and persisted by its host.
#[derive(Debug, Deserialize, Serialize)]
#[serde(default)]
pub struct LibraryData {
    version: u32,
    patterns: BTreeMap<String, SavedPattern>,
    songs: BTreeMap<String, SavedSong>,
    aliases: AliasMap,
    #[serde(flatten)]
    extra: BTreeMap<String, Value>,
}

impl Default for LibraryData {
    fn default() -> Self {
        Self {
            version: VERSION,
            patterns: BTreeMap::new(),
            songs: BTreeMap::new(),
            aliases: AliasMap::new(),
            extra: BTreeMap::new(),
        }
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Entry<'a> {
    Pattern(&'a str),
    Song(&'a str),
}

#[derive(Debug)]
pub enum LibraryError {
    Input(String),
    Internal(String),
    Notation(NotationError),
    Io {
        path: PathBuf,
        source: io::Error,
    },
    Json {
        path: PathBuf,
        source: serde_json::Error,
    },
}

#[cfg(feature = "fs")]
impl LibraryError {
    pub(crate) fn io(path: &Path, source: io::Error) -> Self {
        Self::Io {
            path: path.to_owned(),
            source,
        }
    }

    pub(crate) fn json(path: &Path, source: serde_json::Error) -> Self {
        Self::Json {
            path: path.to_owned(),
            source,
        }
    }
}

impl From<NotationError> for LibraryError {
    fn from(error: NotationError) -> Self {
        Self::Notation(error)
    }
}

impl fmt::Display for LibraryError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Input(message) | Self::Internal(message) => f.write_str(message),
            Self::Notation(error) => error.fmt(f),
            Self::Io { path, source } => write!(f, "{}: {source}", path.display()),
            Self::Json { path, source } => write!(f, "{}: {source}", path.display()),
        }
    }
}

impl std::error::Error for LibraryError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Self::Input(_) | Self::Internal(_) => None,
            Self::Notation(source) => Some(source),
            Self::Io { source, .. } => Some(source),
            Self::Json { source, .. } => Some(source),
        }
    }
}

/// The same library.json v1 used by the Python app.
#[cfg(feature = "fs")]
pub struct Library {
    home: PathBuf,
    path: PathBuf,
    data: LibraryData,
}

#[cfg(feature = "fs")]
impl Library {
    /// Open an explicit home, without moving the user's old configuration directory.
    pub fn open(home: impl Into<PathBuf>) -> Result<Self, LibraryError> {
        let home = home.into();
        let path = home.join(LIBRARY_FILE);
        let data = read_data(&path)?;
        Ok(Self { home, path, data })
    }

    /// Open the configured home, applying the existing directory rename when appropriate.
    pub fn open_default() -> Result<Self, LibraryError> {
        if let Some(home) = ["KOII_STUDIO_HOME", "KOII_HOME"]
            .iter()
            .find_map(|name| std::env::var_os(name).filter(|value| !value.is_empty()))
        {
            return Self::open(PathBuf::from(home));
        }
        let home = std::env::home_dir()
            .ok_or_else(|| LibraryError::Input("couldn't locate the home directory".to_owned()))?;
        Self::open_user_home(&home)
    }

    fn open_user_home(home: &Path) -> Result<Self, LibraryError> {
        let old = home.join(OLD_HOME);
        let new = home.join(NEW_HOME);
        if old.is_dir() && !new.exists() {
            if let Err(source) = fs::rename(&old, &new) {
                if !(source.kind() == io::ErrorKind::NotFound && new.is_dir() && !old.exists()) {
                    return Err(LibraryError::io(&old, source));
                }
            }
        }
        Self::open(new)
    }

    pub fn home(&self) -> &Path {
        &self.home
    }

    pub fn path(&self) -> &Path {
        &self.path
    }

    pub fn save_pattern(&mut self, name: &str, text: &str) -> Result<Pattern, LibraryError> {
        self.save_pattern_with_status(name, text)
            .map(|(pattern, _)| pattern)
    }

    /// Return whether this save replaced a pattern, using the same snapshot as the write.
    pub fn save_pattern_with_status(
        &mut self,
        name: &str,
        text: &str,
    ) -> Result<(Pattern, bool), LibraryError> {
        check_name(name)?;
        self.update(|data| data.store_pattern(name, text, &now()))
    }

    /// Save an arrangement using the library's syntax-only validation.
    pub fn save_song(
        &mut self,
        name: &str,
        arrangement: &str,
        bpm: Option<Value>,
    ) -> Result<(), LibraryError> {
        check_name(name)?;
        self.update(|data| data.store_arrangement(name, arrangement, bpm, &now()))
    }

    /// Validate references and save under the same writer lock.
    pub fn save_checked_song(
        &mut self,
        name: &str,
        arrangement: &str,
        bpm: Option<Value>,
    ) -> Result<Vec<Arc<Section>>, LibraryError> {
        self.update(|data| data.save_checked_song(name, arrangement, bpm, &now()))
    }

    pub fn delete(&mut self, name: &str) -> Result<String, LibraryError> {
        self.update(|data| data.delete(name))
    }

    pub fn set_alias(&mut self, name: &str, target: &str) -> Result<String, LibraryError> {
        let (name, value) = parse_alias(name, target)?;
        self.update(|data| Ok(data.store_alias(name, value)))
    }

    pub fn remove_alias(&mut self, name: &str) -> Result<String, LibraryError> {
        self.update(|data| data.remove_alias(name))
    }

    fn update<T>(
        &mut self,
        change: impl FnOnce(&mut LibraryData) -> Result<T, LibraryError>,
    ) -> Result<T, LibraryError> {
        let (data, result) = json_file::update(&self.path, ".library.lock", read_data, change)?;
        self.data = data;
        Ok(result)
    }
}

#[cfg(feature = "fs")]
impl std::ops::Deref for Library {
    type Target = LibraryData;

    fn deref(&self) -> &Self::Target {
        &self.data
    }
}

impl LibraryData {
    /// Decode a snapshot, including older v1 fields and unknown extension data.
    pub fn from_json(bytes: &[u8]) -> Result<Self, LibraryError> {
        let data: Self = serde_json::from_slice(bytes)
            .map_err(|source| LibraryError::Input(format!("invalid library JSON: {source}")))?;
        data.validate_version()
    }

    pub fn to_json(&self) -> Result<Vec<u8>, LibraryError> {
        serde_json::to_vec(self).map_err(|source| LibraryError::Internal(source.to_string()))
    }

    fn validate_version(self) -> Result<Self, LibraryError> {
        if self.version != VERSION {
            return Err(LibraryError::Input(format!(
                "unsupported library version {}",
                self.version
            )));
        }
        Ok(self)
    }

    pub fn patterns(&self) -> &BTreeMap<String, SavedPattern> {
        &self.patterns
    }

    pub fn songs(&self) -> &BTreeMap<String, SavedSong> {
        &self.songs
    }

    pub fn aliases(&self) -> &AliasMap {
        &self.aliases
    }

    pub fn names(&self) -> Vec<&str> {
        let mut names: Vec<_> = self
            .patterns
            .keys()
            .chain(self.songs.keys())
            .map(String::as_str)
            .collect();
        names.sort_by_cached_key(|name| name.to_lowercase());
        names
    }

    /// Save a pattern with a timestamp supplied by the host.
    pub fn save_pattern(
        &mut self,
        name: &str,
        text: &str,
        saved_at: &str,
    ) -> Result<(Pattern, bool), LibraryError> {
        check_name(name)?;
        self.store_pattern(name, text, saved_at)
    }

    fn store_pattern(
        &mut self,
        name: &str,
        text: &str,
        saved_at: &str,
    ) -> Result<(Pattern, bool), LibraryError> {
        let stored = match self.lookup(name) {
            Some(Entry::Song(stored)) => {
                return Err(LibraryError::Input(format!(
                    "'{stored}' is already a song; pick another name"
                )));
            }
            Some(Entry::Pattern(stored)) => Some(stored.to_owned()),
            None => None,
        };
        let pattern = self.parse(text)?;
        let updated = stored.is_some();
        if let Some(previous) = stored {
            self.patterns.remove(&previous);
        }
        self.patterns.insert(
            name.to_owned(),
            SavedPattern {
                text: text.to_owned(),
                saved: Some(saved_at.to_owned()),
                extra: BTreeMap::new(),
            },
        );
        Ok((pattern, updated))
    }

    /// Save an arrangement using syntax-only validation and a host-supplied timestamp.
    pub fn save_song(
        &mut self,
        name: &str,
        arrangement: &str,
        bpm: Option<Value>,
        saved_at: &str,
    ) -> Result<(), LibraryError> {
        check_name(name)?;
        self.store_arrangement(name, arrangement, bpm, saved_at)
    }

    fn store_arrangement(
        &mut self,
        name: &str,
        arrangement: &str,
        bpm: Option<Value>,
        saved_at: &str,
    ) -> Result<(), LibraryError> {
        let previous = self.song_write_name(name)?;
        parse_arrangement(arrangement)?;
        self.store_song(previous, name, arrangement, bpm, saved_at);
        Ok(())
    }

    pub fn save_checked_song(
        &mut self,
        name: &str,
        arrangement: &str,
        bpm: Option<Value>,
        saved_at: &str,
    ) -> Result<Vec<Arc<Section>>, LibraryError> {
        let sections = self.expand(arrangement, tempo_override(bpm.as_ref())?)?;
        check_name(name)?;
        let previous = self.song_write_name(name)?;
        self.store_song(previous, name, arrangement, bpm, saved_at);
        Ok(sections)
    }

    pub fn delete(&mut self, name: &str) -> Result<String, LibraryError> {
        match self.lookup(name) {
            Some(Entry::Pattern(stored)) => {
                let stored = stored.to_owned();
                self.patterns.remove(&stored);
                Ok(format!("deleted pattern '{stored}'"))
            }
            Some(Entry::Song(stored)) => {
                let stored = stored.to_owned();
                self.songs.remove(&stored);
                Ok(format!("deleted song '{stored}'"))
            }
            None => Err(LibraryError::Input(format!("nothing saved as '{name}'"))),
        }
    }

    pub fn set_alias(&mut self, name: &str, target: &str) -> Result<String, LibraryError> {
        let (name, value) = parse_alias(name, target)?;
        Ok(self.store_alias(name, value))
    }

    fn store_alias(&mut self, name: String, value: String) -> String {
        self.aliases.insert(name, value.clone());
        value
    }

    pub fn remove_alias(&mut self, name: &str) -> Result<String, LibraryError> {
        let name = name.to_lowercase();
        let defaults = default_aliases();
        let built_in = defaults.get(&name);
        if self.aliases.remove(&name).is_some() {
            let suffix = built_in.map_or_else(String::new, |target| {
                format!(" (back to the built-in {target})")
            });
            Ok(format!("removed '{name}'{suffix}"))
        } else if built_in.is_some() {
            Err(LibraryError::Input(format!(
                "'{name}' is built in; point it somewhere else with set_alias instead"
            )))
        } else {
            Err(LibraryError::Input(format!("no alias '{name}'")))
        }
    }

    fn song_write_name(&self, name: &str) -> Result<Option<String>, LibraryError> {
        match self.lookup(name) {
            Some(Entry::Pattern(stored)) => Err(LibraryError::Input(format!(
                "'{stored}' is already a pattern; pick another name"
            ))),
            Some(Entry::Song(stored)) => Ok(Some(stored.to_owned())),
            None => Ok(None),
        }
    }

    fn store_song(
        &mut self,
        previous: Option<String>,
        name: &str,
        arrangement: &str,
        bpm: Option<Value>,
        saved_at: &str,
    ) {
        if let Some(previous) = previous {
            self.songs.remove(&previous);
        }
        self.songs.insert(
            name.to_owned(),
            SavedSong {
                arrangement: arrangement.to_owned(),
                bpm,
                saved: Some(saved_at.to_owned()),
                extra: BTreeMap::new(),
            },
        );
    }

    pub fn get_pattern(&self, name: &str) -> Result<Option<Pattern>, NotationError> {
        let Some(Entry::Pattern(stored)) = self.lookup(name) else {
            return Ok(None);
        };
        self.parse(&self.patterns[stored].text)
            .map(Some)
            .map_err(|mut error| {
                error.0.insert(
                    0,
                    Issue {
                        line: 0,
                        column: None,
                        message: format!("saved pattern '{stored}' no longer parses:"),
                    },
                );
                error
            })
    }

    pub fn get_song(&self, name: &str) -> Option<Song> {
        let Entry::Song(stored) = self.lookup(name)? else {
            return None;
        };
        let song = &self.songs[stored];
        Some(Song {
            arrangement: song.arrangement.clone(),
            bpm: tempo_override(song.bpm.as_ref()),
        })
    }

    /// Resolve an arrangement against the currently saved patterns and songs.
    pub fn expand(
        &self,
        arrangement: &str,
        bpm: Option<u16>,
    ) -> Result<Vec<Arc<Section>>, NotationError> {
        expand(
            arrangement,
            |name| self.get_pattern(name).map(|pattern| pattern.map(Arc::new)),
            |name| self.get_song(name),
            bpm,
        )
    }

    pub fn lookup(&self, name: &str) -> Option<Entry<'_>> {
        let key = name.to_lowercase();
        if let Some(stored) = self
            .patterns
            .keys()
            .find(|stored| stored.to_lowercase() == key)
        {
            return Some(Entry::Pattern(stored));
        }
        self.songs
            .keys()
            .find(|stored| stored.to_lowercase() == key)
            .map(|stored| Entry::Song(stored))
    }

    pub fn effective_aliases(&self) -> AliasMap {
        let mut aliases = default_aliases();
        aliases.extend(self.aliases.clone());
        aliases
    }

    pub fn parse(&self, text: &str) -> Result<Pattern, NotationError> {
        parse_pattern(text, Some(&self.effective_aliases()))
    }
}

#[cfg(feature = "fs")]
fn read_data(path: &Path) -> Result<LibraryData, LibraryError> {
    let data: LibraryData = json_file::read_or_default(path)?;
    data.validate_version()
}

fn parse_alias(name: &str, target: &str) -> Result<(String, String), LibraryError> {
    let name = name.to_lowercase();
    check_name(&name)?;
    let parsed = parse_target(target).ok_or_else(|| {
        LibraryError::Input(format!(
            "'{target}' isn't a pad (A1, B., CEnter), MIDI note (0-127) or channel (ch1-ch16)"
        ))
    })?;
    let value = match parsed {
        Target::Note { note, .. } => note.to_string(),
        _ => parsed.label().to_owned(),
    };
    Ok((name, value))
}

fn check_name(name: &str) -> Result<(), LibraryError> {
    // Python's end-of-line anchor permits one final newline in this pattern.
    if !VALID_NAME.is_match(name.strip_suffix('\n').unwrap_or(name)) || REPEAT_NAME.is_match(name) {
        return Err(LibraryError::Input(format!(
            "'{name}' isn't a valid name. Use letters, digits, _ or -, starting with a letter"
        )));
    }
    if name.trim() == name && matches!(parse_target(name), Some(Target::Pad { .. })) {
        return Err(LibraryError::Input(format!(
            "'{name}' looks like a pad label; pick another name"
        )));
    }
    Ok(())
}

#[cfg(feature = "fs")]
fn now() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Secs, false)
}

/// Validate a tempo accepted by the browser and preserved in v1 work files.
pub fn tempo_override(raw: Option<&Value>) -> Result<Option<u16>, NotationError> {
    let Some(value) = raw else { return Ok(None) };
    let bpm = match value {
        Value::Null | Value::Bool(false) => return Ok(None),
        Value::Number(n) if n.as_f64() == Some(0.0) => return Ok(None),
        Value::String(text) if text.is_empty() => return Ok(None),
        Value::Number(n) => n
            .as_u64()
            .and_then(|n| u16::try_from(n).ok())
            .filter(|n| (20..=300).contains(n)),
        Value::String(text) => parse_bpm(text),
        _ => None,
    };
    bpm.map(Some).ok_or_else(|| {
        let shown = match value {
            Value::Bool(true) => "True".to_owned(),
            Value::String(text) => format!("'{text}'"),
            _ => value.to_string(),
        };
        NotationError(vec![Issue {
            line: 0,
            column: None,
            message: format!("bpm needs a whole number from 20 to 300, not {shown}"),
        }])
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn host_snapshot_round_trip_keeps_v1_data_and_supplied_save_times() {
        let mut library = LibraryData::from_json(
            br#"{"version":1,"patterns":{"verse":{"text":"kick: x...","legacy":true}},"extra":"kept"}"#,
        )
        .unwrap();
        let saved_at = "2026-11-29T12:00:00Z";
        library
            .save_pattern("chorus", "kick: x...", saved_at)
            .unwrap();
        library
            .save_checked_song("set", "verse, chorus", Some(Value::from(120)), saved_at)
            .unwrap();

        let bytes = library.to_json().unwrap();
        let reloaded = LibraryData::from_json(&bytes).unwrap();
        assert_eq!(
            reloaded.patterns()["chorus"].saved.as_deref(),
            Some(saved_at)
        );
        assert_eq!(reloaded.songs()["set"].saved.as_deref(), Some(saved_at));
        let json: Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(json["extra"], "kept");
        assert_eq!(json["patterns"]["verse"]["legacy"], true);
    }
}
