use crate::notation::Step;
use crate::{parse_arrangement, Beat, Issue, NotationError, Pattern};
use serde::Serialize;
use std::sync::Arc;

/// Note-off precedes note-on when both land at the same beat.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum EventKind {
    NoteOff,
    NoteOn,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct Event {
    pub beat: Beat,
    pub kind: EventKind,
    pub note: u8,
    pub velocity: u8,
    /// Explicit one-based MIDI channel. None uses the playback channel.
    pub channel: Option<u8>,
}

#[derive(Debug)]
pub struct Section {
    pub label: String,
    pub(crate) bpm: u16,
    pub(crate) length_beats: Beat,
    pub events: Vec<Event>,
    pub patterns: Vec<(String, Arc<Pattern>)>,
}

impl Section {
    pub fn bpm(&self) -> u16 {
        self.bpm
    }

    pub fn length_beats(&self) -> Beat {
        self.length_beats
    }

    pub fn seconds(&self) -> f64 {
        self.length_beats.as_f64() * 60.0 / f64::from(self.bpm)
    }
}

#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Song {
    pub arrangement: String,
    /// Persisted tempo validation is deferred until a song is played without an override.
    pub bpm: Result<Option<u16>, NotationError>,
}

fn step_time(pattern: &Pattern, index: usize) -> Beat {
    let step = pattern.step_beats();
    let swing = if index % 2 == 1 {
        step.scale(i64::from(pattern.swing) - 50, 50)
    } else {
        Beat::ZERO
    };
    step * index + swing
}

fn sort_events(events: &mut [Event]) {
    events.sort_by_key(|event| (event.beat, event.kind, event.note));
}

/// Compile consecutive passes. Pitched chords keep cycling across pass boundaries.
pub fn compile_pattern(pattern: &Pattern, cycles: usize) -> Vec<Event> {
    let length = pattern.length;
    let length_beats = pattern.length_beats();
    let mut events = Vec::new();
    for track in &pattern.tracks {
        let mut note_index = 0;
        let channel = track.target.channel();
        for cycle in 0..cycles {
            let offset = length_beats * cycle;
            for index in 0..length {
                let Step::Hit(velocity) = track.step(index) else {
                    continue;
                };
                let mut end = index + 1;
                while end < length && track.step(end) == Step::Hold {
                    end += 1;
                }
                let on = offset + step_time(pattern, index);
                let off = offset
                    + if end < length {
                        step_time(pattern, end)
                    } else {
                        length_beats
                    };
                let fixed_note = track.target.note();
                let notes = if let Some(note) = fixed_note.as_ref() {
                    std::slice::from_ref(note)
                } else {
                    let chord = &track.notes[note_index % track.notes.len()];
                    note_index += 1;
                    chord
                };
                for &note in notes {
                    events.push(Event {
                        beat: on,
                        kind: EventKind::NoteOn,
                        note,
                        velocity,
                        channel,
                    });
                    events.push(Event {
                        beat: off,
                        kind: EventKind::NoteOff,
                        note,
                        velocity: 0,
                        channel,
                    });
                }
            }
        }
    }
    sort_events(&mut events);
    events
}

fn tempo_override(bpm: Option<u16>) -> Result<Option<u16>, NotationError> {
    match bpm {
        None | Some(0) => Ok(None),
        Some(20..=300) => Ok(bpm),
        Some(bpm) => Err(NotationError::global(format!(
            "bpm needs a whole number from 20 to 300, not {bpm}"
        ))),
    }
}

