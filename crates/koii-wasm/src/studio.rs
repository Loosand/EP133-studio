//! Browser WASM bindings for notation, library persistence, arrangement, and sound design.

use crate::js_error;
use koii_device::{DEVICE_RATE, pcm_to_wav};
use koii_notation::{
    Section, build_score, layer, midi_file, note_name, note_pad, parse_target, render_pattern,
    timeline,
};
use koii_studio::{
    Entry, LibraryData, LibraryError, design, kit, synth, tempo_override, variation,
};
use serde_json::{Value, json};
use std::collections::HashMap;
use std::sync::Arc;
use wasm_bindgen::prelude::*;

const PROJECT_1_SOUNDS: [&str; 36] = [
    "MICRO KICK",
    "NT ALT KICK",
    "NT CLAP",
    "NT SNARE",
    "NT SNARE ALT",
    "NT RIMSHOT",
    "NT TAMBO",
    "NT HH CLOSED",
    "NT HH OPEN",
    "NT PERC",
    "NT RIDE",
    "NT RIDE C",
    "NT BASS",
    "MP3K SUB",
    "CAT ENVELOPE",
    "PRODIGY SUB",
    "OB SUB",
    "SYNTH 4TH HIT",
    "P.SIX SIMPLE",
    "TUBRO BASS",
    "BASIC",
    "UPRIGHT SUB",
    "E BASS PICK",
    "S95X ROUND",
    "BLUE",
    "ULTRA",
    "SKYLINE STRING",
    "EPIANO 360",
    "EPIANO 360 BASS",
    "SYNTH MICRO FUNK",
    "CELLO 360",
    "NT PERC",
    "SKY LEAD",
    "PLING CHORD",
    "LOOK ORGAN",
    "NT CHORDY",
];

fn lib_error(error: LibraryError) -> JsValue {
    match error {
        LibraryError::Notation(err) => {
            js_error(json!({"error": err.to_string(), "issues": err.0}).to_string())
        }
        other => js_error(other),
    }
}

fn looks_like_pattern(text: &str) -> bool {
    text.contains(':') || text.trim().starts_with('@')
}

fn total_seconds(sections: &[Arc<Section>]) -> f64 {
    sections.iter().map(|section| section.seconds()).sum()
}

fn playback_info(sections: &[Arc<Section>]) -> Value {
    let mut unique = Vec::new();
    let mut index = HashMap::new();
    let mut order = Vec::new();
    for section in sections {
        let position = *index.entry(Arc::as_ptr(section)).or_insert_with(|| {
            let position = unique.len();
            let patterns: Vec<_> = section
                .patterns
                .iter()
                .map(|(name, pattern)| {
                    let mut data = pattern.to_json();
                    data["name"] = json!(name);
                    data
                })
                .collect();
            unique.push(json!({
                "label": section.label,
                "bpm": section.bpm(),
                "beats": section.length_beats().as_f64(),
                "seconds": section.seconds(),
                "patterns": patterns,
            }));
            position
        });
        order.push(position);
    }
    json!({"sections": unique, "order": order, "seconds": total_seconds(sections)})
}

fn describe_sections(sections: &[Arc<Section>]) -> String {
    let mut lines = Vec::new();
    for run in sections.chunk_by(Arc::ptr_eq) {
        let section = &run[0];
        let repeat = if run.len() > 1 {
            format!(" ×{}", run.len())
        } else {
            String::new()
        };
        lines.push(format!(
            "  {}{repeat}  ({} beats @ {} BPM)",
            section.label,
            section.length_beats(),
            section.bpm()
        ));
    }
    lines.push(format!("total {:.1}s", total_seconds(sections)));
    lines.join("\n")
}

fn encode_base64(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = u32::from(chunk[0]);
        let b1 = chunk.get(1).copied().map_or(0, u32::from);
        let b2 = chunk.get(2).copied().map_or(0, u32::from);
        let triple = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((triple >> 18) & 0x3f) as usize] as char);
        out.push(TABLE[((triple >> 12) & 0x3f) as usize] as char);
        out.push(if chunk.len() > 1 {
            TABLE[((triple >> 6) & 0x3f) as usize] as char
        } else {
            '='
        });
        out.push(if chunk.len() > 2 {
            TABLE[(triple & 0x3f) as usize] as char
        } else {
            '='
        });
    }
    out
}

