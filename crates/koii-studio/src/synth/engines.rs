use super::dsp::{time, Biquad};
use super::random::Random;
use super::{number, text, RATE};
use serde_json::Value;
use std::f64::consts::TAU;

pub(super) fn render(layer: &Value, frequency: &[f64], rng: &mut Random) -> Vec<f64> {
    let params = &layer["params"];
    match text(layer, "engine") {
        "analog" => analog(params, frequency, rng),
        "fm" => fm(params, frequency),
        "pluck" => pluck(params, frequency, rng),
        "modal" => modal(params, frequency, rng),
        "metal" => metal(params, frequency.len(), rng),
        "additive" => additive(params, frequency),
        "noise" => noise(params, frequency.len(), rng),
        _ => unreachable!("preview validates engines before mixing"),
    }
}

fn polyblep(phase: f64, step: f64) -> f64 {
    if phase > 1.0 - step {
        let x = (phase - 1.0) / step;
        x * x + x + x + 1.0
    } else if phase < step {
        let x = phase / step;
        x + x - x * x - 1.0
    } else {
        0.0
    }
}

fn oscillator(frequency: &[f64], wave: &str, duty: f64, scale: f64, start: f64) -> Vec<f64> {
    let step_at = |frequency: f64| (frequency * scale / RATE).clamp(1e-6, 0.49);
    let first = step_at(frequency[0]);
    let mut cumulative = 0.0;
    frequency
        .iter()
        .map(|&frequency| {
            let step = step_at(frequency);
            cumulative += step;
            let phase = (start + cumulative - first).fract();
            match wave {
                "sine" => (TAU * phase).sin(),
                "triangle" => 1.0 - 4.0 * (phase - 0.5).abs(),
                "saw" => (2.0 * phase - 1.0) - polyblep(phase, step),
                _ => {
                    let width = if wave == "square" { 0.5 } else { duty };
                    let square = if phase < width { 1.0 } else { -1.0 };
                    square + polyblep(phase, step) - polyblep((phase - width).rem_euclid(1.0), step)
                }
            }
        })
        .collect()
}

fn analog(params: &Value, frequency: &[f64], rng: &mut Random) -> Vec<f64> {
    let wave = text(params, "wave");
    let width = number(params, "width");
    let voices = number(params, "voices").round_ties_even() as usize;
    let detune = number(params, "detune");
    let mut samples = if voices == 1 {
        oscillator(frequency, wave, width, 1.0, 0.0)
    } else {
        let mut mixed = vec![0.0; frequency.len()];
        for voice in 0..voices {
            let spread = (voice as f64 / (voices - 1) as f64 - 0.5) * 2.0;
            let ratio = (spread * detune / 1200.0).exp2();
            for (mix, sample) in
                mixed
                    .iter_mut()
                    .zip(oscillator(frequency, wave, width, ratio, rng.unit()))
            {
                *mix += sample;
            }
        }
        let gain = (voices as f64).sqrt();
        mixed.iter_mut().for_each(|sample| *sample /= gain);
        mixed
    };
    let sub = number(params, "sub");
    if sub != 0.0 {
        for (sample, low) in samples
            .iter_mut()
            .zip(oscillator(frequency, "sine", 0.5, 0.5, 0.0))
        {
            *sample += sub * low;
        }
    }
    samples
}

fn fm(params: &Value, frequency: &[f64]) -> Vec<f64> {
    let (index_base, decay) = (
        number(params, "index"),
        number(params, "index_decay") / 1000.0,
    );
    let ratio = number(params, "ratio");
    let mod_ratio = number(params, "mod_ratio");
    let secondary = number(params, "index2") / index_base.max(1e-3);
    let frequency2 = number(params, "mod2_ratio");
    let mut phase = 0.0;
    frequency
        .iter()
        .enumerate()
        .map(|(frame, frequency)| {
            phase += frequency / RATE;
            let index = index_base * (-time(frame) / decay).exp();
            let angle = TAU * phase;
            let modulation = (angle * mod_ratio).sin()
                + secondary * (angle * frequency2).sin() * (index / index_base.max(1e-3));
            (angle * ratio + index * modulation).sin()
        })
        .collect()
}

