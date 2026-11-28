use crate::notation::{note_parts, Step, Track};
use crate::{Beat, Pattern};
use serde_json::{json, Value};
use std::collections::BTreeMap;

const BAR_BEATS: usize = 4;
const DIATONIC: [char; 7] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

#[derive(Clone, Copy, Debug)]
enum Clef {
    Percussion,
    Bass,
    Treble,
}

impl Clef {
    fn name(self) -> &'static str {
        match self {
            Self::Percussion => "percussion",
            Self::Bass => "bass",
            Self::Treble => "treble",
        }
    }

    fn xml(self) -> &'static str {
        match self {
            Self::Percussion => "<sign>percussion</sign>",
            Self::Bass => "<sign>F</sign><line>4</line>",
            Self::Treble => "<sign>G</sign><line>2</line>",
        }
    }
}

#[derive(Clone, Copy)]
enum Role {
    Kick,
    Tom,
    Perc,
    Snare,
    Rim,
    Clap,
    Hat,
    OpenHat,
    Ride,
    Crash,
    Bass,
    Keys,
    Other,
}

use Role::{Bass, Clap, Crash, Hat, Keys, Kick, OpenHat, Other, Perc, Ride, Rim, Snare, Tom};

const ROLE_WORDS: &[(&[&str], &[&str], Role)] = &[
    (&["kick", "bassdrum"], &["bd"], Kick),
    (&["snare"], &["sd"], Snare),
    (&["rim"], &[], Rim),
    (&["clap"], &["cp"], Clap),
    (&["openhat", "open"], &["oh"], OpenHat),
    (&["hat", "hihat", "closedhat"], &["hh", "ch"], Hat),
    (&["ride"], &[], Ride),
    (&["crash", "cymbal", "splash", "china"], &[], Crash),
    (&["tom"], &[], Tom),
    (
        &[
            "tambo",
            "tambourine",
            "perc",
            "bongo",
            "conga",
            "handdrum",
            "shaker",
            "cowbell",
            "clave",
            "cabasa",
            "guiro",
            "agogo",
        ],
        &[],
        Perc,
    ),
    (&["bass", "sub"], &[], Bass),
    (
        &[
            "keys", "piano", "chord", "lead", "synth", "organ", "pad", "strings", "melody",
        ],
        &[],
        Keys,
    ),
];

impl Role {
    fn for_track(track: &Track) -> Self {
        let name = track.name.to_lowercase();
        let stem = name.trim_end_matches(|ch: char| ch.is_ascii_digit());
        for &(prefixes, exact, role) in ROLE_WORDS {
            if prefixes.iter().any(|&prefix| name.starts_with(prefix)) || exact.contains(&stem) {
                return role;
            }
        }
        match track.target.label() {
            "A." | "A0" => Kick,
            "AEnter" => Clap,
            "A1" | "A2" => Snare,
            "A3" => Rim,
            "A4" | "A7" => Perc,
            "A5" => Hat,
            "A6" => OpenHat,
            "A8" => Ride,
            "A9" => Crash,
            label if label.starts_with('B') => Bass,
            label if label.starts_with('C') => Keys,
            _ => Other,
        }
    }

    fn head(self, track: &str, velocity: u8) -> Head {
        let (position, cross) = match self {
            Kick => (1, false),
            Tom => (6, false),
            Perc => (3, false),
            Snare => (5, false),
            Rim => (5, true),
            Clap => (7, false),
            Hat | OpenHat => (9, true),
            Ride => (8, true),
            Crash => (10, true),
            Bass => (2, false),
            Keys | Other => (4, false),
        };
        Head {
            track: track.to_owned(),
            velocity,
            position,
            cross,
            midi: None,
            accidental: None,
            open: matches!(self, OpenHat),
        }
    }
}

#[derive(Clone, Debug)]
struct Head {
    track: String,
    velocity: u8,
    position: i8,
    cross: bool,
    midi: Option<u8>,
    accidental: Option<char>,
    open: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum NoteValue {
    Whole,
    Half,
    Quarter,
    Eighth,
    Sixteenth,
    ThirtySecond,
    SixtyFourth,
}

impl NoteValue {
    const LONGEST_FIRST: [Self; 7] = [
        Self::Whole,
        Self::Half,
        Self::Quarter,
        Self::Eighth,
        Self::Sixteenth,
        Self::ThirtySecond,
        Self::SixtyFourth,
    ];