fn parse_optional_json(raw: Option<String>) -> Result<Option<Value>, JsValue> {
    match raw {
        None => Ok(None),
        Some(text) if text.trim().is_empty() || text.trim() == "null" => Ok(None),
        Some(text) => serde_json::from_str(&text).map(Some).map_err(js_error),
    }
}

#[wasm_bindgen]
pub struct WasmStudio {
    library: LibraryData,
}

#[wasm_bindgen]
impl WasmStudio {
    #[wasm_bindgen(constructor)]
    pub fn new(snapshot_json: Option<String>) -> Result<Self, JsValue> {
        let library = match snapshot_json {
            Some(text) if !text.trim().is_empty() => {
                LibraryData::from_json(text.as_bytes()).map_err(lib_error)?
            }
            _ => LibraryData::default(),
        };
        Ok(Self { library })
    }

    pub fn snapshot_json(&self) -> Result<String, JsValue> {
        let bytes = self.library.to_json().map_err(lib_error)?;
        String::from_utf8(bytes).map_err(js_error)
    }

    pub fn library_json(&self) -> String {
        let mut patterns = Vec::new();
        let mut songs = Vec::new();
        for name in self.library.names() {
            if let Some(saved) = self.library.patterns().get(name) {
                let mut item = json!({"name": name, "text": saved.text});
                match self.library.get_pattern(name) {
                    Ok(Some(pattern)) => {
                        item["bpm"] = json!(pattern.bpm());
                        item["length"] = json!(pattern.step_count());
                        item["beats"] = json!(pattern.length_beats().as_f64());
                        item["tracks"] = json!(pattern.track_names().collect::<Vec<_>>());
                    }
                    Ok(None) => (),
                    Err(error) => item["error"] = json!(error.to_string()),
                }
                patterns.push(item);
            }
            if let Some(song) = self.library.songs().get(name) {
                songs.push(json!({"name": name, "arrangement": song.arrangement, "bpm": song.bpm}));
            }
        }
        json!({"patterns": patterns, "songs": songs}).to_string()
    }

    pub fn kit_json(&self) -> String {
        let aliases = self.library.effective_aliases();
        let pads: Vec<_> = (36..=83)
            .filter_map(|note| {
                let pad = note_pad(note)?;
                let names: Vec<_> = aliases
                    .iter()
                    .filter(|(_, target)| **target == pad)
                    .map(|(name, _)| name)
                    .collect();
                Some(json!({
                    "pad": pad,
                    "note": note,
                    "project_1_sound": PROJECT_1_SOUNDS.get((note - 36) as usize),
                    "aliases": names,
                }))
            })
            .collect();
        json!({"aliases": aliases, "custom": self.library.aliases(), "pads": pads}).to_string()
    }

    pub fn check(&self, text: &str) -> Result<String, JsValue> {
        let pattern = self
            .library
            .parse(text)
            .map_err(|err| lib_error(LibraryError::Notation(err)))?;
        let mut result = pattern.to_json();
        result["score"] = build_score(&pattern).to_json();
        Ok(result.to_string())
    }

    pub fn arrangement(&self, text: &str, bpm_json: Option<String>) -> Result<String, JsValue> {
        let bpm_value = parse_optional_json(bpm_json)?;
        let bpm = tempo_override(bpm_value.as_ref())
            .map_err(|err| lib_error(LibraryError::Notation(err)))?;
        let sections = self
            .library
            .expand(text, bpm)
            .map_err(|err| lib_error(LibraryError::Notation(err)))?;
        Ok(playback_info(&sections).to_string())
    }

    pub fn compile_play(
        &self,
        what: &str,
        repeat: u16,
        bpm_json: Option<String>,
        channel: u8,
    ) -> Result<String, JsValue> {
        if !(1..=999).contains(&repeat) {
            return Err(js_error("repeat must be 1-999"));
        }
        let bpm_value = parse_optional_json(bpm_json)?;
        let (sections, label, summary) = self.sections(what, bpm_value.as_ref())?;
        let played: Vec<_> = (0..repeat).flat_map(|_| sections.iter().cloned()).collect();
        let (events, duration) = timeline(&played, channel)
            .map_err(|err| lib_error(LibraryError::Notation(err)))?;
        let message = [summary, describe_sections(&played)]
            .into_iter()
            .filter(|line| !line.is_empty())
            .collect::<Vec<_>>()
            .join("\n");
        Ok(json!({
            "label": label,
            "info": playback_info(&played),
            "events": events,
            "duration": duration,
            "message": message,
        })
        .to_string())
    }

