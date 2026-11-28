use super::dsp::{time, Biquad};
use super::{number, text, RATE};
use serde_json::Value;
use std::f64::consts::{FRAC_PI_2, TAU};

pub(super) fn apply(audio: &mut [Vec<f64>], effect: &Value) {
    let n = |key| number(effect, key);
    match text(effect, "type") {
        "eq" => {
            let filters = [
                Biquad::new("lowshelf", n("low_freq"), 0.707, n("low")),
                Biquad::new("peak", n("mid_freq"), n("mid_q"), n("mid")),
                Biquad::new("highshelf", n("high_freq"), 0.707, n("high")),
            ];
            for channel in audio {
                for filter in &filters {
                    filter.filter(channel);
                }
            }
        }
        "drive" => {
            let k = 1.0 + n("amount") * 24.0;
            let mix = n("mix");
            let mode = text(effect, "mode");
            for sample in audio.iter_mut().flatten() {
                let wet = match mode {
                    "tanh" => (k * *sample).tanh() / k.tanh(),
                    "fold" => ((k * *sample).clamp(-50.0, 50.0) * FRAC_PI_2).sin(),
                    "clip" => sample.clamp(-1.0 / k, 1.0 / k) * k,
                    _ => {
                        let tube = if *sample >= 0.0 {
                            (k * *sample).tanh()
                        } else {
                            (k * 0.6 * *sample).tanh() / 0.6
                        };
                        tube / k.tanh()
                    }
                };
                *sample += (wet - *sample) * mix;
            }
        }
        "lofi" => {
            let hold = (RATE / n("rate")).round_ties_even().max(1.0) as usize;
            let levels = 2_f64.powi(n("bits") as i32 - 1);
            let mix = n("mix");
            for channel in audio {
                for block in channel.chunks_mut(hold) {
                    let wet = (block[0] * levels).round_ties_even() / levels;
                    for sample in block {
                        *sample += (wet - *sample) * mix;
                    }
                }
            }
        }
        "compressor" => {
            let mut follower = Follower::new(n("attack"), n("release"));
            apply_gain(audio, |value| {
                let level = follower.at(value);
                let over = (20.0 * level.max(1e-6).log10() - n("threshold")).max(0.0);
                let gain = -over * (1.0 - 1.0 / n("ratio")) + n("makeup");
                10_f64.powf(gain / 20.0)
            });
        }
        "transient" => {
            let mut fast = Follower::new(0.5, 20.0);
            let mut slow = Follower::new(15.0, 120.0);
            apply_gain(audio, |value| {
                let fast = fast.at(value);
                let slow = slow.at(value);
                let burst = ((fast - slow) / (slow + 1e-4)).clamp(0.0, 4.0);
                let tail = ((slow - fast) / (slow + 1e-4)).clamp(0.0, 1.0);
                (1.0 + n("attack") * burst * 0.5 + n("sustain") * tail).clamp(0.0, 4.0)
            });
        }
        "chorus" => {
            let rate = n("rate");
            let swing = 0.006 * RATE * n("depth");
            let base = 0.012 * RATE;
            let mix = n("mix");
            let stereo = audio.len() == 2;
            for (channel_index, channel) in audio.iter_mut().enumerate() {
                let dry = channel.clone();
                for (i, sample) in channel.iter_mut().enumerate() {
                    let angle = TAU * rate * time(i);
                    let voice = |phase: f64| {
                        interpolate(&dry, i as f64 - (base + swing * (angle + phase).sin()))
                    };
                    let wet = if stereo {
                        voice(channel_index as f64 * FRAC_PI_2)
                    } else {
                        (voice(0.0) + voice(TAU / 3.0)) * 0.5
                    };
                    *sample = *sample * (1.0 - mix * 0.5) + wet * mix;
                }
            }
        }
        "delay" => {
            let samples = ((n("time") / 1000.0 * RATE) as usize).max(1);
            let feedback = n("feedback");
            let mix = n("mix");
            let filter = Biquad::new("lowpass", 800.0 + n("tone") * 15000.0, 0.707, 0.0);
            for channel in audio {
                let mut wet = vec![0.0; channel.len()];
                let mut tap = channel.clone();
                for repeat in 1..32 {
                    let offset = samples * repeat;
                    if offset >= channel.len() {
                        break;
                    }
                    filter.filter(&mut tap);
                    if repeat > 1 {
                        tap.iter_mut().for_each(|sample| *sample *= feedback);
                    }
                    if tap.iter().map(|sample| sample.abs()).fold(0.0, f64::max) < 1e-4 {
                        break;
                    }
                    for (wet, tap) in wet[offset..].iter_mut().zip(&tap) {
                        *wet += tap;
                    }
                }
                for (sample, wet) in channel.iter_mut().zip(wet) {
                    *sample += wet * mix;
                }
            }
        }
        "width" => {
            if let [left, right] = audio {
                let delay = n("haas") / 1000.0 * RATE;
                if delay > 0.0 {
                    for index in (0..right.len()).rev() {
                        right[index] = interpolate(right, index as f64 - delay);
                    }
                }
                let amount = n("amount");
                for (left, right) in left.iter_mut().zip(right) {
                    let mid = (*left + *right) / 2.0;
                    let side = (*left - *right) / 2.0 * amount;
                    *left = mid + side;
                    *right = mid - side;
                }
            }
        }
        _ => unreachable!("the renderer checks supported effects before applying them"),
    }
}

fn interpolate(samples: &[f64], at: f64) -> f64 {
    if at < 0.0 {
        return 0.0;
    }
    let index = at as usize;
    let a = samples[index];
    if let Some(b) = samples.get(index + 1) {
        a + (b - a) * (at - index as f64)
    } else {
        a
    }
}

fn apply_gain(audio: &mut [Vec<f64>], mut gain: impl FnMut(f64) -> f64) {
    if let [left, right] = audio {
        for (left, right) in left.iter_mut().zip(right) {
            let gain = gain(left.abs().max(right.abs()));
            *left *= gain;
            *right *= gain;
        }
    } else {
        for value in &mut audio[0] {
            *value *= gain(value.abs());
        }
    }
}

struct Follower {
    attack: f64,
    release: f64,
    current: f64,
}

impl Follower {
    fn new(attack: f64, release: f64) -> Self {
        let coefficient = |ms: f64| (-1.0 / (RATE * ms / 1000.0)).exp();
        Self {
            attack: coefficient(attack),
            release: coefficient(release),
            current: 0.0,
        }
    }

    fn at(&mut self, value: f64) -> f64 {
        let coefficient = if value > self.current {
            self.attack
        } else {
            self.release
        };
        self.current = coefficient * self.current + (1.0 - coefficient) * value;
        self.current
    }
}