    fn length(self) -> Beat {
        match self {
            Self::Whole => Beat::fraction(4, 1),
            Self::Half => Beat::fraction(2, 1),
            Self::Quarter => Beat::fraction(1, 1),
            Self::Eighth => Beat::fraction(1, 2),
            Self::Sixteenth => Beat::fraction(1, 4),
            Self::ThirtySecond => Beat::fraction(1, 8),
            Self::SixtyFourth => Beat::fraction(1, 16),
        }
    }

    fn name(self) -> &'static str {
        match self {
            Self::Whole => "whole",
            Self::Half => "half",
            Self::Quarter => "quarter",
            Self::Eighth => "eighth",
            Self::Sixteenth => "16th",
            Self::ThirtySecond => "32nd",
            Self::SixtyFourth => "64th",
        }
    }
}

#[derive(Debug)]
struct Item {
    start: Beat,
    length: Beat,
    value: NoteValue,
    dots: u8,
    heads: Vec<Head>,
    tuplet: bool,
    tie_start: bool,
    tie_stop: bool,
}

impl Item {
    fn rest(start: Beat, value: NoteValue) -> Self {
        Self {
            start,
            length: value.length(),
            value,
            dots: 0,
            heads: Vec::new(),
            tuplet: false,
            tie_start: false,
            tie_stop: false,
        }
    }

    fn to_json(&self) -> Value {
        let heads: Vec<_> = self
            .heads
            .iter()
            .map(|head| {
                json!({
                    "track": head.track, "velocity": head.velocity, "position": head.position,
                    "notehead": if head.cross { "x" } else { "normal" },
                    "midi": head.midi, "accidental": head.accidental, "open": head.open,
                })
            })
            .collect();
        json!({
            "start": self.start.as_f64(), "length": self.length.as_f64(),
            "value": self.value.name(), "dots": self.dots, "rest": self.heads.is_empty(),
            "tuplet": self.tuplet, "tie_start": self.tie_start, "tie_stop": self.tie_stop, "heads": heads,
        })
    }
}

#[derive(Debug)]
struct Staff {
    name: String,
    clef: Clef,
    octave_shift: i8,
    bars: Vec<Vec<Item>>,
}

impl Staff {
    fn kind(&self) -> &'static str {
        if matches!(self.clef, Clef::Percussion) {
            "drums"
        } else {
            "pitched"
        }
    }
}

#[derive(Debug)]
pub struct Score {
    bpm: u16,
    grid: &'static str,
    steps_per_beat: usize,
    beats: Beat,
    staves: Vec<Staff>,
}

impl Score {
    /// The same written staves, rests, chords and ties that the browser draws.
    pub fn to_json(&self) -> Value {
        let staves: Vec<_> = self
            .staves
            .iter()
            .map(|staff| {
                let bars: Vec<_> = staff
                    .bars
                    .iter()
                    .map(|bar| bar.iter().map(Item::to_json).collect::<Vec<_>>())
                    .collect();
                json!({
                    "kind": staff.kind(), "name": staff.name, "clef": staff.clef.name(),
                    "octave_shift": staff.octave_shift, "bars": bars,
                })
            })
            .collect();
        json!({
            "bpm": self.bpm, "grid": self.grid, "steps_per_beat": self.steps_per_beat,
            "beats": self.beats.as_f64(), "staves": staves,
        })
    }

