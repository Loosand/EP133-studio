//! Render and inspect deterministic sound designs at the EP-133 sample rate.

mod analysis;
mod dsp;
mod effects;

use crate::{design, LibraryError};
use serde_json::{json, Value};

const RATE: f64 = 46_875.0;
const PCM_PEAK: f32 = 32767.0;

/// The prepared PCM and the sound designer's HTTP response metadata.
pub struct Preview {
    pub design: Value,
    pub pcm: Vec<u8>,
    pub channels: u16,
    pub analysis: Value,
    pub device: Value,
}

/// Render the Analog and FM designs supported by the candidate backend.
pub fn preview(input: &Value) -> Result<Preview, LibraryError> {
    let design = design::validate(input)?;
    check_support(&design)?;
    let frames = (number(&design, "length") * RATE).round_ties_even() as usize;
    let channels = if design["stereo"] == true { 2 } else { 1 };
    let mut mix = vec![vec![0.0; frames]; channels];
    for layer in items(&design["layers"]) {
        dsp::mix_layer(layer, &mut mix);
    }
    for effect in items(&design["effects"]) {
        effects::apply(&mut mix, effect);
    }

    let dc = dsp::Biquad::new("highpass", 12.0, 0.707, 0.0);
    let fade = frames.min((0.004 * RATE) as usize);
    for channel in &mut mix {
        dc.filter(channel);
        for (i, sample) in channel[frames - fade..].iter_mut().enumerate() {
            *sample *= 1.0 - i as f64 / (fade - 1) as f64;
        }
    }
    let peak = mix
        .iter()
        .flatten()
        .map(|sample| sample.abs())
        .fold(0.0, f64::max);
    let scale = if peak > 1e-6 {
        10_f64.powf(number(&design, "normalise") / 20.0) / peak
    } else {
        1.0
    };
    let mut audio: Vec<Vec<f32>> = mix
        .into_iter()
        .map(|channel| {
            channel
                .into_iter()
                .map(|sample| (sample * scale) as f32)
                .collect()
        })
        .collect();
    let (settings, notes) = prepare(&mut audio, &design["instrument"]);

    // Analyse the same quantised samples that the WAV sent to the browser carries.
    let mut pcm = Vec::with_capacity(2 * channels * frames);
    for frame in 0..frames {
        for channel in &mut audio {
            let sample = (channel[frame].clamp(-1.0, 1.0) * PCM_PEAK).round_ties_even() as i16;
            pcm.extend_from_slice(&sample.to_le_bytes());
            channel[frame] = f32::from(sample) / PCM_PEAK;
        }
    }
    let sound = json!({
        "settings": settings, "notes": notes, "seconds": round(dsp::time(frames), 1000.0),
        "bytes": pcm.len(), "upload_seconds": round(pcm.len() as f64 / 5000.0, 10.0),
    });
    Ok(Preview {
        design,
        pcm,
        channels: channels as u16,
        analysis: analysis::report(&audio),
        device: sound,
    })
}

fn check_support(design: &Value) -> Result<(), LibraryError> {
    for (index, layer) in items(&design["layers"]).iter().enumerate() {
        let engine = text(layer, "engine");
        if !matches!(engine, "analog" | "fm") {
            return Err(design::invalid(format!(
                "layers[{index}].engine '{engine}' is not available in Rust preview yet"
            )));
        }
        if engine == "analog" && number(&layer["params"], "voices").round_ties_even() > 1.0 {
            return Err(design::invalid(format!("layers[{index}].params.voices requires unison, which is not available in Rust preview yet")));
        }
        for (i, lfo) in items(&layer["lfos"]).iter().enumerate() {
            if lfo["shape"] == "random" {
                return Err(design::invalid(format!(
                    "layers[{index}].lfos[{i}].shape 'random' is not available in Rust preview yet"
                )));
            }
        }
    }
    for (index, effect) in items(&design["effects"]).iter().enumerate() {
        if effect["type"] == "reverb"
            || (effect["type"] == "lofi" && number(effect, "noise") != 0.0)
        {
            return Err(design::invalid(format!(
                "effects[{index}] uses randomness, which is not available in Rust preview yet"
            )));
        }
    }
    Ok(())
}