    pub fn audition(
        &self,
        sound: &str,
        velocity: u8,
        note_name_arg: Option<String>,
        default_channel: u8,
    ) -> Result<String, JsValue> {
        if !(1..=127).contains(&velocity) {
            return Err(js_error("velocity must be 1-127"));
        }
        let aliases = self.library.effective_aliases();
        let resolved = aliases
            .get(&sound.to_lowercase())
            .map_or(sound, String::as_str);
        let pitched = parse_target(resolved).is_some_and(|target| target.channel().is_some());
        let pitch = note_name_arg.as_deref().filter(|name| !name.is_empty());
        let steps = if pitch.is_some() || pitched {
            format!("{sound}: x\n{sound} notes: {}\n", pitch.unwrap_or("C1"))
        } else {
            format!("{sound}: x\n")
        };
        let pattern = self
            .library
            .parse(&steps)
            .map_err(|err| lib_error(LibraryError::Notation(err)))?;
        let track = &pattern.tracks()[0];
        let target = track.target();
        let label = target.label();
        if let Some(channel) = target.channel() {
            let chord = &track.chords()[0];
            let notes: Vec<_> = chord
                .iter()
                .map(|&note| json!({"channel": channel, "note": note, "velocity": velocity}))
                .collect();
            Ok(json!({
                "notes": notes,
                "message": format!("played {sound} → {label} at {}", note_name(chord[0])),
            })
            .to_string())
        } else {
            let note = target
                .note()
                .ok_or_else(|| js_error(format!("nothing saved as '{sound}'")))?;
            Ok(json!({
                "notes": [{"channel": default_channel, "note": note, "velocity": velocity}],
                "message": format!("played {sound} → {label} (note {note})"),
            })
            .to_string())
        }
    }

    pub fn save_pattern(
        &mut self,
        name: &str,
        text: &str,
        saved_at: &str,
    ) -> Result<String, JsValue> {
        let (pattern, updated) = self
            .library
            .save_pattern(name, text, saved_at)
            .map_err(lib_error)?;
        let operation = if updated { "updated" } else { "saved" };
        Ok(format!("{operation} pattern '{name}'\n{}", render_pattern(&pattern)))
    }

    pub fn save_song(
        &mut self,
        name: &str,
        arrangement: &str,
        bpm_json: Option<String>,
        saved_at: &str,
    ) -> Result<String, JsValue> {
        let bpm = parse_optional_json(bpm_json)?;
        let sections = self
            .library
            .save_checked_song(name, arrangement, bpm, saved_at)
            .map_err(lib_error)?;
        Ok(format!("saved song '{name}'\n{}", describe_sections(&sections)))
    }

    pub fn delete_entry(&mut self, name: &str) -> Result<String, JsValue> {
        self.library.delete(name).map_err(lib_error)
    }

    pub fn set_alias(&mut self, name: &str, target: &str) -> Result<String, JsValue> {
        let resolved = self.library.set_alias(name, target).map_err(lib_error)?;
        Ok(format!("'{}' now plays {resolved}", name.to_lowercase()))
    }

    pub fn remove_alias(&mut self, name: &str) -> Result<String, JsValue> {
        self.library.remove_alias(name).map_err(lib_error)
    }

    pub fn export_midi_for(
        &self,
        what: &str,
        bpm_json: Option<String>,
        channel: u8,
    ) -> Result<Vec<u8>, JsValue> {
        let bpm = parse_optional_json(bpm_json)?;
        let (sections, _, _) = self.sections(what, bpm.as_ref())?;
        midi_file(&sections, channel, 480).map_err(|err| lib_error(LibraryError::Notation(err)))
    }

