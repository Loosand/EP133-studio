//! Pattern notation, arrangement, and file export without device or server I/O.

mod beats;
mod notation;
mod score;
mod sequence;

pub use beats::Beat;
pub use notation::{
    default_aliases, note_name, note_pad, parse_arrangement, parse_bpm, parse_pattern,
    parse_target, render_pattern, AliasMap, ArrangementEntry, Issue, NotationError, Pattern,
    Target, Track,
};
pub use score::{build_score, Score};
pub use sequence::{
    compile_pattern, expand, layer, midi_file, timeline, Event, EventKind, Section, Song,
    TimedEvent,
};
