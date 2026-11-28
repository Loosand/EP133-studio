use crate::Beat;
use regex::Regex;
use serde::Serialize;
use serde_json::{json, Value};
use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::fmt;
use std::sync::LazyLock;

pub type AliasMap = BTreeMap<String, String>;

const PAD_KEYS: [&str; 12] = [
    ".", "0", "Enter", "1", "2", "3", "4", "5", "6", "7", "8", "9",
];
const NOTE_NAMES: [&str; 12] = [
    "C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B",
];
const DEFAULT_ALIASES: &[(&str, &str)] = &[
    ("kick", "A."),
    ("bd", "A."),
    ("kick2", "A0"),
    ("clap", "AEnter"),
    ("cp", "AEnter"),
    ("snare", "A1"),
    ("sd", "A1"),
    ("snare2", "A2"),
    ("rim", "A3"),
    ("rimshot", "A3"),
    ("tambo", "A4"),
    ("tambourine", "A4"),
    ("hat", "A5"),
    ("hh", "A5"),
    ("hihat", "A5"),
    ("openhat", "A6"),
    ("oh", "A6"),
    ("perc", "A7"),
    ("ride", "A8"),
    ("ride2", "A9"),
    ("bass", "B."),
    ("keys", "C."),
];
const NAME: &str = r"(?:[A-Za-z0-9][\p{L}\p{N}_.\-]*|[A-Da-d][.↵])";
const NOTES_NAME: &str = r"(?:[A-Za-zİıſK0-9][\p{L}\p{N}_.\-]*|[A-Da-d][.↵])";
const SPACE: &str = r"[\s\x1c-\x1f]";
const INVALID_STEP: &str =
    "Steps are x X o 1-9 (hits), . (rest), - (hold); spaces and | are ignored";

/// The built-in EP-133 kit aliases, before user overrides.
pub fn default_aliases() -> AliasMap {
    DEFAULT_ALIASES
        .iter()
        .map(|&(name, target)| (name.to_owned(), target.to_owned()))
        .collect()
}

static TRACK: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(&format!(r"^({NAME}){SPACE}*:(.*)$")).expect("valid track expression")
});
static NOTES: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(&format!(r"^({NOTES_NAME}){SPACE}+(?i:notes){SPACE}*:(.*)$"))
        .expect("valid notes expression")
});
static MAP_NAME: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(&format!(r"^{NAME}$")).expect("valid map name expression"));
static LINE_BREAK: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(r"\r\n|[\n\r\v\f\x1c-\x1e\u0085\u2028\u2029]").expect("valid line break expression")
});
static ARRANGEMENT: LazyLock<Regex> = LazyLock::new(|| {
    let word = r"[\p{L}\p{N}_.\-]+";
    Regex::new(&format!(
        r"^({word}(?:{SPACE}*\+{SPACE}*{word})*)(?:{SPACE}+[x×]{SPACE}*(\d+))?$"
    ))
    .expect("valid arrangement expression")
});
static DECIMAL: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r"^\d$").expect("valid decimal expression"));

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(crate) enum Grid {
    Quarter,
    Eighth,
    Sixteenth,
    ThirtySecond,
    EighthTriplet,
    SixteenthTriplet,
}

impl Grid {
    fn parse(text: &str) -> Option<Self> {
        match text {
            "1/4" => Some(Self::Quarter),
            "1/8" => Some(Self::Eighth),
            "1/16" => Some(Self::Sixteenth),
            "1/32" => Some(Self::ThirtySecond),
            "1/8t" => Some(Self::EighthTriplet),
            "1/16t" => Some(Self::SixteenthTriplet),
            _ => None,
        }
    }

    pub(crate) fn name(self) -> &'static str {
        match self {
            Self::Quarter => "1/4",
            Self::Eighth => "1/8",
            Self::Sixteenth => "1/16",
            Self::ThirtySecond => "1/32",
            Self::EighthTriplet => "1/8t",
            Self::SixteenthTriplet => "1/16t",
        }
    }

    pub(crate) fn steps(self) -> usize {
        match self {
            Self::Quarter => 1,
            Self::Eighth => 2,
            Self::Sixteenth => 4,
            Self::ThirtySecond => 8,
            Self::EighthTriplet => 3,
            Self::SixteenthTriplet => 6,
        }
    }
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct Issue {
    pub line: usize,
    pub column: Option<usize>,
    pub message: String,
}