    /// Render a MusicXML 4.0 partwise score.
    pub fn musicxml(&self, title: &str) -> String {
        let mut xml = concat!(
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
            "<!DOCTYPE score-partwise PUBLIC \"-//Recordare//DTD MusicXML 4.0 Partwise//EN\" ",
            "\"http://www.musicxml.org/dtds/partwise.dtd\">",
            "<score-partwise version=\"4.0\"><work><work-title>",
        )
        .to_owned();
        xml.push_str(&escape(title));
        xml.push_str("</work-title></work><part-list>");
        for (index, staff) in self.staves.iter().enumerate() {
            let id = index + 1;
            xml.push_str(&format!(
                "<score-part id=\"P{id}\"><part-name>{}</part-name></score-part>",
                escape(&staff.name),
            ));
        }
        xml.push_str("</part-list>");
        for (index, staff) in self.staves.iter().enumerate() {
            let id = index + 1;
            xml.push_str(&format!("<part id=\"P{id}\">"));
            for (index, bar) in staff.bars.iter().enumerate() {
                xml.push_str(&format!("<measure number=\"{}\">", index + 1));
                if index == 0 {
                    measure_header(&mut xml, staff, self.bpm);
                }
                for item in bar {
                    if item.heads.is_empty() {
                        write_note(&mut xml, item, None, false);
                    }
                    for (index, head) in item.heads.iter().enumerate() {
                        write_note(&mut xml, item, Some(head), index != 0);
                    }
                }
                xml.push_str("</measure>");
            }
            xml.push_str("</part>");
        }
        xml.push_str("</score-partwise>");
        xml
    }
}

fn dots_length(value: NoteValue, dots: u8) -> Beat {
    match dots {
        1 => value.length().scale(3, 2),
        2 => value.length().scale(7, 4),
        _ => value.length(),
    }
}

fn spell(length: Beat, triplet: bool) -> Vec<(NoteValue, u8)> {
    let mut written = if triplet { length.scale(3, 2) } else { length };
    let mut pieces = Vec::new();
    while written > Beat::ZERO {
        for value in NoteValue::LONGEST_FIRST {
            for dots in 0..=2 {
                if dots_length(value, dots) == written {
                    pieces.push((value, dots));
                    return pieces;
                }
            }
        }
        let value = NoteValue::LONGEST_FIRST
            .into_iter()
            .find(|value| value.length() <= written)
            .expect("grid is representable in written durations");
        pieces.push((value, 0));
        written -= value.length();
    }
    pieces
}

#[derive(Debug)]
struct Span {
    start: usize,
    end: usize,
    heads: Vec<Head>,
    tied_in: bool,
    tied_out: bool,
}

impl Span {
    fn rest(start: usize, end: usize) -> Self {
        Self {
            start,
            end,
            heads: Vec::new(),
            tied_in: false,
            tied_out: false,
        }
    }
}

fn fill_bar(bar: usize, events: Vec<Span>, pattern: &Pattern) -> Vec<Item> {
    let beat_steps = pattern.grid.steps();
    let step = pattern.step_beats();
    let bar_start = bar * BAR_BEATS * beat_steps;
    let bar_end = bar_start + BAR_BEATS * beat_steps;
    if events.is_empty() {
        return vec![Item::rest(step * bar_start, NoteValue::Whole)];
    }

    let mut spans = Vec::new();
    let mut cursor = bar_start;
    for event in events {
        if event.start > cursor {
            spans.push(Span::rest(cursor, event.start));
        }
        cursor = event.end;
        spans.push(event);
    }
    if cursor < bar_end {
        spans.push(Span::rest(cursor, bar_end));
    }

    let mut items = Vec::new();
    let half = 2 * beat_steps;
    for span in spans {
        let mut position = span.start;
        let rest = span.heads.is_empty();
        while position < span.end {
            if rest && position % half == 0 && span.end - position >= half {
                items.push(Item::rest(step * position, NoteValue::Half));
                position += half;
                continue;
            }
            let piece_end = span.end.min((position / beat_steps + 1) * beat_steps);
            let whole_beat = position % beat_steps == 0 && piece_end - position == beat_steps;
            let tuplet = beat_steps.is_multiple_of(3) && !whole_beat;
            let pieces = spell(step * (piece_end - position), tuplet);
            let mut offset = Beat::ZERO;
            for (index, &(value, dots)) in pieces.iter().enumerate() {
                let written = dots_length(value, dots);
                let length = if tuplet { written.scale(2, 3) } else { written };
                let first = position == span.start && index == 0;
                let last = piece_end == span.end && index + 1 == pieces.len();
                items.push(Item {
                    start: step * position + offset,
                    length,
                    value,
                    dots,
                    heads: span.heads.clone(),
                    tuplet,
                    tie_start: !rest && (!last || span.tied_out),
                    tie_stop: !rest && (!first || span.tied_in),
                });
                offset += length;
            }
            position = piece_end;
        }
    }
    items
}