fn pluck(params: &Value, frequency: &[f64], rng: &mut Random) -> Vec<f64> {
    let period = ((RATE / frequency[0]) as usize).max(2);
    let excitation: Vec<_> = (0..period).map(|_| rng.uniform()).collect();
    let notch = ((period as f64 * number(params, "pick")) as usize).max(1);
    let mut line: Vec<_> = (0..period)
        .map(|index| excitation[index] - excitation[(index + period - notch) % period] * 0.5)
        .collect();
    let blend = 0.5 + 0.49 * number(params, "brightness");
    let loss = 0.990 + 0.0099 * number(params, "sustain");
    let mut previous = 0.0;
    (0..frequency.len())
        .map(|index| {
            let at = index % period;
            let value = line[at];
            line[at] = loss * (blend * value + (1.0 - blend) * previous);
            previous = value;
            value
        })
        .collect()
}

fn modal(params: &Value, frequency: &[f64], rng: &mut Random) -> Vec<f64> {
    // (frequency ratio, relative amplitude, relative decay) for each partial.
    let partials: &[(f64, f64, f64)] = match text(params, "material") {
        "marimba" => &[
            (1.0, 1.0, 1.0),
            (3.93, 0.45, 0.25),
            (9.24, 0.2, 0.08),
            (16.0, 0.1, 0.03),
        ],
        "kalimba" => &[
            (1.0, 1.0, 1.0),
            (5.4, 0.4, 0.35),
            (11.2, 0.25, 0.12),
            (17.9, 0.15, 0.05),
        ],
        "glass" => &[
            (1.0, 1.0, 1.0),
            (2.32, 0.8, 0.6),
            (4.25, 0.6, 0.4),
            (6.63, 0.45, 0.25),
            (9.38, 0.3, 0.15),
        ],
        "bell" => &[
            (0.5, 1.6, 0.5),
            (1.0, 1.0, 1.0),
            (1.19, 0.8, 0.6),
            (1.56, 0.6, 0.5),
            (2.0, 0.5, 0.4),
            (2.66, 0.35, 0.3),
            (3.01, 0.3, 0.2),
        ],
        "wood" => &[
            (1.0, 1.0, 1.0),
            (2.57, 0.3, 0.3),
            (4.88, 0.12, 0.1),
            (7.37, 0.06, 0.05),
        ],
        "metal" => &[
            (1.0, 1.0, 1.0),
            (1.41, 0.9, 0.7),
            (2.15, 0.8, 0.6),
            (2.83, 0.7, 0.5),
            (3.75, 0.6, 0.4),
            (4.6, 0.5, 0.3),
        ],
        _ => &[
            (1.0, 1.0, 1.0),
            (1.59, 0.5, 0.5),
            (2.14, 0.35, 0.35),
            (2.3, 0.3, 0.3),
            (2.65, 0.25, 0.2),
            (2.92, 0.2, 0.15),
        ],
    };
    let mut out = vec![0.0; frequency.len()];
    let decay = number(params, "decay") / 1000.0;
    let damping = number(params, "damping");
    let hardness = number(params, "hardness");
    let inharmonic = number(params, "inharmonic");
    for (index, &(ratio, amplitude, partial_decay)) in partials.iter().enumerate() {
        let index = index as f64;
        let stretched = ratio * (1.0 + inharmonic * (index / (partials.len() - 1) as f64));
        let life = (decay * partial_decay * (1.0 - damping * (index * 0.25).min(0.9))).max(1e-3);
        let level = amplitude * (0.3 + hardness * 0.7).powf(index);
        let mut phase = 0.0;
        for (frame, (sample, frequency)) in out.iter_mut().zip(frequency).enumerate() {
            phase += frequency * stretched / RATE;
            *sample += level * (TAU * phase).sin() * (-time(frame) / life).exp();
        }
    }
    for (frame, sample) in out.iter_mut().enumerate() {
        *sample += rng.uniform() * (-time(frame) / 0.002).exp() * hardness * 0.3;
    }
    out
}