impl Issue {
    fn new(line: usize, message: impl Into<String>) -> Self {
        Self {
            line,
            column: None,
            message: message.into(),
        }
    }

    fn at(line: usize, column: usize, message: impl Into<String>) -> Self {
        Self {
            column: Some(column),
            ..Self::new(line, message)
        }
    }
}

impl fmt::Display for Issue {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        if self.line != 0 {
            write!(f, "line {}", self.line)?;
            if let Some(column) = self.column {
                write!(f, ", col {column}")?;
            }
            write!(f, ": ")?;
        }
        f.write_str(&self.message)
    }
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct NotationError(pub Vec<Issue>);

impl NotationError {
    pub(crate) fn global(message: impl Into<String>) -> Self {
        Self(vec![Issue::new(0, message)])
    }
}

impl fmt::Display for NotationError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        for (index, issue) in self.0.iter().enumerate() {
            if index != 0 {
                f.write_str("\n")?;
            }
            write!(f, "{issue}")?;
        }
        Ok(())
    }
}

impl std::error::Error for NotationError {}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub(crate) enum Step {
    Hit(u8),
    Hold,
    Rest,
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Target {
    Pad { note: u8, label: String },
    Note { note: u8, label: String },
    Channel { channel: u8, label: String },
}

impl Target {
    pub fn label(&self) -> &str {
        match self {
            Self::Pad { label, .. } | Self::Note { label, .. } | Self::Channel { label, .. } => {
                label
            }
        }
    }

    pub fn note(&self) -> Option<u8> {
        match self {
            Self::Pad { note, .. } | Self::Note { note, .. } => Some(*note),
            Self::Channel { .. } => None,
        }
    }

    pub fn channel(&self) -> Option<u8> {
        match self {
            Self::Channel { channel, .. } => Some(*channel),
            _ => None,
        }
    }

    fn kind(&self) -> &'static str {
        match self {
            Self::Pad { .. } => "pad",
            Self::Note { .. } => "note",
            Self::Channel { .. } => "channel",
        }
    }
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Track {
    pub(crate) name: String,
    pub(crate) target: Target,
    pub(crate) steps: Vec<Step>,
    symbols: Vec<char>,
    pub(crate) notes: Vec<Vec<u8>>,
    line: usize,
}

impl Track {
    pub fn target(&self) -> &Target {
        &self.target
    }

    pub fn chords(&self) -> &[Vec<u8>] {
        &self.notes
    }

    pub(crate) fn step(&self, index: usize) -> Step {
        self.steps[index % self.steps.len()]
    }
}

/// A validated pattern. Each track divides the pattern length and pitched tracks have chords.
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Pattern {
    pub(crate) tracks: Vec<Track>,
    pub(crate) length: usize,
    pub(crate) grid: Grid,
    pub(crate) bpm: u16,
    pub(crate) swing: u8,
    source: String,
    warnings: Vec<String>,
    maps: BTreeMap<String, String>,
}

impl Pattern {
    pub fn bpm(&self) -> u16 {
        self.bpm
    }

    pub fn set_bpm(&mut self, bpm: u16) -> Result<(), NotationError> {
        if !(20..=300).contains(&bpm) {
            return Err(NotationError::global(format!(
                "bpm needs a whole number from 20 to 300, not {bpm}"
            )));
        }
        self.bpm = bpm;
        Ok(())
    }

    pub fn tracks(&self) -> &[Track] {
        &self.tracks
    }

    pub fn step_count(&self) -> usize {
        self.length
    }

    pub fn track_names(&self) -> impl Iterator<Item = &str> {
        self.tracks.iter().map(|track| track.name.as_str())
    }

    pub fn step_beats(&self) -> Beat {
        Beat::fraction(1, self.grid.steps() as i64)
    }

    pub fn length_beats(&self) -> Beat {
        self.step_beats() * self.length
    }

