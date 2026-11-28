//! Render and inspect deterministic sound designs at the EP-133 sample rate.

mod analysis;
mod dsp;
mod edits;
mod effects;
mod engines;
mod numpy_normal_tables;
mod random;
mod resample;

use crate::{design, LibraryError};
use random::Random;
use serde_json::{json, Value};
use std::{borrow::Cow, sync::Arc};

const RATE: f64 = 46_875.0;
const PCM_PEAK: f32 = 32767.0;

/// An immutable, planar recording at the sampler's rate.
pub type SourceAudio = Arc<[Vec<f32>]>;

/// Resample decoded source audio to the sampler's rate.
pub fn resample_source(
    audio: Vec<Vec<f32>>,
    sample_rate: u32,
) -> Result<Vec<Vec<f32>>, LibraryError> {
    resample::to_device(audio, sample_rate)
}

/// Compute the descriptors used to compare a preview with the factory library.
pub fn fingerprints(audio: &[Vec<f32>]) -> [f64; 13] {
    analysis::fingerprints(audio)
}

/// Downmix decoded input to one channel without changing its sample rate.
pub fn downmix(audio: &[Vec<f32>]) -> Vec<f32> {
    analysis::mono(audio)
}

/// Apply an edit chain without modifying the original source.
pub fn edited_source<'a>(
    source: &'a SourceAudio,
    steps: &[Value],
) -> Result<Cow<'a, [Vec<f32>]>, LibraryError> {
    edits::apply(source, steps)
}

/// Prepare the fade and audio estimates for recordings made against playback.
pub fn bounce_plan(bars: f64, bpm: f64) -> Result<Value, LibraryError> {
    if !bars.is_finite() || !bpm.is_finite() || bars <= 0.0 || bpm <= 0.0 {
        return Err(design::invalid("bounce bars and BPM must be positive"));
    }
    let seconds = bars * 4.0 * 60.0 / bpm;
    let record_seconds = seconds + 1.0;
    if record_seconds > edits::MAX_SECONDS {
        return Err(design::invalid(format!(
            "{bars} bars at {bpm} BPM is {seconds:.0}s; bounce at most a minute"
        )));
    }
    Ok(json!({
        "seconds": round(seconds, 10_000.0), "record_seconds": round(record_seconds, 1000.0),
        "bars": bars, "bpm": bpm, "fits_device": seconds <= 20.0,
    }))
}

/// Fold the tempo and bar count into the range accepted by the device.
pub fn device_bounce_tempo(mut bpm: f64, mut bars: f64) -> Result<(f64, f64), LibraryError> {
    if !bpm.is_finite() || bpm <= 0.0 {
        return Err(design::invalid("bounce BPM must be positive"));
    }
    while bpm < 60.0 {
        bpm *= 2.0;
        bars *= 2.0;
    }
    while bpm > 180.0 {
        bpm /= 2.0;
        bars /= 2.0;
    }
    if !(0.25..=4.0).contains(&bars) {
        return Err(design::invalid(format!(
            "the device tempo-syncs loops of 0.25–4 bars; this is {bars} bars at {bpm} BPM, so trim it or upload it without tempo sync"
        )));
    }
    Ok((round(bpm, 1000.0), round(bars, 10_000.0)))
}

/// Align a bounce to the first hit near the measured playback start.
pub fn trim_bounce(
    audio: &[Vec<f32>],
    bars: f64,
    bpm: f64,
    latency: f64,
) -> Result<Vec<Vec<f32>>, LibraryError> {
    let plan = bounce_plan(bars, bpm)?;
    let seconds = number(&plan, "seconds");
    let estimate = latency.max(0.0);
    let len = audio[0].len();
    let low = ((estimate - 0.02) * RATE) as usize;
    let high = (((estimate + 0.15) * RATE) as usize).min(len);
    let start = if high.saturating_sub(low) < 512 {
        estimate
    } else {
        let region: Vec<_> = audio.iter().map(|ch| ch[low..high].to_vec()).collect();
        let peak = region.iter().flatten().map(|x| x.abs()).fold(0.0, f32::max);
        if peak < 0.01 {
            estimate
        } else {
            dsp::time(low + analysis::onsets(&region, 0.5)[0])
        }
    };
    if start + seconds > dsp::time(len) {
        return Err(design::invalid(format!(
            "the recording is too short for {bars} bars at {bpm} BPM; record a little longer"
        )));
    }
    let mut result = edits::trim(audio, start, Some(start + seconds))?;
    edits::fade(&mut result, 0.001, 0.003);
    Ok(result)
}

/// Split an edited source at explicit points, equal intervals, or detected onsets.
pub fn chop_source(
    audio: &[Vec<f32>],
    starts: Option<&[f64]>,
    slices: Option<i64>,
    sensitivity: f64,
) -> Result<Vec<Vec<Vec<f32>>>, LibraryError> {
    edits::chop(audio, starts, slices, sensitivity)
}

/// Encode planar samples to interleaved signed 16-bit PCM.
pub fn encode_pcm(audio: &[Vec<f32>]) -> Vec<u8> {
    let frames = audio.first().map_or(0, Vec::len);
    let mut pcm = Vec::with_capacity(frames * audio.len() * 2);
    for frame in 0..frames {
        for channel in audio {
            pcm.extend_from_slice(&pcm_sample(channel[frame]).to_le_bytes());
        }
    }
    pcm
}

