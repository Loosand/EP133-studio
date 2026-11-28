use super::{analysis, resample, RATE};
use crate::{design, LibraryError};
use serde_json::Value;
use std::borrow::Cow;

pub(super) const MAX_SECONDS: f64 = 60.0;
const OPERATIONS: &str = "trim, trim_silence, fade, reverse, normalise, gain, pitch, stretch, mono";

pub(super) fn apply<'a>(
    audio: &'a [Vec<f32>],
    steps: &[Value],
) -> Result<Cow<'a, [Vec<f32>]>, LibraryError> {
    let mut edited = Cow::Borrowed(audio);
    for (index, step) in steps.iter().enumerate() {
        let index = index + 1;
        let op = step["op"].as_str().unwrap_or_default();
        if !OPERATIONS.split(", ").any(|known| known == op) {
            return Err(design::invalid(format!(
                "edit {index}: op must be one of {OPERATIONS}"
            )));
        }
        apply_step(&mut edited, step, op)
            .map_err(|error| design::invalid(format!("edit {index} ({op}): {error}")))?;
    }
    if edited[0].is_empty() {
        return Err(design::invalid("the edited sound contains no audio"));
    }
    let seconds = edited[0].len() as f64 / RATE;
    if seconds > MAX_SECONDS {
        return Err(design::invalid(format!(
            "the edited sound is {seconds:.1}s; at most {MAX_SECONDS:.0}s"
        )));
    }
    Ok(edited)
}

fn apply_step(audio: &mut Cow<'_, [Vec<f32>]>, step: &Value, op: &str) -> Result<(), LibraryError> {
    let len = audio[0].len();
    match op {
        "trim" => {
            *audio = Cow::Owned(trim(
                audio,
                number(step, "start", 0.0)?,
                (!step["end"].is_null())
                    .then(|| number(step, "end", 0.0))
                    .transpose()?,
            )?);
        }
        "trim_silence" => {
            let threshold = 10_f64.powf(number(step, "threshold", -50.0)? / 20.0) as f32;
            let loud = |i| {
                audio.iter().any(|channel| {
                    channel
                        .get(i)
                        .is_some_and(|sample: &f32| sample.abs() > threshold)
                })
            };
            if let (Some(first), Some(last)) =
                ((0..len).find(|&i| loud(i)), (0..len).rfind(|&i| loud(i)))
            {
                let first = first.saturating_sub(frame(0.002));
                *audio = Cow::Owned(
                    audio
                        .iter()
                        .map(|channel| channel[first..=last].to_vec())
                        .collect(),
                );
            }
        }
        "fade" => {
            let fade_in = number(step, "in", 0.0)?;
            let fade_out = number(step, "out", 0.0)?;
            if let Some(length) = [fade_in, fade_out]
                .into_iter()
                .map(|seconds| (seconds * RATE).round_ties_even())
                .find(|&length| length < 0.0)
            {
                return Err(design::invalid(format!(
                    "Number of samples, {length:.0}, must be non-negative."
                )));
            }
            fade(audio.to_mut(), fade_in, fade_out);
        }
        "reverse" => audio
            .to_mut()
            .iter_mut()
            .for_each(|channel| channel.reverse()),
        "mono" => *audio = Cow::Owned(vec![analysis::mono(audio)]),
        "normalise" => normalise(audio.to_mut(), number(step, "peak", -1.0)?),
        "gain" => {
            let scale = 10_f64.powf(number(step, "db", 0.0)? / 20.0) as f32;
            audio
                .to_mut()
                .iter_mut()
                .flatten()
                .for_each(|sample| *sample *= scale);
        }
        "stretch" => {
            let factor = number(step, "factor", 1.0)?;
            *audio = Cow::Owned(stretch(audio, factor)?);
        }
        "pitch" => {
            let semitones = number(step, "semitones", 0.0)?;
            if !(-36.0..=36.0).contains(&semitones) {
                return Err(design::invalid(format!(
                    "pitch shift must be within ±36 semitones (got {semitones:?})"
                )));
            }
            if semitones.abs() >= 1e-3 {
                let ratio = (semitones / 12.0).exp2();
                let keep_length = step.get("keep_length").is_none_or(truthy);
                let input = if keep_length {
                    stretch(audio, ratio)?
                } else {
                    audio.to_vec()
                };
                let (up, down) = rational_pair(1.0 / ratio);
                *audio = Cow::Owned(resample::resample(input, up, down)?);
            }
        }
        _ => unreachable!("the edit name has already been checked"),
    }
    Ok(())
}