fn metal(params: &Value, frames: usize, rng: &mut Random) -> Vec<f64> {
    let cymbal = text(params, "cluster") == "cymbal";
    let bases: &[f64] = if cymbal {
        &[205.3, 304.4, 369.6, 522.7, 540.0, 800.0]
    } else {
        &[540.0, 800.0]
    };
    let tune = number(params, "tune");
    let mut out = vec![0.0; frames];
    for base in bases {
        let pitch = vec![base * tune; frames];
        for (sample, voice) in
            out.iter_mut()
                .zip(oscillator(&pitch, "square", 0.5, 1.0, rng.unit()))
        {
            *sample += voice;
        }
    }
    out.iter_mut()
        .for_each(|sample| *sample /= bases.len() as f64);
    if cymbal {
        Biquad::new("highpass", 6000.0, 0.7, 0.0).filter(&mut out);
    } else {
        Biquad::new("bandpass", 1600.0 * tune, 1.2, 0.0).filter(&mut out);
        out.iter_mut().for_each(|sample| *sample *= 3.0);
    }
    out
}

fn additive(params: &Value, frequency: &[f64]) -> Vec<f64> {
    let harmonics = [
        ("h1", 1.0),
        ("h2", 2.0),
        ("h3", 3.0),
        ("h4", 4.0),
        ("h5", 5.0),
        ("h6", 6.0),
        ("h8", 8.0),
        ("h12", 12.0),
        ("h16", 16.0),
    ];
    let mut phase = 0.0;
    let angles: Vec<_> = frequency
        .iter()
        .map(|frequency| {
            phase += frequency / RATE;
            TAU * phase
        })
        .collect();
    let tilt = number(params, "decay_tilt");
    let mut out = vec![0.0; frequency.len()];
    for (key, harmonic) in harmonics {
        let level = number(params, key);
        if level <= 0.0 || frequency[0] * harmonic > RATE / 2.0 {
            continue;
        }
        for (i, (sample, angle)) in out.iter_mut().zip(&angles).enumerate() {
            let fade = (-time(i) * tilt * (harmonic - 1.0) * 2.5).exp();
            *sample += level * (angle * harmonic).sin() * fade;
        }
    }
    let normaliser = (harmonics
        .iter()
        .map(|(key, _)| number(params, key))
        .sum::<f64>()
        * 0.5)
        .max(1.0);
    out.iter_mut().for_each(|sample| *sample /= normaliser);
    out
}

