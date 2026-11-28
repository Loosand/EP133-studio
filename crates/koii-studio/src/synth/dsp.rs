use super::random::Random;
use super::{engines, items, number, text, SourceAudio, RATE};
use crate::LibraryError;
use serde_json::Value;
use std::f64::consts::{FRAC_PI_4, TAU};

pub(super) fn time(frame: usize) -> f64 {
    frame as f64 / RATE
}

struct Modulator<'a> {
    settings: &'a Value,
    random: Option<Vec<f64>>,
}

impl Modulator<'_> {
    fn at(&self, frame: usize) -> f64 {
        let t = time(frame);
        let rate = number(self.settings, "rate");
        let phase = (t * rate).fract();
        let wave = match text(self.settings, "shape") {
            "sine" => (TAU * phase).sin(),
            "triangle" => 1.0 - 4.0 * (phase - 0.5).abs(),
            "square" => {
                if phase < 0.5 {
                    1.0
                } else {
                    -1.0
                }
            }
            "random" => self.random.as_ref().map_or(0.0, |values| values[frame]),
            _ => 2.0 * phase - 1.0, // saw
        };
        let fade = number(self.settings, "fade") / 1000.0;
        if fade > 0.0 {
            wave * (t / fade).min(1.0)
        } else {
            wave
        }
    }

    fn depth(&self) -> f64 {
        number(self.settings, "depth")
    }
}

fn modulators<'a>(layer: &'a Value, target: &str, frames: usize, seed: u32) -> Vec<Modulator<'a>> {
    items(&layer["lfos"])
        .iter()
        .enumerate()
        .filter(|(_, lfo)| lfo["target"] == target)
        .map(|(index, settings)| {
            let random = (settings["shape"] == "random").then(|| {
                let rate = number(settings, "rate");
                let count = (time(frames - 1) * rate) as usize + 2;
                let mut rng = Random::seed(seed + index as u32);
                let steps: Vec<_> = (0..count).map(|_| rng.uniform()).collect();
                let mut state = 0.0;
                (0..frames)
                    .map(|frame| {
                        let output = 0.02 * steps[(time(frame) * rate) as usize] + state;
                        state = 0.98 * output;
                        output
                    })
                    .collect()
            });
            Modulator { settings, random }
        })
        .collect()
}

fn frequency(layer: &Value, frames: usize) -> Vec<f64> {
    let lfos = modulators(layer, "pitch", frames, 0);
    let env = &layer["pitch_env"];
    let length = (number(env, "time") / 1000.0).max(1e-4);
    let pitch = number(layer, "pitch");
    (0..frames)
        .map(|i| {
            let t = time(i);
            let mut semitones = number(env, "amount") * (-t / length * 4.6).exp();
            for modulation in &lfos {
                semitones += 12.0 * modulation.depth() * modulation.at(i);
            }
            pitch * (semitones / 12.0).exp2()
        })
        .collect()
}

struct Envelope {
    attack: f64,
    hold: f64,
    decay: f64,
    sustain: f64,
    release: f64,
    shape: f64,
    rise: f64,
    gate: f64,
    gate_level: f64,
}

impl Envelope {
    fn new(value: &Value, frames: usize) -> Self {
        let release = number(value, "release") / 1000.0;
        let curve = number(value, "curve");
        let mut env = Self {
            attack: number(value, "attack") / 1000.0,
            hold: number(value, "hold") / 1000.0,
            decay: number(value, "decay") / 1000.0,
            sustain: number(value, "sustain"),
            release,
            shape: 1.0 + curve * 7.0,
            rise: 1.0 / (1.0 + curve),
            gate: (time(frames) - release).max(0.0),
            gate_level: 0.0,
        };
        // The reference interpolates between the sampled envelope values at the gate.
        let index = (env.gate * RATE).floor() as usize;
        let start = time(index);
        let at = env.before_gate(start);
        env.gate_level = if index + 1 < frames {
            let end = time(index + 1);
            at + (env.before_gate(end) - at) / (end - start) * (env.gate - start)
        } else {
            at
        };
        env
    }

    fn fall(&self, fraction: f64) -> f64 {
        (1.0 - fraction.clamp(0.0, 1.0)).powf(self.shape)
    }

    fn before_gate(&self, t: f64) -> f64 {
        if t < self.attack {
            (t / self.attack).powf(self.rise)
        } else if t < self.attack + self.hold {
            1.0
        } else {
            self.sustain
                + (1.0 - self.sustain) * self.fall((t - self.attack - self.hold) / self.decay)
        }
    }

    fn at(&self, t: f64) -> f64 {
        if t < self.gate {
            self.before_gate(t)
        } else {
            self.gate_level * self.fall((t - self.gate) / self.release)
        }
    }
}

