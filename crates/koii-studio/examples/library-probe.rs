//! JSON-lines adapter for the Python/Rust library hand-off tests.

use koii_studio::{Library, LibraryError};
use serde::Deserialize;
use serde_json::{json, Value};
use std::io::{self, BufRead, Write};
use std::path::PathBuf;

#[derive(Deserialize)]
#[serde(tag = "op", rename_all = "snake_case")]
enum Request {
    Snapshot,
    Pattern {
        name: String,
    },
    SavePattern {
        name: String,
        text: String,
    },
    SaveSong {
        name: String,
        arrangement: String,
        bpm: Option<Value>,
    },
    SetAlias {
        name: String,
        target: String,
    },
    RemoveAlias {
        name: String,
    },
    Delete {
        name: String,
    },
    Expand {
        arrangement: String,
        bpm: Option<u16>,
    },
}

fn answer(library: &mut Library, request: Request) -> Result<Value, LibraryError> {
    Ok(match request {
        Request::Snapshot => json!({
            "path": library.path(),
            "patterns": library.patterns(),
            "songs": library.songs(),
            "aliases": library.aliases(),
            "names": library.names(),
        }),
        Request::Pattern { name } => {
            json!(library.get_pattern(&name)?.map(|pattern| pattern.to_json()))
        }
        Request::SavePattern { name, text } => library.save_pattern(&name, &text)?.to_json(),
        Request::SaveSong {
            name,
            arrangement,
            bpm,
        } => {
            library.save_song(&name, &arrangement, bpm)?;
            Value::Null
        }
        Request::SetAlias { name, target } => json!(library.set_alias(&name, &target)?),
        Request::RemoveAlias { name } => json!(library.remove_alias(&name)?),
        Request::Delete { name } => json!(library.delete(&name)?),
        Request::Expand { arrangement, bpm } => {
            let sections: Vec<_> = library
                .expand(&arrangement, bpm)?
                .iter()
                .map(|section| {
                    json!([
                        section.label,
                        section.bpm(),
                        section.length_beats().to_string()
                    ])
                })
                .collect();
            json!(sections)
        }
    })
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut library = match std::env::args_os().nth(1) {
        Some(path) => Library::open(PathBuf::from(path))?,
        None => Library::open_default()?,
    };
    let input = io::stdin().lock();
    let mut output = io::BufWriter::new(io::stdout().lock());
    for line in input.lines() {
        let request = serde_json::from_str(&line?)?;
        let response = match answer(&mut library, request) {
            Ok(value) => json!({"result": value}),
            Err(LibraryError::Notation(error)) => {
                json!({"error": error.to_string(), "issues": error.0})
            }
            Err(error) => json!({"error": error.to_string()}),
        };
        serde_json::to_writer(&mut output, &response)?;
        output.write_all(b"\n")?;
        output.flush()?;
    }
    Ok(())
}