    /// The pattern shape consumed by the visualiser.
    pub fn to_json(&self) -> Value {
        let tracks: Vec<_> = self
            .tracks
            .iter()
            .map(|track| {
                json!({
                    "name": track.name,
                    "target": {
                        "kind": track.target.kind(), "label": track.target.label(),
                        "note": track.target.note(), "channel": track.target.channel(),
                    },
                    "symbols": track.symbols, "notes": chord_names(track),
                    "midi_notes": track.notes, "line": track.line,
                })
            })
            .collect();
        json!({
            "bpm": self.bpm, "swing": self.swing, "grid": self.grid.name(),
            "steps_per_beat": self.grid.steps(), "step_beats": self.step_beats().as_f64(),
            "length": self.length, "beats": self.length_beats().as_f64(),
            "maps": self.maps, "warnings": self.warnings, "source": self.source, "tracks": tracks,
        })
    }
}

fn is_space(ch: char) -> bool {
    ch.is_whitespace() || ('\u{1c}'..='\u{1f}').contains(&ch)
}

fn trim(text: &str) -> &str {
    text.trim_matches(is_space)
}

fn strip_comment(text: &str) -> &str {
    let mut after_space = true;
    for (offset, ch) in text.char_indices() {
        if ch == '#' && after_space {
            return &text[..offset];
        }
        after_space = is_space(ch);
    }
    text
}

fn decimal_char(ch: char) -> Option<u16> {
    if let Some(ascii) = ch.to_digit(10) {
        return Some(ascii as u16);
    }
    let is_decimal = |c: char| DECIMAL.is_match(c.encode_utf8(&mut [0; 4]));
    if !is_decimal(ch) {
        return None;
    }
    // Unicode decimal digits occur in runs of ten, including adjacent mathematical alphabets.
    let value = ch as u32;
    let mut start = value;
    while start > 0 && char::from_u32(start - 1).is_some_and(is_decimal) {
        start -= 1;
    }
    Some(((value - start) % 10) as u16)
}

fn decimal(text: &str) -> Option<u16> {
    if text.is_empty() {
        return None;
    }
    text.chars().try_fold(0u16, |number, ch| {
        number.checked_mul(10)?.checked_add(decimal_char(ch)?)
    })
}

/// Parse a notation tempo, using the same decimal and range rules as @bpm.
pub fn parse_bpm(text: &str) -> Option<u16> {
    decimal(text).filter(|n| (20..=300).contains(n))
}

/// Return the EP-133 pad for a MIDI note in its default pad range.
pub fn note_pad(note: u8) -> Option<String> {
    (36..=83).contains(&note).then(|| {
        let index = (note - 36) as usize;
        format!(
            "{}{}",
            char::from(b'A' + (index / 12) as u8),
            PAD_KEYS[index % 12]
        )
    })
}

/// Parse a pad label, a MIDI note number or an explicit MIDI channel.
pub fn parse_target(text: &str) -> Option<Target> {
    let text = trim(text);
    let mut chars = text.chars();
    let first = chars.next()?.to_ascii_uppercase();
    if ('A'..='D').contains(&first) {
        let rest = chars.as_str();
        let key = match rest.to_ascii_uppercase().as_str() {
            "ENTER" | "E" | "FX" | "↵" => "Enter",
            _ => rest,
        };
        if let Some(index) = PAD_KEYS
            .iter()
            .position(|value| *value == key && (key != "Enter" || !rest.is_empty()))
        {
            let note = 36 + (first as u8 - b'A') * 12 + index as u8;
            return Some(Target::Pad {
                note,
                label: format!("{first}{key}"),
            });
        }
    }
    if text
        .get(..2)
        .is_some_and(|prefix| prefix.eq_ignore_ascii_case("ch"))
    {
        let suffix = &text[2..];
        if suffix.chars().count() <= 2 {
            if let Some(channel) = decimal(suffix).filter(|n| (1..=16).contains(n)) {
                return Some(Target::Channel {
                    channel: channel as u8,
                    label: format!("ch{channel}"),
                });
            }
        }
    }
    let note = decimal(text).filter(|n| *n <= 127)? as u8;
    Some(Target::Note {
        note,
        label: note_pad(note).unwrap_or_else(|| note.to_string()),
    })
}

fn parse_note(text: &str) -> Option<u8> {
    if let Some(value) = decimal(text) {
        return (value <= 127).then_some(value as u8);
    }
    let mut chars = text.chars().peekable();
    let pitch = match chars.next()?.to_ascii_uppercase() {
        'C' => 0,
        'D' => 2,
        'E' => 4,
        'F' => 5,
        'G' => 7,
        'A' => 9,
        'B' => 11,
        _ => return None,
    };
    let accidental = match chars.peek() {
        Some('#') => {
            chars.next();
            1
        }
        Some('b') => {
            chars.next();
            -1
        }
        _ => 0,
    };
    let negative = chars.next_if_eq(&'-').is_some();
    let value = i16::try_from(decimal_char(chars.next()?)?).ok()?;
    if chars.next().is_some() {
        return None;
    }
    let octave = if negative { -value } else { value };
    let midi = (octave + 1) * 12 + pitch + accidental;
    (0..=127).contains(&midi).then_some(midi as u8)
}

pub(crate) fn note_parts(note: u8) -> (char, Option<char>, i8) {
    let mut name = NOTE_NAMES[(note % 12) as usize].chars();
    (
        name.next().expect("pitch name starts with a letter"),
        name.next(),
        (note / 12) as i8 - 1,
    )
}

pub fn note_name(note: u8) -> String {
    format!(
        "{}{}",
        NOTE_NAMES[(note % 12) as usize],
        (note / 12) as i8 - 1
    )
}

fn chord_names(track: &Track) -> Vec<String> {
    track
        .notes
        .iter()
        .map(|chord| {
            chord
                .iter()
                .map(|&note| note_name(note))
                .collect::<Vec<_>>()
                .join("+")
        })
        .collect()
}

fn parse_steps(track: &mut Track, line: SourceLine<'_>, issues: &mut Vec<Issue>) {
    let initial_length = track.steps.len();
    for (offset, ch) in line.content.chars().enumerate() {
        let column = line.column + offset;
        let step = match ch {
            ' ' | '\t' | '|' => continue,
            'x' => Step::Hit(100),
            'X' => Step::Hit(127),
            'o' => Step::Hit(50),
            '1'..='9' => Step::Hit(((u16::from(ch as u8 - b'0') * 127 + 4) / 9) as u8),
            '.' => Step::Rest,
            '-' => {
                if matches!(track.steps.last(), None | Some(Step::Rest)) {
                    issues.push(Issue::at(
                        line.line,
                        column,
                        "'-' (hold) must follow a hit or another '-'",
                    ));
                }
                Step::Hold
            }
            '0' => {
                issues.push(Issue::at(
                    line.line,
                    column,
                    "'0' is not a step; use '.' for a rest or 1-9 for a level",
                ));
                Step::Rest
            }
            _ => {
                issues.push(Issue::at(
                    line.line,
                    column,
                    format!("unknown step '{ch}'. {INVALID_STEP}"),
                ));
                Step::Rest
            }
        };
        track.steps.push(step);
        track.symbols.push(ch);
    }
    if initial_length == track.steps.len() {
        issues.push(Issue::new(
            line.line,
            format!("track '{}' has no steps", line.name),
        ));
    }
}

fn parse_notes(track: &mut Track, line: SourceLine<'_>, issues: &mut Vec<Issue>) {
    let mut rest = line.content;
    let mut column = line.column;
    while !rest.is_empty() {
        let contents = rest.trim_start_matches(is_space);
        column += rest[..rest.len() - contents.len()].chars().count();
        if contents.is_empty() {
            break;
        }
        let end = contents.find(is_space).unwrap_or(contents.len());
        let token = &contents[..end];
        let mut chord = Vec::new();
        for part in token.split('+') {
            if let Some(note) = parse_note(part) {
                chord.push(note);
            } else {
                issues.push(Issue::at(line.line, column, format!(
                    "'{part}' isn't a note. Use names like C2, F#3, Bb1 (C4 = middle C) or numbers 0-127; join chord notes with +"
                )));
            }
        }
        if !chord.is_empty() {
            track.notes.push(chord);
        }
        column += token.chars().count();
        rest = &contents[end..];
    }
}

struct SourceLine<'a> {
    line: usize,
    name: &'a str,
    content: &'a str,
    column: usize,
}