fn number(step: &Value, key: &str, default: f64) -> Result<f64, LibraryError> {
    match step.get(key) {
        None => Ok(default),
        Some(Value::Bool(value)) => Ok(f64::from(u8::from(*value))),
        Some(value) => value
            .as_f64()
            .or_else(|| value.as_str()?.trim().parse().ok())
            .filter(|value| value.is_finite())
            .ok_or_else(|| design::invalid(format!("{key} must be a number"))),
    }
}

fn frame(seconds: f64) -> usize {
    (seconds * RATE).round_ties_even() as usize
}

pub(super) fn trim(
    audio: &[Vec<f32>],
    start: f64,
    end: Option<f64>,
) -> Result<Vec<Vec<f32>>, LibraryError> {
    let len = audio[0].len();
    let start = frame(start);
    let end = end.map_or(len, |end| frame(end).min(len));
    if end.saturating_sub(start) < 32 {
        return Err(design::invalid("trim would leave almost nothing"));
    }
    Ok(audio
        .iter()
        .map(|channel| channel[start..end].to_vec())
        .collect())
}

pub(super) fn fade(audio: &mut [Vec<f32>], fade_in: f64, fade_out: f64) {
    let len = audio[0].len();
    let fade_in = frame(fade_in).min(len);
    let fade_out = frame(fade_out).min(len);
    for channel in audio {
        for (index, sample) in channel[..fade_in].iter_mut().enumerate() {
            let phase = index as f64 / fade_in.saturating_sub(1).max(1) as f64;
            *sample = (f64::from(*sample) * (phase * phase)) as f32;
        }
        for (index, sample) in channel[len - fade_out..].iter_mut().enumerate() {
            let phase = 1.0 - index as f64 / fade_out.saturating_sub(1).max(1) as f64;
            *sample = (f64::from(*sample) * (phase * phase)) as f32;
        }
    }
}

pub(super) fn normalise(audio: &mut [Vec<f32>], peak: f64) {
    let loudest = audio
        .iter()
        .flatten()
        .map(|sample| sample.abs())
        .fold(0.0, f32::max);
    if loudest >= 1e-9 {
        let scale = (10_f64.powf(peak / 20.0) / f64::from(loudest)) as f32;
        audio
            .iter_mut()
            .flatten()
            .for_each(|sample| *sample *= scale);
    }
}

pub(super) fn chop(
    audio: &[Vec<f32>],
    starts: Option<&[f64]>,
    slices: Option<i64>,
    sensitivity: f64,
) -> Result<Vec<Vec<Vec<f32>>>, LibraryError> {
    let len = audio[0].len();
    let mut starts = if let Some(starts) = starts {
        starts
            .iter()
            .map(|second| (second * RATE).round_ties_even())
            .filter(|&point| point >= 0.0 && point < len as f64)
            .map(|point| point as usize)
            .collect()
    } else if let Some(count) = slices.filter(|&count| count != 0) {
        if !(1..=48).contains(&count) {
            return Err(design::invalid(format!(
                "slice count must be 1–48 (got {count})"
            )));
        }
        (0..count)
            .map(|i| (i as f64 * len as f64 / count as f64).round_ties_even() as usize)
            .collect()
    } else {
        analysis::onsets(audio, sensitivity)
    };
    starts.sort_unstable();
    starts.dedup();
    starts.retain(|&start| start < len);
    starts.truncate(48);
    starts.push(len);
    let mut pieces = Vec::new();
    for span in starts.windows(2) {
        if span[1] - span[0] >= 256 {
            let mut piece: Vec<_> = audio
                .iter()
                .map(|ch| ch[span[0]..span[1]].to_vec())
                .collect();
            fade(&mut piece, 0.0005, 0.004);
            pieces.push(piece);
        }
    }
    if pieces.is_empty() {
        return Err(design::invalid(
            "no slices: the cut points leave nothing long enough",
        ));
    }
    Ok(pieces)
}

