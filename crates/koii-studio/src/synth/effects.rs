use super::dsp::{time, Biquad};
use super::random::Random;
use super::{number, text, RATE};
use rustfft::{num_complex::Complex, FftPlanner};
use serde_json::Value;
use std::f64::consts::{FRAC_PI_2, TAU};

pub(super) fn apply(audio: &mut [Vec<f64>], effect: &Value, rng: &mut Random) {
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
            let noise = n("noise");
            for channel in audio {
                for block in channel.chunks_mut(hold) {
                    let crushed = (block[0] * levels).round_ties_even() / levels;
                    for sample in block {
                        let wet = if noise != 0.0 {
                            crushed + rng.normal() * noise * 0.1
                        } else {
                            crushed
                        };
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
        "reverb" => reverb(audio, effect, rng),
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

fn reverb(audio: &mut [Vec<f64>], effect: &Value, rng: &mut Random) {
    let frames = audio[0].len();
    let decay = number(effect, "decay");
    let size = number(effect, "size");
    let damping = number(effect, "damping");
    let mix = number(effect, "mix");
    let predelay = (number(effect, "predelay") / 1000.0 * RATE) as usize;
    let length = ((decay * RATE * 1.2) as usize)
        .min(frames * 2)
        .min((10.0 * RATE) as usize);

    let mut planner = FftPlanner::new();
    let fft_size = (frames + length - 1).next_power_of_two();
    let fft = planner.plan_fft_forward(fft_size);
    let ifft = planner.plan_fft_inverse(fft_size);
    let mut scratch = vec![
        Complex::default();
        fft.get_inplace_scratch_len()
            .max(ifft.get_inplace_scratch_len())
    ];
    let mut response = vec![Complex::default(); fft_size];
    let mut signal = vec![Complex::default(); fft_size];

    let wet: Vec<Vec<f64>> = audio
        .iter()
        .map(|channel| {
            let mut tail: Vec<_> = (0..length)
                .map(|i| rng.normal() * (-6.9 * time(i) / decay).exp())
                .collect();
            let mut dark = tail.clone();
            Biquad::new("lowpass", 900.0 + 9000.0 * (1.0 - damping), 0.707, 0.0).filter(&mut dark);
            for (i, (sample, dark)) in tail.iter_mut().zip(dark).enumerate() {
                let blend = (time(i) / (decay * 0.6)).min(1.0) * damping;
                *sample = *sample * (1.0 - blend) + dark * blend;
            }
            for tap in 0..6 {
                let when = ((0.004 + rng.unit() * 0.04 * (0.3 + size)) * RATE) as usize;
                if let Some(sample) = tail.get_mut(when) {
                    *sample += (0.6 - f64::from(tap) * 0.08) * rng.sign();
                }
            }
            let delay = predelay.min(length);
            tail.copy_within(..length - delay, delay);
            tail[..delay].fill(0.0);
            let energy = tail.iter().map(|x| x * x).sum::<f64>().sqrt() + 1e-9;

            response.fill(Complex::default());
            signal.fill(Complex::default());
            for (complex, sample) in response.iter_mut().zip(tail) {
                complex.re = sample / energy;
            }
            for (complex, sample) in signal.iter_mut().zip(channel) {
                complex.re = *sample;
            }
            fft.process_with_scratch(&mut response, &mut scratch);
            fft.process_with_scratch(&mut signal, &mut scratch);
            for (signal, response) in signal.iter_mut().zip(&response) {
                *signal *= response;
            }
            ifft.process_with_scratch(&mut signal, &mut scratch);
            signal[..frames]
                .iter()
                .map(|bin| bin.re / fft_size as f64)
                .collect()
        })
        .collect();

    let rms = |channels: &[Vec<f64>]| {
        (channels.iter().flatten().map(|x| x * x).sum::<f64>() / (channels.len() * frames) as f64)
            .sqrt()
    };
    let scale = (rms(audio) + 1e-9) / (rms(&wet) + 1e-9);
    for (dry, wet) in audio.iter_mut().flatten().zip(wet.into_iter().flatten()) {
        *dry = *dry * (1.0 - mix * 0.5) + wet * scale * mix;
    }
}