struct Settings {
    grid: Grid,
    bpm: u16,
    swing: u8,
    maps: BTreeMap<String, Target>,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            grid: Grid::Sixteenth,
            bpm: 120,
            swing: 50,
            maps: BTreeMap::new(),
        }
    }
}

fn parse_directive(body: &str, settings: &mut Settings) -> Result<(), String> {
    let body = trim(body);
    let (key, value) = body.split_once(is_space).unwrap_or((body, ""));
    let value = trim(value);
    match key.to_lowercase().as_str() {
        "bpm" => {
            settings.bpm = parse_bpm(value).ok_or("@bpm needs a whole number from 20 to 300")?;
        }
        "swing" => {
            settings.swing = decimal(value)
                .filter(|n| (50..=75).contains(n))
                .ok_or("@swing needs a percent from 50 (straight) to 75")?
                as u8;
        }
        "grid" => {
            settings.grid = Grid::parse(&value.to_lowercase())
                .ok_or("@grid must be one of 1/4, 1/8, 1/16, 1/32, 1/8t, 1/16t")?;
        }
        "map" => {
            let (name, target) = value
                .split_once('=')
                .filter(|(name, _)| MAP_NAME.is_match(trim(name)))
                .ok_or("write @map as: @map name = target  (e.g. @map bass = ch2)")?;
            let target = parse_target(target).ok_or_else(|| format!(
                "@map target '{}' isn't a pad (A1, B., CEnter), MIDI note (0-127) or channel (ch1-ch16)", trim(target),
            ))?;
            settings.maps.insert(trim(name).to_lowercase(), target);
        }
        key => {
            return Err(format!(
                "unknown directive '@{key}'. Use @bpm, @swing, @grid or @map"
            ))
        }
    }
    Ok(())
}