/// Layer compiled patterns, repeating each pattern that fits evenly into the longest.
pub fn layer(
    patterns: Vec<(String, Arc<Pattern>)>,
    bpm: Option<u16>,
) -> Result<Section, NotationError> {
    let bpm = tempo_override(bpm)?;
    let default = patterns
        .first()
        .ok_or_else(|| NotationError::global("empty layer"))?
        .1
        .bpm;
    let length = patterns
        .iter()
        .map(|(_, p)| p.length_beats())
        .max()
        .unwrap_or_default();
    let mut issues = Vec::new();
    for (name, pattern) in &patterns {
        let beats = pattern.length_beats();
        if length.whole_multiple(beats).is_none() {
            issues.push(Issue {
                line: 0, column: None,
                message: format!("'{name}' is {beats} beats, which doesn't divide {length} beats; layered patterns must fit evenly into the longest one"),
            });
        }
    }
    if !issues.is_empty() {
        return Err(NotationError(issues));
    }
    let mut events = Vec::new();
    for (_, pattern) in &patterns {
        let count = length
            .whole_multiple(pattern.length_beats())
            .expect("validated layer length");
        events.extend(compile_pattern(pattern, count));
    }
    sort_events(&mut events);
    let label = patterns
        .iter()
        .map(|(name, _)| name.as_str())
        .collect::<Vec<_>>()
        .join("+");
    Ok(Section {
        label,
        bpm: bpm.unwrap_or(default),
        length_beats: length,
        events,
        patterns,
    })
}

/// Expand named patterns and nested songs with the lookup provided by the caller.
/// Repeated passes share a section, matching the playback view's section identity.
pub fn expand(
    arrangement: &str,
    get_pattern: impl Fn(&str) -> Result<Option<Arc<Pattern>>, NotationError>,
    get_song: impl Fn(&str) -> Option<Song>,
    bpm: Option<u16>,
) -> Result<Vec<Arc<Section>>, NotationError> {
    expand_at_depth(arrangement, &get_pattern, &get_song, bpm, 0)
}

fn expand_at_depth(
    arrangement: &str,
    get_pattern: &impl Fn(&str) -> Result<Option<Arc<Pattern>>, NotationError>,
    get_song: &impl Fn(&str) -> Option<Song>,
    bpm: Option<u16>,
    depth: usize,
) -> Result<Vec<Arc<Section>>, NotationError> {
    if depth > 8 {
        return Err(NotationError::global(
            "songs nest too deeply (does a song include itself?)",
        ));
    }
    let bpm = tempo_override(bpm)?;
    let mut sections = Vec::new();
    let mut issues = Vec::new();
    for part in parse_arrangement(arrangement)? {
        if part.names.len() == 1 {
            if let Some(song) = get_song(&part.names[0]) {
                let tempo = if bpm.is_some() { bpm } else { song.bpm? };
                let inner =
                    expand_at_depth(&song.arrangement, get_pattern, get_song, tempo, depth + 1)?;
                for _ in 0..part.repeat {
                    sections.extend(inner.iter().cloned());
                }
                continue;
            }
        }
        let mut found = Vec::new();
        for name in &part.names {
            if let Some(pattern) = get_pattern(name)? {
                found.push((name.clone(), pattern));
            } else {
                let hint = if get_song(name).is_some() {
                    "; it's a song (songs can't be layered with +)"
                } else {
                    ""
                };
                issues.push(Issue {
                    line: 0,
                    column: None,
                    message: format!("no pattern named '{name}'{hint}"),
                });
            }
        }
        if found.len() == part.names.len() {
            let section = Arc::new(layer(found, bpm)?);
            sections.extend(std::iter::repeat_n(section, usize::from(part.repeat)));
        }
    }
    if issues.is_empty() {
        Ok(sections)
    } else {
        Err(NotationError(issues))
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Serialize)]
pub struct TimedEvent {
    pub seconds: f64,
    pub kind: EventKind,
    pub note: u8,
    pub velocity: u8,
    /// Zero-based channel suitable for MIDI wire messages.
    pub channel: u8,
}

fn validate_channel(channel: u8) -> Result<(), NotationError> {
    if (1..=16).contains(&channel) {
        Ok(())
    } else {
        Err(NotationError::global("channel must be 1-16"))
    }
}