fn stretch(audio: &[Vec<f32>], factor: f64) -> Result<Vec<Vec<f32>>, LibraryError> {
    if !(0.25..=4.0).contains(&factor) {
        return Err(design::invalid(format!(
            "stretch must be 0.25–4× (got {factor:?})"
        )));
    }
    if (factor - 1.0).abs() < 1e-3 {
        return Ok(audio.to_vec());
    }
    const WINDOW: usize = 2048;
    const HOP_OUT: usize = WINDOW / 4;
    const TOLERANCE: usize = 512;
    let frames = audio[0].len();
    let hop_in = HOP_OUT as f64 / factor;
    let count = ((frames.saturating_sub(WINDOW) as f64 / hop_in) as usize).max(1);
    let capacity = count * HOP_OUT + WINDOW;
    let mut output = vec![vec![0.; capacity]; audio.len()];
    let mut weight = vec![0.0; capacity];
    let window: Vec<f32> = (0..WINDOW)
        .map(|i| analysis::window(i, WINDOW) as f32)
        .collect();
    let mono = analysis::mono(audio);
    let mut previous_end = 0;
    for index in 0..count {
        let nominal = (index as f64 * hop_in) as usize;
        let low = nominal.saturating_sub(TOLERANCE);
        let high = frames.saturating_sub(WINDOW).min(nominal + TOLERANCE);
        let chosen = if index == 0 {
            0
        } else if high <= low || previous_end + HOP_OUT > frames {
            nominal.min(frames.saturating_sub(WINDOW))
        } else {
            let reference = &mono[previous_end..previous_end + HOP_OUT];
            let mut best_score = f32::NEG_INFINITY;
            let mut best_start = low;
            for start in low..=high {
                let score = mono[start..start + HOP_OUT]
                    .iter()
                    .zip(reference)
                    .map(|(&a, &b)| f64::from(a) * f64::from(b))
                    .sum::<f64>() as f32;
                if score > best_score {
                    best_score = score;
                    best_start = start;
                }
            }
            best_start
        };
        if chosen + WINDOW > frames {
            break;
        }
        let position = index * HOP_OUT;
        for (input, output) in audio.iter().zip(&mut output) {
            for ((out, &sample), &shape) in output[position..position + WINDOW]
                .iter_mut()
                .zip(&input[chosen..chosen + WINDOW])
                .zip(&window)
            {
                *out += sample * shape;
            }
        }
        for (weight, shape) in weight[position..position + WINDOW].iter_mut().zip(&window) {
            *weight += shape;
        }
        previous_end = chosen + HOP_OUT;
    }
    let target = ((frames as f64 * factor) as usize).min(capacity);
    for output in &mut output {
        output.truncate(target);
        for (out, &weight) in output.iter_mut().zip(&weight) {
            if weight >= 1e-3 {
                *out /= weight;
            }
        }
    }
    Ok(output)
}

fn rational_pair(ratio: f64) -> (usize, usize) {
    let mut nearest = (1, 1);
    let mut difference = f64::INFINITY;
    for denominator in 1..=1000 {
        let numerator = (ratio * denominator as f64).round_ties_even() as usize;
        let error = (ratio - numerator as f64 / denominator as f64).abs();
        if error < difference {
            nearest = (numerator, denominator);
            difference = error;
        }
    }
    nearest
}

fn truthy(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(value) => *value,
        Value::Number(value) => value.as_f64() != Some(0.0),
        Value::String(value) => !value.is_empty(),
        Value::Array(value) => !value.is_empty(),
        Value::Object(value) => !value.is_empty(),
    }
}