fn resolve(name: &str, settings: &Settings, aliases: &HashMap<String, &str>) -> Option<Target> {
    let key = name.to_lowercase();
    if let Some(target) = settings.maps.get(&key) {
        return Some(target.clone());
    }
    parse_target(aliases.get(&key).copied().unwrap_or(name))
}

/// Parse notation or return the located issues in line/column order.
/// Passing an alias map replaces the built-in aliases, as in the Python parser.
pub fn parse_pattern(text: &str, aliases: Option<&AliasMap>) -> Result<Pattern, NotationError> {
    let aliases: HashMap<_, _> = match aliases {
        Some(aliases) => aliases
            .iter()
            .map(|(k, v)| (k.to_lowercase(), v.as_str()))
            .collect(),
        None => DEFAULT_ALIASES
            .iter()
            .map(|&(k, v)| (k.to_owned(), v))
            .collect(),
    };
    let mut issues = Vec::new();
    let mut settings = Settings::default();
    let mut steps = Vec::new();
    let mut notes = Vec::new();

    // Resolve all directives before parsing tracks, including maps written below the track.
    for (index, raw) in LINE_BREAK.split(text).enumerate() {
        let line_no = index + 1;
        let line = strip_comment(raw).trim_end_matches(is_space);
        let stripped = trim(line);
        if stripped.is_empty() {
            continue;
        }
        if let Some(body) = stripped.strip_prefix('@') {
            if let Err(message) = parse_directive(body, &mut settings) {
                issues.push(Issue::new(line_no, message));
            }
            continue;
        }
        let (captures, lines) = if let Some(captures) = NOTES.captures(stripped) {
            (Some(captures), &mut notes)
        } else {
            (TRACK.captures(stripped), &mut steps)
        };
        if let Some(captures) = captures {
            let name = captures.get(1).expect("track name capture");
            let body = captures.get(2).expect("track body capture");
            let column = line[..line.len() - stripped.len()].chars().count()
                + stripped[..body.start()].chars().count()
                + 1;
            lines.push(SourceLine {
                line: line_no,
                name: name.as_str(),
                content: body.as_str(),
                column,
            });
        } else if stripped
            .chars()
            .all(|ch| matches!(ch, 'x' | 'X' | 'o' | '1'..='9' | '.' | '-' | '|' | ' '))
        {
            let old_name = raw[line.len()..]
                .trim_start_matches(['#', ' ', '\t'])
                .split(is_space)
                .find(|piece| !piece.is_empty())
                .unwrap_or("kick");
            issues.push(Issue::new(
                line_no,
                format!("missing track name. Put the sound first: '{old_name}: {stripped}'"),
            ));
        } else {
            issues.push(Issue::new(
                line_no,
                format!(
                "can't read '{stripped}'. Expected 'name: steps', 'name notes: ...' or '@directive'"
            ),
            ));
        }
    }

    let mut tracks = Vec::new();
    let mut track_index = HashMap::new();
    for line in steps {
        let index = *track_index.entry(line.name.to_lowercase()).or_insert_with(|| {
            let target = resolve(line.name, &settings, &aliases).unwrap_or_else(|| {
                issues.push(Issue::new(line.line, format!(
                    "unknown sound '{}'. Use a kit alias (kick, snare, hat, ...), a pad (A1, B., CEnter), a MIDI note (36), or add '@map {} = <target>'",
                    line.name, line.name,
                )));
                Target::Note { note: 0, label: "?".to_owned() }
            });
            let index = tracks.len();
            tracks.push(Track { name: line.name.to_owned(), target, steps: Vec::new(), symbols: Vec::new(), notes: Vec::new(), line: line.line });
            index
        });
        parse_steps(&mut tracks[index], line, &mut issues);
    }
    for line in notes {
        if let Some(&index) = track_index.get(&line.name.to_lowercase()) {
            parse_notes(&mut tracks[index], line, &mut issues);
        } else {
            issues.push(Issue::new(
                line.line,
                format!("'{} notes' has no '{}:' rhythm line", line.name, line.name),
            ));
        }
    }

    for track in &tracks {
        let name = &track.name;
        let label = track.target.label();
        match (track.target.channel().is_some(), track.notes.is_empty()) {
            (true, true) => issues.push(Issue::new(track.line, format!(
                "'{name}' plays on {label} and needs a '{name} notes: ...' line"
            ))),
            (false, false) => issues.push(Issue::new(track.line, format!(
                "'{name}' plays pad/note {label}, which has a fixed pitch. To play notes, map it to a MIDI channel ('@map {name} = ch2') and set that pad's channel on the device"
            ))),
            _ => {}
        }
    }
    if tracks.is_empty() && issues.is_empty() {
        issues.push(Issue::new(
            1,
            "no tracks. Write at least one line like 'kick: x...x...x...x...'",
        ));
    }
    let length = tracks
        .iter()
        .map(|track| track.steps.len())
        .max()
        .unwrap_or(0);
    if length > 1024 {
        issues.push(Issue::new(
            1,
            format!("pattern is {length} steps; the limit is 1024"),
        ));
    }
    validate_lengths(&tracks, length, settings.grid.steps(), &mut issues);
    if !issues.is_empty() {
        issues.sort_by_key(|issue| (issue.line, issue.column));
        return Err(NotationError(issues));
    }

    let warnings = warnings(&tracks, length);
    Ok(Pattern {
        tracks,
        length,
        bpm: settings.bpm,
        swing: settings.swing,
        grid: settings.grid,
        source: text.to_owned(),
        warnings,
        maps: settings
            .maps
            .into_iter()
            .map(|(key, target)| (key, target.label().to_owned()))
            .collect(),
    })
}