fn noise(params: &Value, frames: usize, rng: &mut Random) -> Vec<f64> {
    // The reference draws the full white block even when crackle will replace it.
    let mut out: Vec<_> = (0..frames).map(|_| rng.normal()).collect();
    match text(params, "colour") {
        "white" => (),
        "pink" => {
            let mut state = [0.0; 3];
            for sample in &mut out {
                let x = *sample;
                let y = 0.049_922_035 * x + state[0];
                state[0] = -0.095_993_537 * x + 2.494_956_002 * y + state[1];
                state[1] = 0.050_612_699 * x - 2.017_265_875 * y + state[2];
                state[2] = -0.004_408_786 * x + 0.522_189_400 * y;
                *sample = y;
            }
        }
        "brown" => {
            let mut state = 0.0;
            for sample in &mut out {
                *sample += state;
                state = 0.995 * *sample;
            }
        }
        "blue" => {
            let mut previous = 0.0;
            for sample in &mut out {
                let dry = *sample;
                *sample -= previous;
                previous = dry;
            }
        }
        _ => {
            let clicks: Vec<_> = (0..frames).map(|_| rng.unit() < 0.002).collect();
            for (sample, click) in out.iter_mut().zip(clicks) {
                let noise = rng.normal() * 4.0;
                *sample = if click { noise } else { 0.0 };
            }
        }
    }
    let peak = out.iter().map(|x| x.abs()).fold(0.0, f64::max);
    if peak > 0.0 {
        out.iter_mut().for_each(|sample| *sample /= peak);
    }
    let bursts = number(params, "bursts").round_ties_even() as usize;
    if bursts > 1 {
        let spacing = number(params, "spacing") / 1000.0;
        let last = (bursts - 1) as f64 * spacing;
        for (i, sample) in out.iter_mut().enumerate() {
            let t = time(i);
            if t >= last {
                break;
            }
            let mut gain = 0.0;
            for burst in 0..bursts - 1 {
                let start = burst as f64 * spacing;
                if t >= start && t < start + spacing {
                    gain += (-(t - start) / (spacing * 0.3)).exp();
                }
            }
            *sample *= gain.min(1.0);
        }
    }
    out
}

pub(super) fn sample(
    params: &Value,
    frequency: &[f64],
    rng: &mut Random,
    load: &impl Fn(&str) -> Result<super::SourceAudio, crate::LibraryError>,
) -> Result<Vec<f64>, crate::LibraryError> {
    let id = text(params, "source");
    if id.is_empty() {
        return Err(crate::design::invalid(
            "the sample layer's source '' isn't loaded; record or load a sound first",
        ));
    }
    let source = load(id)?;
    let mut mono = super::analysis::mono(&source);
    let start = (number(params, "start") * mono.len() as f64) as usize;
    let end = ((number(params, "end") * mono.len() as f64) as usize)
        .max(start + 1)
        .min(mono.len());
    if start >= end {
        return Err(crate::design::invalid("array of sample points is empty"));
    }
    let region = &mut mono[start..end];
    if params["reverse"] == "yes" {
        region.reverse();
    }
    let interpolate = |at: f64| {
        if at > (region.len() - 1) as f64 {
            return 0.0;
        }
        let index = at as usize;
        let a = f64::from(region[index]);
        region
            .get(index + 1)
            .map_or(a, |&b| a + (f64::from(b) - a) * (at - index as f64))
    };
    let frames = frequency.len();
    let tuned = |i: usize| frequency[i] / 261.63;
    if params["mode"] == "play" {
        let mut sum = 0.0;
        let first = tuned(0);
        return Ok((0..frames)
            .map(|i| {
                sum += tuned(i);
                interpolate(sum - first)
            })
            .collect());
    }

    let grain = ((number(params, "grain") / 1000.0 * RATE) as usize).max(8);
    let envelope: Vec<_> = (0..grain)
        .map(|i| super::analysis::window(i, grain))
        .collect();
    let count = ((frames as f64 / RATE * number(params, "density")) as usize).max(1);
    let spray = number(params, "spray");
    let spread = number(params, "grain_pitch");
    let mut output = vec![0.0; frames];
    for i in 0..count {
        let at = (i as f64 / count as f64 * frames as f64) as usize;
        let centre = at as f64 / frames as f64 + (rng.unit() - 0.5) * spray;
        let read =
            (centre.clamp(0.0, 1.0) * region.len().saturating_sub(grain).max(1) as f64) as usize;
        let shift = (rng.uniform() * spread / 12.0).exp2() * tuned(at.min(frames - 1));
        for (offset, (sample, amplitude)) in output[at..].iter_mut().zip(&envelope).enumerate() {
            *sample += interpolate(read as f64 + offset as f64 * shift) * amplitude;
        }
    }
    let normaliser = (count as f64 * grain as f64 / frames as f64 * 0.5).max(1.0);
    output.iter_mut().for_each(|value| *value /= normaliser);
    Ok(output)
}
