//! JSON-lines adapter for replaying the Python reference cases against the Rust library.

use koii_notation::{
    build_score, compile_pattern, expand, layer, midi_file, parse_arrangement, parse_pattern,
    render_pattern, timeline, AliasMap, NotationError, Song,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::BTreeMap;
use std::io::{self, BufRead, Write};
use std::sync::Arc;

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
enum Request {
    Pattern {
        text: String,
        aliases: Option<AliasMap>,
    },
    Arrangement {
        text: String,
    },
    Song {
        text: String,
        patterns: BTreeMap<String, String>,
        songs: BTreeMap<String, SavedSong>,
        bpm: Option<u16>,
        channel: u8,
        ticks_per_beat: u16,
    },
}

#[derive(Deserialize)]
struct SavedSong {
    arrangement: String,
    bpm: Option<u16>,
}

fn lookup<'a, T>(values: &'a BTreeMap<String, T>, name: &str) -> Option<&'a T> {
    let key = name.to_lowercase();
    values
        .iter()
        .find_map(|(stored, value)| (stored.to_lowercase() == key).then_some(value))
}

fn answer(request: Request) -> Result<Value, NotationError> {
    match request {
        Request::Pattern { text, aliases } => {
            let pattern = Arc::new(parse_pattern(&text, aliases.as_ref())?);
            let score = build_score(&pattern);
            let events: Vec<_> = compile_pattern(&pattern, 1)
                .iter()
                .map(|event| {
                    json!([
                        event.beat.to_string(),
                        event.kind,
                        event.note,
                        event.velocity,
                        event.channel
                    ])
                })
                .collect();
            let rendered = render_pattern(&pattern);
            let view = pattern.to_json();
            let sections = [Arc::new(layer(
                vec![("pattern".to_owned(), pattern)],
                None,
            )?)];
            Ok(json!({
                "pattern": view, "rendered": rendered, "events": events, "score": score.to_json(),
                "musicxml": score.musicxml("koii studio pattern"), "midi": midi_file(&sections, 1, 480)?,
            }))
        }
        Request::Arrangement { text } => Ok(json!(parse_arrangement(&text)?)),
        Request::Song {
            text,
            patterns,
            songs,
            bpm,
            channel,
            ticks_per_beat,
        } => {
            let sections = expand(
                &text,
                |name| {
                    lookup(&patterns, name)
                        .map(|text| parse_pattern(text, None).map(Arc::new))
                        .transpose()
                },
                |name| {
                    lookup(&songs, name).map(|song| Song {
                        arrangement: song.arrangement.clone(),
                        bpm: Ok(song.bpm),
                    })
                },
                bpm,
            )?;
            let descriptions: Vec<_> = sections
                .iter()
                .map(|section| {
                    json!([
                        section.label,
                        section.bpm(),
                        section.length_beats().to_string()
                    ])
                })
                .collect();
            let (events, duration) = timeline(&sections, channel)?;
            Ok(json!({
                "sections": descriptions, "timeline": events, "duration": duration,
                "midi": midi_file(&sections, channel, ticks_per_beat)?,
            }))
        }
    }
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let stdin = io::stdin().lock();
    let mut stdout = io::BufWriter::new(io::stdout().lock());
    for line in stdin.lines() {
        let request = serde_json::from_str(&line?)?;
        let response = match answer(request) {
            Ok(value) => json!({"result": value}),
            Err(error) => json!({"error": error.to_string(), "issues": error.0}),
        };
        serde_json::to_writer(&mut stdout, &response)?;
        stdout.write_all(b"\n")?;
        stdout.flush()?;
    }
    Ok(())
}