fn degree(letter: char) -> i8 {
    DIATONIC
        .iter()
        .position(|&note| note == letter)
        .expect("diatonic letter") as i8
}

fn pitch_position(note: u8, clef: Clef, octave_shift: i8) -> (i8, Option<char>) {
    let (letter, accidental, octave) = note_parts(note);
    let bottom = if matches!(clef, Clef::Bass) {
        2 * 7 + degree('G')
    } else {
        4 * 7 + degree('E')
    };
    (
        (octave + octave_shift) * 7 + degree(letter) - bottom,
        accidental,
    )
}

fn drum_staff(pattern: &Pattern, tracks: &[&Track], bars: usize) -> Staff {
    let mut onsets: BTreeMap<_, Vec<_>> = BTreeMap::new();
    for track in tracks {
        let role = Role::for_track(track);
        for index in 0..pattern.length {
            if let Step::Hit(velocity) = track.step(index) {
                onsets
                    .entry(index)
                    .or_default()
                    .push(role.head(&track.name, velocity));
            }
        }
    }
    for heads in onsets.values_mut() {
        heads.sort_by_key(|head| head.position);
    }
    let beat_steps = pattern.grid.steps();
    let bar_steps = BAR_BEATS * beat_steps;
    let bars = (0..bars)
        .map(|bar| {
            let lo = bar * bar_steps;
            let hi = lo + bar_steps;
            let mut in_bar = onsets.range(lo..hi).peekable();
            let mut events = Vec::new();
            while let Some((&start, heads)) = in_bar.next() {
                let beat_end = (start / beat_steps + 1) * beat_steps;
                let next = in_bar.peek().map_or(hi, |&(&next, _)| next);
                events.push(Span {
                    start,
                    end: beat_end.min(next),
                    heads: heads.clone(),
                    tied_in: false,
                    tied_out: false,
                });
            }
            fill_bar(bar, events, pattern)
        })
        .collect();
    Staff {
        name: "drums".to_owned(),
        clef: Clef::Percussion,
        octave_shift: 0,
        bars,
    }
}

fn pitched_staff(pattern: &Pattern, track: &Track, bars: usize) -> Staff {
    let mut midis: Vec<_> = track.notes.iter().flatten().copied().collect();
    midis.sort_unstable();
    let median = midis.get(midis.len() / 2).copied().unwrap_or(48);
    let clef = if median >= 60 {
        Clef::Treble
    } else {
        Clef::Bass
    };
    let mut octave_shift = 0;
    while octave_shift < 3 && pitch_position(median, clef, octave_shift).0 < 2 {
        octave_shift += 1;
    }

    let mut notes = Vec::new();
    for start in 0..pattern.length {
        let Step::Hit(velocity) = track.step(start) else {
            continue;
        };
        let mut end = start + 1;
        while end < pattern.length && track.step(end) == Step::Hold {
            end += 1;
        }
        let chord = &track.notes[notes.len() % track.notes.len()];
        let heads = chord
            .iter()
            .map(|&note| {
                let (position, accidental) = pitch_position(note, clef, octave_shift);
                Head {
                    track: track.name.clone(),
                    velocity,
                    position,
                    cross: false,
                    midi: Some(note),
                    accidental,
                    open: false,
                }
            })
            .collect();
        notes.push(Span {
            start,
            end,
            heads,
            tied_in: false,
            tied_out: false,
        });
    }
    let bar_steps = BAR_BEATS * pattern.grid.steps();
    let bars = (0..bars)
        .map(|bar| {
            let lo = bar * bar_steps;
            let hi = lo + bar_steps;
            let events = notes
                .iter()
                .filter(|note| note.end > lo && note.start < hi)
                .map(|note| Span {
                    start: note.start.max(lo),
                    end: note.end.min(hi),
                    heads: note.heads.clone(),
                    tied_in: note.start < lo,
                    tied_out: note.end > hi,
                })
                .collect();
            fill_bar(bar, events, pattern)
        })
        .collect();
    Staff {
        name: track.name.clone(),
        clef,
        octave_shift,
        bars,
    }
}

