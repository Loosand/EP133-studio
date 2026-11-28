use chrono::{SecondsFormat, Utc};
use koii_notation::{
    default_aliases, expand, parse_arrangement, parse_bpm, parse_pattern, parse_target, AliasMap,
    Issue, NotationError, Pattern, Section, Song, Target,
};
use regex::Regex;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;
use std::fmt;
use std::fs::{self, File, OpenOptions};
use std::io::{self, BufReader};
use std::path::{Path, PathBuf};
use std::sync::{Arc, LazyLock};
use tempfile::Builder;

const VERSION: u32 = 1;
const LIBRARY_FILE: &str = "library.json";
const NEW_HOME: &str = ".koii-studio";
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

#[derive(Debug, Deserialize, Serialize)]
#[serde(default)]
struct Data {
    version: u32,
    patterns: BTreeMap<String, SavedPattern>,
    songs: BTreeMap<String, SavedSong>,
    aliases: AliasMap,
    #[serde(flatten)]
    extra: BTreeMap<String, Value>,
}

impl Default for Data {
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

impl LibraryError {
    fn io(path: &Path, source: io::Error) -> Self {
        Self::Io {
            path: path.to_owned(),
            source,
        }
    }

    fn json(path: &Path, source: serde_json::Error) -> Self {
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
            Self::Input(message) => f.write_str(message),
            Self::Notation(error) => error.fmt(f),
            Self::Io { path, source } => write!(f, "{}: {source}", path.display()),
            Self::Json { path, source } => write!(f, "{}: {source}", path.display()),
        }
    }
}

impl std::error::Error for LibraryError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        match self {
            Self::Input(_) => None,
            Self::Notation(source) => Some(source),
            Self::Io { source, .. } => Some(source),
            Self::Json { source, .. } => Some(source),
        }
    }
}