fn validate_lengths(tracks: &[Track], length: usize, beat: usize, issues: &mut Vec<Issue>) {
    let misfits: Vec<_> = tracks
        .iter()
        .filter(|track| !track.steps.is_empty() && !length.is_multiple_of(track.steps.len()))
        .collect();
    if misfits.is_empty() {
        return;
    }
    let longest = tracks
        .iter()
        .find(|track| track.steps.len() == length)
        .expect("longest track");
    for track in &misfits {
        issues.push(Issue::new(track.line, format!(
            "'{}' has {} steps, which doesn't divide the longest track '{}' ({length} steps). Every track must be as long as the longest or divide it evenly",
            track.name, track.steps.len(), longest.name
        )));
    }
    for track in std::iter::once(longest).chain(misfits) {
        if track.steps.len() % beat != 0 {
            issues.push(Issue::new(track.line, format!(
                "'{}' is {} steps, not a whole number of beats ({beat} steps per beat) — is a step missing or extra?",
                track.name, track.steps.len()
            )));
        }
    }
}

fn warnings(tracks: &[Track], length: usize) -> Vec<String> {
    let mut warnings = Vec::new();
    let mut starts = vec![0; length];
    for track in tracks {
        let pitched = track.target.channel().is_some();
        if pitched {
            let clashes: BTreeSet<_> = track
                .notes
                .iter()
                .flatten()
                .copied()
                .filter(|n| (36..=83).contains(n))
                .collect();
            if !clashes.is_empty() {
                let names = clashes
                    .into_iter()
                    .map(|note| {
                        format!(
                            "{} ({})",
                            note_name(note),
                            note_pad(note).expect("clashing pad")
                        )
                    })
                    .collect::<Vec<_>>()
                    .join(", ");
                warnings.push(format!(
                    "'{}' notes {names} share note numbers with pads. If the EP-133 receives on all channels (the default), those pads will play too. Keep pitched notes below C2, or set the system MIDI channel to 1 (see DEVICE.md).",
                    track.name
                ));
            }
        }
        let mut note_index = 0;
        for (step, voices) in starts.iter_mut().enumerate() {
            if matches!(track.step(step), Step::Hit(_)) {
                *voices += if pitched {
                    track.notes[note_index % track.notes.len()].len()
                } else {
                    1
                };
                note_index += 1;
            }
        }
    }
    if let Some(maximum) = starts.iter().copied().max().filter(|n| *n > 12) {
        let step = starts
            .iter()
            .position(|n| *n == maximum)
            .expect("maximum voice count")
            + 1;
        warnings.push(format!(
            "step {step} starts {maximum} notes at once; the EP-133 plays at most 16 mono or 12 stereo voices, so some will be cut short"
        ));
    }
    warnings
}