/// Write drums on one staff and each pitched track on its own staff.
/// Swing affects playback but leaves the written durations unchanged.
pub fn build_score(pattern: &Pattern) -> Score {
    let steps_per_beat = pattern.grid.steps();
    let bars = pattern.length.div_ceil(BAR_BEATS * steps_per_beat);
    let (drums, pitched): (Vec<_>, Vec<_>) = pattern
        .tracks
        .iter()
        .partition(|track| track.target.channel().is_none());
    let mut staves = Vec::new();
    if !drums.is_empty() {
        staves.push(drum_staff(pattern, &drums, bars));
    }
    staves.extend(
        pitched
            .into_iter()
            .map(|track| pitched_staff(pattern, track, bars)),
    );
    Score {
        bpm: pattern.bpm,
        grid: pattern.grid.name(),
        steps_per_beat,
        beats: pattern.length_beats(),
        staves,
    }
}

fn escape(text: &str) -> String {
    text.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

fn measure_header(xml: &mut String, staff: &Staff, bpm: u16) {
    let clef = staff.clef.xml();
    let octave = if staff.octave_shift == 0 {
        String::new()
    } else {
        format!(
            "<clef-octave-change>{}</clef-octave-change>",
            -staff.octave_shift
        )
    };
    xml.push_str(&format!(
        concat!(
        "<attributes><divisions>48</divisions><key><fifths>0</fifths></key>",
        "<time><beats>4</beats><beat-type>4</beat-type></time><clef>{}{}</clef></attributes>",
        "<direction placement=\"above\"><direction-type><metronome><beat-unit>quarter</beat-unit>",
        "<per-minute>{}</per-minute></metronome></direction-type><sound tempo=\"{}\"/></direction>",
    ),
        clef, octave, bpm, bpm
    ));
}

fn write_note(xml: &mut String, item: &Item, head: Option<&Head>, chord: bool) {
    xml.push_str("<note>");
    if chord {
        xml.push_str("<chord/>");
    }
    match head {
        None if item.value == NoteValue::Whole => xml.push_str("<rest measure=\"yes\"/>"),
        None => xml.push_str("<rest/>"),
        Some(head) => {
            if let Some(midi) = head.midi {
                let (letter, accidental, octave) = note_parts(midi);
                let alter = match accidental {
                    Some('#') => "<alter>1</alter>",
                    Some('b') => "<alter>-1</alter>",
                    _ => "",
                };
                xml.push_str(&format!(
                    "<pitch><step>{letter}</step>{alter}<octave>{octave}</octave></pitch>"
                ));
            } else {
                let degree = 4 * 7 + degree('E') + head.position;
                let letter = DIATONIC[(degree % 7) as usize];
                let octave = degree / 7;
                xml.push_str(&format!("<unpitched><display-step>{letter}</display-step><display-octave>{octave}</display-octave></unpitched>"));
            }
        }
    }
    let duration = item.length.tick(48);
    xml.push_str(&format!("<duration>{duration}</duration>"));
    if item.tie_stop {
        xml.push_str("<tie type=\"stop\"/>");
    }
    if item.tie_start {
        xml.push_str("<tie type=\"start\"/>");
    }
    xml.push_str(&format!("<type>{}</type>", item.value.name()));
    for _ in 0..item.dots {
        xml.push_str("<dot/>");
    }
    if let Some(accidental) = head.and_then(|head| head.accidental) {
        xml.push_str(if accidental == '#' {
            "<accidental>sharp</accidental>"
        } else {
            "<accidental>flat</accidental>"
        });
    }
    if item.tuplet {
        xml.push_str("<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>");
    }
    if head.is_some_and(|head| head.cross) {
        xml.push_str("<notehead>x</notehead>");
    }
    let accent = head.is_some_and(|head| head.velocity >= 120);
    if item.tie_stop || item.tie_start || accent {
        xml.push_str("<notations>");
        if item.tie_stop {
            xml.push_str("<tied type=\"stop\"/>");
        }
        if item.tie_start {
            xml.push_str("<tied type=\"start\"/>");
        }
        if accent {
            xml.push_str("<articulations><accent/></articulations>");
        }
        xml.push_str("</notations>");
    }
    xml.push_str("</note>");
}