/// The audio and waveform analysis returned by a source preview.
pub struct SourcePreview {
    pub pcm: Vec<u8>,
    pub channels: u16,
    pub analysis: Value,
    pub onsets: Vec<f64>,
    pub fits_device: bool,
}

/// Apply non-destructive edits and analyse a previously decoded source.
pub fn preview_source(
    source: &SourceAudio,
    steps: &[Value],
) -> Result<SourcePreview, LibraryError> {
    let audio = edits::apply(source, steps)?;
    let frames = audio[0].len();
    Ok(SourcePreview {
        pcm: encode_pcm(&audio),
        channels: audio.len() as u16,
        analysis: analysis::report(&audio),
        onsets: analysis::onsets(&audio, 0.5)
            .into_iter()
            .map(|frame| round(dsp::time(frame), 10_000.0))
            .collect(),
        fits_device: dsp::time(frames) <= 20.0,
    })
}

/// The prepared PCM and the sound designer's HTTP response metadata.
pub struct Preview {
    pub design: Value,
    pub pcm: Vec<u8>,
    pub channels: u16,
    pub analysis: Value,
    pub device: Value,
}

/// The PCM and metadata sent to the EP-133 by an upload operation.
pub struct PreparedUpload {
    pub design: Value,
    pub pcm: Vec<u8>,
    pub channels: u16,
    pub settings: Value,
    pub notes: Vec<String>,
}

/// Render a design to a device upload payload without calculating a preview report.
pub fn prepare_design(
    input: &Value,
    load: impl Fn(&str) -> Result<SourceAudio, LibraryError>,
) -> Result<PreparedUpload, LibraryError> {
    let (design, mut audio) = render_audio(input, load)?;
    Ok(prepare_upload(design, &mut audio))
}

/// Prepare raw recording channels for upload, preserving the stereo recording.
pub fn prepare_source_audio(
    source: &SourceAudio,
    input: &Value,
) -> Result<PreparedUpload, LibraryError> {
    let design = design::validate(input)?;
    let seconds = dsp::time(source[0].len());
    if seconds > 20.0 {
        return Err(design::invalid(format!(
            "the sound is {seconds:.1}s; shorten it to 20s or less"
        )));
    }
    let mut audio = source.to_vec();
    edits::normalise(&mut audio, number(&design, "normalise"));
    Ok(prepare_upload(design, &mut audio))
}

fn prepare_upload(design: Value, audio: &mut [Vec<f32>]) -> PreparedUpload {
    let (settings, notes) = prepare(audio, &design["instrument"]);
    PreparedUpload {
        design,
        pcm: encode_pcm(audio),
        channels: audio.len() as u16,
        settings,
        notes,
    }
}

/// Render synthesized and sample layers with the same random sequence as Python.
pub fn preview(
    input: &Value,
    load: impl Fn(&str) -> Result<SourceAudio, LibraryError>,
) -> Result<Preview, LibraryError> {
    let (design, mut audio) = render_audio(input, load)?;
    let frames = audio[0].len();
    let prepared = prepare_upload(design, &mut audio);
    for (index, frame) in prepared
        .pcm
        .chunks_exact(usize::from(prepared.channels) * 2)
        .enumerate()
    {
        for (channel, bytes) in audio.iter_mut().zip(frame.chunks_exact(2)) {
            channel[index] = f32::from(i16::from_le_bytes([bytes[0], bytes[1]])) / PCM_PEAK;
        }
    }

    let sound = json!({
        "settings": prepared.settings, "notes": prepared.notes, "seconds": round(dsp::time(frames), 1000.0),
        "bytes": prepared.pcm.len(), "upload_seconds": round(prepared.pcm.len() as f64 / 5000.0, 10.0),
    });
    Ok(Preview {
        design: prepared.design,
        pcm: prepared.pcm,
        channels: prepared.channels,
        analysis: analysis::report(&audio),
        device: sound,
    })
}

fn render_audio(
    input: &Value,
    load: impl Fn(&str) -> Result<SourceAudio, LibraryError>,
) -> Result<(Value, Vec<Vec<f32>>), LibraryError> {
    let design = design::validate(input)?;
    let frames = (number(&design, "length") * RATE).round_ties_even() as usize;
    let channels = if design["stereo"] == true { 2 } else { 1 };
    let mut mix = vec![vec![0.0; frames]; channels];
    let mut rng = Random::for_design(&design);
    for layer in items(&design["layers"]) {
        dsp::mix_layer(layer, &mut mix, &mut rng, &load)?;
    }
    for effect in items(&design["effects"]) {
        effects::apply(&mut mix, effect, &mut rng);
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
    let audio: Vec<Vec<f32>> = mix
        .into_iter()
        .map(|channel| {
            channel
                .into_iter()
                .map(|sample| (sample * scale) as f32)
                .collect()
        })
        .collect();
    Ok((design, audio))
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

fn pcm_sample(sample: f32) -> i16 {
    (sample.clamp(-1.0, 1.0) * PCM_PEAK).round_ties_even() as i16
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
    let scaled = value * scale;
    let integer = if scaled.fract().abs() == 0.5 {
        // The multiply can round onto a midpoint even when the original float
        // is just to one side of the decimal boundary (for example 0.005).
        let error = value.mul_add(scale, -scaled);
        if error > 0.0 {
            scaled.ceil()
        } else if error < 0.0 {
            scaled.floor()
        } else {
            scaled.round_ties_even()
        }
    } else {
        scaled.round_ties_even()
    };
    integer / scale
}
