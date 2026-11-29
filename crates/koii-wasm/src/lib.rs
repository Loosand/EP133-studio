//! Browser bindings for local, deterministic Studio and device operations.

mod device;
mod studio;

use koii_device::{DEVICE_RATE, pcm_to_wav, wav_for_device};
use koii_notation::{Pattern, Section, build_score, layer, midi_file, parse_pattern, timeline};
use koii_studio::{LibraryError, design, synth};
use serde_json::{Value, json};
use std::fmt::Display;
use std::sync::Arc;
use wasm_bindgen::prelude::*;

fn js_error(error: impl Display) -> JsValue {
    JsError::new(&error.to_string()).into()
}

#[wasm_bindgen]
pub fn inspect_ep_archive(bytes: &[u8]) -> Result<String, JsValue> {
    let summary = koii_device::official_archive::inspect(bytes).map_err(js_error)?;
    serde_json::to_string(&summary).map_err(js_error)
}

fn section(pattern: Pattern) -> Result<[Arc<Section>; 1], JsValue> {
    Ok([Arc::new(
        layer(vec![("pattern".to_owned(), Arc::new(pattern))], None).map_err(js_error)?,
    )])
}

#[wasm_bindgen]
pub fn check_pattern(text: &str) -> Result<String, JsValue> {
    let pattern = parse_pattern(text, None).map_err(js_error)?;
    Ok(json!({"pattern": pattern.to_json(), "score": build_score(&pattern).to_json()}).to_string())
}

#[wasm_bindgen]
pub fn pattern_timeline(text: &str, channel: u8) -> Result<String, JsValue> {
    let sections = section(parse_pattern(text, None).map_err(js_error)?)?;
    let (events, seconds) = timeline(&sections, channel).map_err(js_error)?;
    Ok(json!({"events": events, "seconds": seconds}).to_string())
}

#[wasm_bindgen]
pub fn export_midi(text: &str, channel: u8) -> Result<Vec<u8>, JsValue> {
    let sections = section(parse_pattern(text, None).map_err(js_error)?)?;
    midi_file(&sections, channel, 480).map_err(js_error)
}

#[wasm_bindgen]
pub fn export_musicxml(text: &str) -> Result<String, JsValue> {
    let pattern = parse_pattern(text, None).map_err(js_error)?;
    Ok(build_score(&pattern).musicxml("koii studio pattern"))
}

#[wasm_bindgen]
pub fn design_preset(name: &str) -> Result<String, JsValue> {
    Ok(design::preset(name).map_err(js_error)?.to_string())
}

#[wasm_bindgen]
pub struct RenderedSound {
    wav: Vec<u8>,
    report: String,
}

#[wasm_bindgen]
impl RenderedSound {
    pub fn report(&self) -> String {
        self.report.clone()
    }

    pub fn take_wav(self) -> Vec<u8> {
        self.wav
    }
}

#[wasm_bindgen]
pub fn render_sound(design_json: &str) -> Result<RenderedSound, JsValue> {
    let design: Value = serde_json::from_str(design_json).map_err(js_error)?;
    let preview = synth::preview(&design, |id| {
        Err(LibraryError::Input(format!(
            "no source audio supplied for '{id}'"
        )))
    })
    .map_err(js_error)?;
    Ok(RenderedSound {
        wav: pcm_to_wav(&preview.pcm, DEVICE_RATE, preview.channels).map_err(js_error)?,
        report: json!({"design": preview.design, "analysis": preview.analysis, "device": preview.device})
            .to_string(),
    })
}

#[wasm_bindgen]
pub fn wav_for_ep133(bytes: &[u8], keep_stereo: bool) -> Result<Vec<u8>, JsValue> {
    let pcm = wav_for_device(bytes, keep_stereo).map_err(js_error)?;
    pcm_to_wav(&pcm.bytes, pcm.sample_rate, pcm.channels).map_err(js_error)
}

#[wasm_bindgen]
pub fn checksum(bytes: &[u8]) -> u32 {
    crc32fast::hash(bytes)
}

#[wasm_bindgen]
pub fn backup_wav_crc(bytes: &[u8], expected_bytes: u32) -> Result<u32, JsValue> {
    koii_device::wav_pcm_crc(bytes, expected_bytes).map_err(js_error)
}

/// Keep the device's PCM bytes and sample format unchanged in a backup WAV.
#[wasm_bindgen]
pub fn backup_pcm_to_wav(
    bytes: &[u8],
    sample_rate: u32,
    channels: u16,
) -> Result<Vec<u8>, JsValue> {
    if channels == 0 || !bytes.len().is_multiple_of(usize::from(channels) * 2) {
        return Err(js_error("backup PCM must contain complete 16-bit frames"));
    }
    pcm_to_wav(bytes, sample_rate, channels).map_err(js_error)
}