/// The normalised text shown by the MCP notation checker.
pub fn render_pattern(pattern: &Pattern) -> String {
    let beats = pattern.length_beats();
    let duration = if let Some(bars) = beats.whole_multiple(Beat::fraction(4, 1)) {
        format!("{bars} bar{}", if bars == 1 { "" } else { "s" })
    } else {
        let beats = beats.as_f64();
        let places = (5 - beats.log10().floor() as i32) as usize;
        let decimal = format!("{beats:.places$}");
        format!(
            "{} beats",
            decimal.trim_end_matches('0').trim_end_matches('.')
        )
    };
    let mut header = format!(
        "{} steps of {} ({duration}) · {} BPM",
        pattern.length,
        pattern.grid.name(),
        pattern.bpm
    );
    if pattern.swing != 50 {
        header.push_str(&format!(" · swing {}%", pattern.swing));
    }
    let mut lines = vec![header];
    let width = pattern
        .tracks
        .iter()
        .map(|track| track.name.chars().count())
        .max()
        .unwrap_or(0);
    for track in &pattern.tracks {
        let label = track.target.label();
        let target = match track.target.note() {
            Some(note) if label != note.to_string() => format!("{label} ({note})"),
            _ => label.to_owned(),
        };
        let symbols = track
            .symbols
            .chunks(pattern.grid.steps())
            .map(|beat| beat.iter().collect::<String>())
            .collect::<Vec<_>>()
            .join("|");
        let mut row = format!("  {:width$}  {target:10} {symbols}", track.name);
        if track.steps.len() < pattern.length {
            row.push_str(&format!("  ×{}", pattern.length / track.steps.len()));
        }
        if !track.notes.is_empty() {
            row.push_str("   ");
            row.push_str(&chord_names(track).join(" "));
        }
        lines.push(row);
    }
    lines.extend(
        pattern
            .warnings
            .iter()
            .map(|warning| format!("warning: {warning}")),
    );
    lines.join("\n")
}

#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct ArrangementEntry {
    pub names: Vec<String>,
    pub repeat: u16,
}

/// Parse the names, layers and repeat counts of a song arrangement.
pub fn parse_arrangement(text: &str) -> Result<Vec<ArrangementEntry>, NotationError> {
    let mut issues = Vec::new();
    let mut entries = Vec::new();
    for (index, line) in LINE_BREAK.split(text).enumerate() {
        for item in strip_comment(line)
            .split(',')
            .map(trim)
            .filter(|item| !item.is_empty())
        {
            let line = index + 1;
            let Some(parsed) = ARRANGEMENT.captures(item) else {
                issues.push(Issue::new(
                    line,
                    format!("can't read section '{item}'. Write 'name', 'name x4' or 'a+b x2'"),
                ));
                continue;
            };
            let repeat = parsed
                .get(2)
                .map_or(Some(1), |count| decimal(count.as_str()));
            if let Some(repeat) = repeat.filter(|n| (1..=999).contains(n)) {
                entries.push(ArrangementEntry {
                    names: parsed[1]
                        .split('+')
                        .map(|name| trim(name).to_owned())
                        .collect(),
                    repeat,
                });
            } else {
                issues.push(Issue::new(
                    line,
                    format!("repeat count in '{item}' must be 1-999"),
                ));
            }
        }
    }
    if entries.is_empty() && issues.is_empty() {
        issues.push(Issue::new(1, "empty arrangement"));
    }
    if issues.is_empty() {
        Ok(entries)
    } else {
        Err(NotationError(issues))
    }
}