pub(super) fn mix_layer(
    layer: &Value,
    mix: &mut [Vec<f64>],
    rng: &mut Random,
    load: &impl Fn(&str) -> Result<SourceAudio, LibraryError>,
) -> Result<(), LibraryError> {
    let frames = mix[0].len();
    let delay = (number(layer, "delay") / 1000.0 * RATE) as usize;
    if delay >= frames {
        return Ok(());
    }
    let length = frames - delay;
    let pitch = frequency(layer, length);
    let mut dry = if layer["engine"] == "sample" {
        engines::sample(&layer["params"], &pitch, rng, load)?
    } else {
        engines::render(layer, &pitch, rng)
    };

    let filter = &layer["filter"];
    let kind = text(filter, "type");
    if kind != "off" {
        let from = number(filter, "cutoff");
        let ratio = number(filter, "end") / from;
        let sweep = number(filter, "time") / 1000.0;
        let lfos = modulators(layer, "cutoff", length, 10);
        let mut state = [0.0; 2];
        for (index, block) in dry.chunks_mut(64).enumerate() {
            let t = time(index * 64);
            let mut cutoff = from * ratio.powf((t / sweep).min(1.0));
            for modulation in &lfos {
                cutoff *= (4.0 * modulation.depth() * modulation.at(index * 64)).exp2();
            }
            Biquad::new(
                kind,
                cutoff.clamp(20.0, RATE * 0.45),
                number(filter, "resonance"),
                0.0,
            )
            .apply(block, &mut state);
        }
    }

    let envelope = Envelope::new(&layer["amp"], length);
    let amp = modulators(layer, "amp", length, 20);
    let pan = modulators(layer, "pan", frames, 30);
    let level = number(layer, "level");
    for (index, sample) in dry.into_iter().enumerate() {
        let t = time(index);
        let mut gain = envelope.at(t);
        for modulation in &amp {
            gain *= 1.0 - modulation.depth() * 0.5 * (1.0 + modulation.at(index));
        }
        let sample = sample * gain * level;
        let at = index + delay;
        if let [left, right] = mix {
            let mut position = number(layer, "pan");
            for modulation in &pan {
                position += modulation.depth() * modulation.at(at);
            }
            let angle = (position.clamp(-1.0, 1.0) + 1.0) * FRAC_PI_4;
            left[at] += sample * angle.cos();
            right[at] += sample * angle.sin();
        } else {
            mix[0][at] += sample;
        }
    }
    Ok(())
}

pub(super) struct Biquad {
    b: [f64; 3],
    a: [f64; 2],
}

impl Biquad {
    pub(super) fn new(kind: &str, frequency: f64, q: f64, gain: f64) -> Self {
        let angle = TAU * frequency.clamp(10.0, RATE * 0.49) / RATE;
        let c = angle.cos();
        let alpha = angle.sin() / (2.0 * q);
        let g = 10_f64.powf(gain / 40.0);
        let basic = [1.0 + alpha, -2.0 * c, 1.0 - alpha];
        let (b, a) = match kind {
            "lowpass" => ([(1.0 - c) / 2.0, 1.0 - c, (1.0 - c) / 2.0], basic),
            "highpass" => ([(1.0 + c) / 2.0, -(1.0 + c), (1.0 + c) / 2.0], basic),
            "bandpass" => ([alpha, 0.0, -alpha], basic),
            "notch" => ([1.0, -2.0 * c, 1.0], basic),
            "peak" => (
                [1.0 + alpha * g, -2.0 * c, 1.0 - alpha * g],
                [1.0 + alpha / g, -2.0 * c, 1.0 - alpha / g],
            ),
            "lowshelf" => {
                let root = 2.0 * g.sqrt() * alpha;
                (
                    [
                        g * ((g + 1.0) - (g - 1.0) * c + root),
                        2.0 * g * ((g - 1.0) - (g + 1.0) * c),
                        g * ((g + 1.0) - (g - 1.0) * c - root),
                    ],
                    [
                        (g + 1.0) + (g - 1.0) * c + root,
                        -2.0 * ((g - 1.0) + (g + 1.0) * c),
                        (g + 1.0) + (g - 1.0) * c - root,
                    ],
                )
            }
            _ => {
                // highshelf
                let root = 2.0 * g.sqrt() * alpha;
                (
                    [
                        g * ((g + 1.0) + (g - 1.0) * c + root),
                        -2.0 * g * ((g - 1.0) + (g + 1.0) * c),
                        g * ((g + 1.0) + (g - 1.0) * c - root),
                    ],
                    [
                        (g + 1.0) - (g - 1.0) * c + root,
                        2.0 * ((g - 1.0) - (g + 1.0) * c),
                        (g + 1.0) - (g - 1.0) * c - root,
                    ],
                )
            }
        };
        Self {
            b: b.map(|x| x / a[0]),
            a: [a[1] / a[0], a[2] / a[0]],
        }
    }

    pub(super) fn filter(&self, samples: &mut [f64]) {
        self.apply(samples, &mut [0.0; 2]);
    }

    fn apply(&self, samples: &mut [f64], state: &mut [f64; 2]) {
        for sample in samples {
            let x = *sample;
            let y = self.b[0] * x + state[0];
            state[0] = self.b[1] * x - self.a[0] * y + state[1];
            state[1] = self.b[2] * x - self.a[1] * y;
            *sample = y;
        }
    }
}