/// Flatten the sections into scheduled MIDI messages and the total duration.
pub fn timeline(
    sections: &[Arc<Section>],
    default_channel: u8,
) -> Result<(Vec<TimedEvent>, f64), NotationError> {
    validate_channel(default_channel)?;
    let mut output = Vec::new();
    let mut start = 0.0;
    for section in sections {
        let seconds_per_beat = 60.0 / f64::from(section.bpm);
        output.extend(section.events.iter().map(|event| TimedEvent {
            seconds: start + event.beat.as_f64() * seconds_per_beat,
            kind: event.kind,
            note: event.note,
            velocity: event.velocity,
            channel: event.channel.unwrap_or(default_channel) - 1,
        }));
        start += section.seconds();
    }
    Ok((output, start))
}

enum MidiEvent {
    Tempo(u32),
    Note(Event),
}

fn delta(output: &mut Vec<u8>, mut tick: u64) {
    let mut bytes = [0; 10];
    let mut start = bytes.len() - 1;
    bytes[start] = (tick & 0x7f) as u8;
    tick >>= 7;
    while tick > 0 {
        start -= 1;
        bytes[start] = ((tick & 0x7f) | 0x80) as u8;
        tick >>= 7;
    }
    output.extend_from_slice(&bytes[start..]);
}

/// Write the single-track format-1 MIDI used by the Python exporter.
pub fn midi_file(
    sections: &[Arc<Section>],
    default_channel: u8,
    ticks_per_beat: u16,
) -> Result<Vec<u8>, NotationError> {
    validate_channel(default_channel)?;
    if !(1..=0x7fff).contains(&ticks_per_beat) {
        return Err(NotationError::global("ticks per beat must be 1-32767"));
    }
    let mut absolute = Vec::new();
    let mut start = Beat::ZERO;
    let mut bpm = None;
    for section in sections {
        if Some(section.bpm) != bpm {
            let tempo = (60_000_000.0 / f64::from(section.bpm)).round_ties_even() as u32;
            absolute.push((start.tick(ticks_per_beat), 0, MidiEvent::Tempo(tempo)));
            bpm = Some(section.bpm);
        }
        absolute.extend(section.events.iter().map(|&event| {
            let tick = (start + event.beat).tick(ticks_per_beat);
            let order = if event.kind == EventKind::NoteOff {
                1
            } else {
                2
            };
            (tick, order, MidiEvent::Note(event))
        }));
        start += section.length_beats;
    }
    absolute.sort_by_key(|&(tick, order, _)| (tick, order));
    let mut track = b"\0\xff\x03\x0bkoii studio".to_vec();
    let mut last_tick = 0;
    let mut running_status = None;
    for (tick, _, event) in absolute {
        delta(&mut track, tick - last_tick);
        last_tick = tick;
        match event {
            MidiEvent::Tempo(tempo) => {
                track.extend_from_slice(&[0xff, 0x51, 3]);
                track.extend_from_slice(&tempo.to_be_bytes()[1..]);
                running_status = None;
            }
            MidiEvent::Note(event) => {
                let channel = event.channel.unwrap_or(default_channel) - 1;
                let kind = if event.kind == EventKind::NoteOff {
                    0x80
                } else {
                    0x90
                };
                let status = kind | channel;
                if Some(status) != running_status {
                    track.push(status);
                    running_status = Some(status);
                }
                track.extend_from_slice(&[event.note, event.velocity]);
            }
        }
    }
    delta(&mut track, start.tick(ticks_per_beat) - last_tick);
    track.extend_from_slice(&[0xff, 0x2f, 0]);

    let length =
        u32::try_from(track.len()).map_err(|_| NotationError::global("MIDI track is too large"))?;
    let mut bytes = b"MThd\0\0\0\x06\0\x01\0\x01".to_vec();
    bytes.extend_from_slice(&ticks_per_beat.to_be_bytes());
    bytes.extend_from_slice(b"MTrk");
    bytes.extend_from_slice(&length.to_be_bytes());
    bytes.extend(track);
    Ok(bytes)
}