/// The same library.json v1 used by the Python app.
pub struct Library {
    home: PathBuf,
    path: PathBuf,
    data: Data,
}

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

    pub fn patterns(&self) -> &BTreeMap<String, SavedPattern> {
        &self.data.patterns
    }

    pub fn songs(&self) -> &BTreeMap<String, SavedSong> {
        &self.data.songs
    }

    pub fn aliases(&self) -> &AliasMap {
        &self.data.aliases
    }

    pub fn effective_aliases(&self) -> AliasMap {
        self.data.effective_aliases()
    }

    pub fn lookup(&self, name: &str) -> Option<Entry<'_>> {
        self.data.lookup(name)
    }

    pub fn names(&self) -> Vec<&str> {
        let mut names: Vec<_> = self
            .data
            .patterns
            .keys()
            .chain(self.data.songs.keys())
            .map(String::as_str)
            .collect();
        names.sort_by_cached_key(|name| name.to_lowercase());
        names
    }

    pub fn parse(&self, text: &str) -> Result<Pattern, NotationError> {
        self.data.parse(text)
    }

    pub fn get_pattern(&self, name: &str) -> Result<Option<Pattern>, NotationError> {
        self.data.get_pattern(name)
    }

    pub fn get_song(&self, name: &str) -> Option<Song> {
        self.data.get_song(name)
    }

    /// Resolve an arrangement against the currently saved patterns and songs.
    pub fn expand(
        &self,
        arrangement: &str,
        bpm: Option<u16>,
    ) -> Result<Vec<Arc<Section>>, NotationError> {
        self.data.expand(arrangement, bpm)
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
        self.update(|data| {
            let stored = match data.lookup(name) {
                Some(Entry::Song(stored)) => {
                    return Err(LibraryError::Input(format!(
                        "'{stored}' is already a song; pick another name"
                    )))
                }
                Some(Entry::Pattern(stored)) => Some(stored.to_owned()),
                None => None,
            };
            let pattern = data.parse(text)?;
            let updated = stored.is_some();
            if let Some(previous) = stored {
                data.patterns.remove(&previous);
            }
            data.patterns.insert(
                name.to_owned(),
                SavedPattern {
                    text: text.to_owned(),
                    saved: Some(now()),
                    extra: BTreeMap::new(),
                },
            );
            Ok((pattern, updated))
        })
    }

    /// Save an arrangement using the library's syntax-only validation.
    pub fn save_song(
        &mut self,
        name: &str,
        arrangement: &str,
        bpm: Option<Value>,
    ) -> Result<(), LibraryError> {
        check_name(name)?;
        self.update(|data| {
            let previous = data.song_write_name(name)?;
            parse_arrangement(arrangement)?;
            data.store_song(previous, name, arrangement, bpm);
            Ok(())
        })
    }

    /// Validate references and save under the same writer lock.
    pub fn save_checked_song(
        &mut self,
        name: &str,
        arrangement: &str,
        bpm: Option<Value>,
    ) -> Result<Vec<Arc<Section>>, LibraryError> {
        self.update(|data| {
            let sections = data.expand(arrangement, tempo_override(bpm.as_ref())?)?;
            check_name(name)?;
            let previous = data.song_write_name(name)?;
            data.store_song(previous, name, arrangement, bpm);
            Ok(sections)
        })
    }

    pub fn delete(&mut self, name: &str) -> Result<String, LibraryError> {
        self.update(|data| {
            let message = match data.lookup(name) {
                Some(Entry::Pattern(stored)) => {
                    let stored = stored.to_owned();
                    data.patterns.remove(&stored);
                    format!("deleted pattern '{stored}'")
                }
                Some(Entry::Song(stored)) => {
                    let stored = stored.to_owned();
                    data.songs.remove(&stored);
                    format!("deleted song '{stored}'")
                }
                None => return Err(LibraryError::Input(format!("nothing saved as '{name}'"))),
            };
            Ok(message)
        })
    }

    pub fn set_alias(&mut self, name: &str, target: &str) -> Result<String, LibraryError> {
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
        self.update(|data| {
            data.aliases.insert(name, value.clone());
            Ok(value)
        })
    }

    pub fn remove_alias(&mut self, name: &str) -> Result<String, LibraryError> {
        let name = name.to_lowercase();
        let defaults = default_aliases();
        let built_in = defaults.get(&name);
        self.update(|data| {
            if data.aliases.remove(&name).is_some() {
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
        })
    }

    fn update<T>(
        &mut self,
        change: impl FnOnce(&mut Data) -> Result<T, LibraryError>,
    ) -> Result<T, LibraryError> {
        fs::create_dir_all(&self.home).map_err(|source| LibraryError::io(&self.home, source))?;
        // Serialize Rust writers across processes. Python uses atomic replace but does not
        // take this lock, so the backend hand-off must close one runtime before opening the other.
        let lock_path = self.home.join(".library.lock");
        let lock = OpenOptions::new()
            .create(true)
            .truncate(false)
            .read(true)
            .write(true)
            .open(&lock_path)
            .map_err(|source| LibraryError::io(&lock_path, source))?;
        lock.lock()
            .map_err(|source| LibraryError::io(&lock_path, source))?;
        let mut data = read_data(&self.path)?;
        let result = change(&mut data)?;
        let mut temporary = Builder::new()
            .prefix(".library-")
            .suffix(".json")
            .tempfile_in(&self.home)
            .map_err(|source| LibraryError::io(&self.home, source))?;
        serde_json::to_writer_pretty(temporary.as_file_mut(), &data)
            .map_err(|source| LibraryError::json(&self.path, source))?;
        temporary
            .as_file()
            .sync_all()
            .map_err(|source| LibraryError::io(&self.path, source))?;
        temporary
            .persist(&self.path)
            .map_err(|error| LibraryError::io(&self.path, error.error))?;
        self.data = data;
        Ok(result)
    }
}

impl Data {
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
    ) {
        if let Some(previous) = previous {
            self.songs.remove(&previous);
        }
        self.songs.insert(
            name.to_owned(),
            SavedSong {
                arrangement: arrangement.to_owned(),
                bpm,
                saved: Some(now()),
                extra: BTreeMap::new(),
            },
        );
    }

    fn get_pattern(&self, name: &str) -> Result<Option<Pattern>, NotationError> {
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

    fn get_song(&self, name: &str) -> Option<Song> {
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
    fn expand(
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

    fn lookup(&self, name: &str) -> Option<Entry<'_>> {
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

    fn effective_aliases(&self) -> AliasMap {
        let mut aliases = default_aliases();
        aliases.extend(self.aliases.clone());
        aliases
    }

    fn parse(&self, text: &str) -> Result<Pattern, NotationError> {
        parse_pattern(text, Some(&self.effective_aliases()))
    }
}

fn read_data(path: &Path) -> Result<Data, LibraryError> {
    let file = match File::open(path) {
        Ok(file) => file,
        Err(source) if source.kind() == io::ErrorKind::NotFound => return Ok(Data::default()),
        Err(source) => return Err(LibraryError::io(path, source)),
    };
    let data: Data = serde_json::from_reader(BufReader::new(file))
        .map_err(|source| LibraryError::json(path, source))?;
    if data.version != VERSION {
        return Err(LibraryError::Input(format!(
            "unsupported library version {}",
            data.version
        )));
    }
    Ok(data)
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