    pub fn export_musicxml_for(&self, what: &str) -> Result<String, JsValue> {
        if looks_like_pattern(what) {
            let pattern = self
                .library
                .parse(what)
                .map_err(|err| lib_error(LibraryError::Notation(err)))?;
            return Ok(build_score(&pattern).musicxml("EP-133 Studio pattern"));
        }
        let name = what.trim();
        let pattern = self
            .library
            .get_pattern(name)
            .map_err(|err| lib_error(LibraryError::Notation(err)))?
            .ok_or_else(|| {
                js_error(format!(
                    "no pattern named '{name}'. Sheet music works for one pattern at a time"
                ))
            })?;
        let Some(Entry::Pattern(stored)) = self.library.lookup(name) else {
            return Err(js_error(format!("nothing saved as '{name}'")));
        };
        Ok(build_score(&pattern).musicxml(stored))
    }

    fn sections(
        &self,
        what: &str,
        bpm: Option<&Value>,
    ) -> Result<(Vec<Arc<Section>>, String, String), JsValue> {
        if looks_like_pattern(what) {
            let mut pattern = self
                .library
                .parse(what)
                .map_err(|err| lib_error(LibraryError::Notation(err)))?;
            if let Some(bpm) = tempo_override(bpm).map_err(|err| lib_error(LibraryError::Notation(err)))? {
                pattern
                    .set_bpm(bpm)
                    .map_err(|err| lib_error(LibraryError::Notation(err)))?;
            }
            let summary = render_pattern(&pattern);
            let section = layer(vec![("pattern".to_owned(), Arc::new(pattern))], None)
                .map_err(|err| lib_error(LibraryError::Notation(err)))?;
            Ok((vec![Arc::new(section)], "pattern".to_owned(), summary))
        } else {
            let tempo = tempo_override(bpm).map_err(|err| lib_error(LibraryError::Notation(err)))?;
            let sections = self
                .library
                .expand(what, tempo)
                .map_err(|err| lib_error(LibraryError::Notation(err)))?;
            Ok((sections, what.trim().to_owned(), String::new()))
        }
    }
}

#[wasm_bindgen]
pub fn design_schema() -> String {
    design::SCHEMA_JSON.trim().to_owned()
}

#[wasm_bindgen]
pub fn design_new() -> Result<String, JsValue> {
    Ok(design::default_design().map_err(lib_error)?.to_string())
}

#[wasm_bindgen]
pub fn design_preview(design_json: &str) -> Result<String, JsValue> {
    let input: Value = serde_json::from_str(design_json).map_err(js_error)?;
    let rendered = synth::preview(&input, |id| {
        Err(LibraryError::Input(format!(
            "source audio '{id}' is not loaded in browser design mode yet"
        )))
    })
    .map_err(lib_error)?;
    let wav = pcm_to_wav(&rendered.pcm, DEVICE_RATE, rendered.channels).map_err(js_error)?;
    Ok(json!({
        "design": rendered.design,
        "wav": encode_base64(&wav),
        "analysis": rendered.analysis,
        "device": rendered.device,
        "similar": [],
        "fingerprints": {},
    })
    .to_string())
}

#[wasm_bindgen]
pub fn design_vary(
    design_json: &str,
    amount: f64,
    locks_json: &str,
    count: i64,
    seed: Option<i64>,
    entropy_bytes: &[u8],
) -> Result<String, JsValue> {
    let input: Value = serde_json::from_str(design_json).map_err(js_error)?;
    let locks: Vec<String> = serde_json::from_str(locks_json).map_err(js_error)?;
    let result = variation::vary_with_entropy(&input, amount, &locks, count, seed, || {
        entropy_bytes
            .try_into()
            .map_err(|_| LibraryError::Input("vary entropy must be 32 bytes".to_owned()))
    })
    .map_err(lib_error)?;
    Ok(Value::Array(result).to_string())
}

#[wasm_bindgen]
pub fn design_morph(a_json: &str, b_json: &str, t: f64) -> Result<String, JsValue> {
    let a: Value = serde_json::from_str(a_json).map_err(js_error)?;
    let b: Value = serde_json::from_str(b_json).map_err(js_error)?;
    Ok(variation::morph(&a, &b, t).map_err(lib_error)?.to_string())
}

#[wasm_bindgen]
pub fn make_kit(style: &str) -> Result<String, JsValue> {
    Ok(Value::Array(kit::kit(style).map_err(lib_error)?).to_string())
}