fn prepare(audio: &mut [Vec<f32>], instrument: &Value) -> (Value, Vec<String>) {
    let auto_root = instrument["root"] == "auto";
    let auto_loop = instrument["loop"] == "auto";
    let mut notes = Vec::new();
    let mono = (auto_root || auto_loop).then(|| analysis::mono(audio));
    let pitch = mono
        .as_deref()
        .and_then(analysis::pitch)
        .filter(|pitch| pitch.confidence >= 0.8);
    let (root, tune) = if auto_root {
        if let Some(pitch) = &pitch {
            let name = pitch.name();
            let fine = round(-pitch.cents / 100.0, 100.0) + 0.0;
            let detail = if fine == 0.0 {
                String::new()
            } else {
                format!(", fine tune {fine:+.2}")
            };
            let cents = pitch.cents.round_ties_even() as i32;
            notes.push(format!(
                "detected {name} ({:.1} Hz, {cents:+} cents); root set to {name}{detail}",
                pitch.frequency,
            ));
            (pitch.note, fine)
        } else {
            notes.push("no clear pitch, so the root note stays at C4".to_owned());
            (60, 0.0)
        }
    } else if let Some(root) = instrument["root"].as_u64() {
        notes.push(format!("root note set to MIDI {root}"));
        (root as u8, 0.0)
    } else {
        (60, 0.0)
    };

    let mut playmode = text(instrument, "playmode");
    let (mut loop_start, mut loop_end) = (-1_i64, -1_i64);
    if auto_loop {
        let frequency = pitch.map(|pitch| pitch.frequency);
        if let Some(repeats) = mono
            .as_deref()
            .and_then(|samples| analysis::find_loop(samples, frequency))
            .filter(|repeats| repeats.score >= 0.9)
        {
            analysis::crossfade(audio, &repeats);
            loop_start = repeats.start as i64;
            loop_end = repeats.end as i64;
            notes.push(format!(
                "loop {:.3}–{:.3}s (match {:.2}), crossfaded",
                dsp::time(repeats.start),
                dsp::time(repeats.end),
                repeats.score
            ));
            if playmode == "oneshot" {
                playmode = "key";
                notes.push("play mode changed to key: the device only sustains loops in key or legato mode".to_owned());
            }
        } else {
            notes.push("no seamless loop found (the sound may be too short or still changing), so it plays once".to_owned());
        }
    }

    let tempo = text(instrument, "tempo");
    let mut metadata = json!({
        "sound.rootnote": root, "sound.pitch": tune, "sound.playmode": playmode,
        "envelope.release": number(instrument, "release") as i64,
        "envelope.attack": number(instrument, "attack") as i64,
        "sound.amplitude": number(instrument, "amplitude") as i64,
        "sound.loopstart": loop_start, "sound.loopend": loop_end, "time.mode": tempo,
    });
    if tempo == "bpm" {
        let bpm = number(instrument, "bpm");
        let bars = number(instrument, "bars");
        metadata["sound.bpm"] = json!(bpm);
        metadata["sound.bars"] = json!(bars);
        notes.push(format!("tempo sync on: {bars} bar(s) at {bpm} BPM"));
    }
    (metadata, notes)
}

fn number(value: &Value, key: &str) -> f64 {
    value[key].as_f64().unwrap_or_default()
}

fn text<'a>(value: &'a Value, key: &str) -> &'a str {
    value[key].as_str().unwrap_or_default()
}

fn items(value: &Value) -> &[Value] {
    value.as_array().map(Vec::as_slice).unwrap_or_default()
}

fn round(value: f64, scale: f64) -> f64 {
    (value * scale).round_ties_even() / scale
}
