use super::{analysis, RATE};
use crate::{design, LibraryError};
use serde_json::Value;
use std::borrow::Cow;

const MAX_SECONDS: f64 = 60.0;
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
            let start = frame(number(step, "start", 0.0)?);
            let end = if step["end"].is_null() {
                len
            } else {
                frame(number(step, "end", len as f64 / RATE)?).min(len)
            };
            if end.saturating_sub(start) < 32 {
                return Err(design::invalid("trim would leave almost nothing"));
            }
            *audio = Cow::Owned(
                audio
                    .iter()
                    .map(|channel| channel[start..end].to_vec())
                    .collect(),
            );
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
            let fade_in = frame(number(step, "in", 0.0)?).min(len);
            let fade_out = frame(number(step, "out", 0.0)?).min(len);
            for channel in audio.to_mut() {
                for (index, sample) in channel[..fade_in].iter_mut().enumerate() {
                    let phase = index as f64 / fade_in.saturating_sub(1).max(1) as f64;
                    *sample = (f64::from(*sample) * phase * phase) as f32;
                }
                for (index, sample) in channel[len - fade_out..].iter_mut().enumerate() {
                    let phase = 1.0 - index as f64 / fade_out.saturating_sub(1).max(1) as f64;
                    *sample = (f64::from(*sample) * phase * phase) as f32;
                }
            }
        }
        "reverse" => audio
            .to_mut()
            .iter_mut()
            .for_each(|channel| channel.reverse()),
        "mono" => *audio = Cow::Owned(vec![analysis::mono(audio)]),
        "normalise" | "gain" => {
            let scale = if op == "normalise" {
                let peak = audio.iter().flatten().map(|x| x.abs()).fold(0.0, f32::max);
                if peak < 1e-9 {
                    return Ok(());
                }
                10_f64.powf(number(step, "peak", -1.0)? / 20.0) / f64::from(peak)
            } else {
                10_f64.powf(number(step, "db", 0.0)? / 20.0)
            } as f32;
            audio
                .to_mut()
                .iter_mut()
                .flatten()
                .for_each(|sample| *sample *= scale);
        }
        "pitch" | "stretch" => {
            return Err(design::invalid("this edit is not available in Rust yet"))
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
