use super::RATE;
use crate::{design, LibraryError};
use std::f64::consts::PI;

pub(super) fn to_device(
    audio: Vec<Vec<f32>>,
    input_rate: u32,
) -> Result<Vec<Vec<f32>>, LibraryError> {
    if input_rate == 0 {
        return Err(design::invalid("WAV sample rate must be positive"));
    }
    let input_rate = input_rate as usize;
    let output_rate = RATE as usize;
    let divisor = gcd(output_rate, input_rate);
    let (up, down) = (output_rate / divisor, input_rate / divisor);
    if up.max(down) > 4096 {
        let audio = resample(audio, 48_000, input_rate)?;
        resample(audio, 125, 128)
    } else {
        resample(audio, up, down)
    }
}

pub(super) fn resample(
    audio: Vec<Vec<f32>>,
    up: usize,
    down: usize,
) -> Result<Vec<Vec<f32>>, LibraryError> {
    let divisor = gcd(up, down);
    let (up, down) = (up / divisor, down / divisor);
    if up == down {
        return Ok(audio);
    }
    let rate = up.max(down);
    let half = rate.checked_mul(10).ok_or_else(unsupported_rate)?;
    let length = half
        .checked_mul(2)
        .and_then(|half| half.checked_add(1))
        .ok_or_else(unsupported_rate)?;
    let mut filter = Vec::new();
    filter
        .try_reserve_exact(length)
        .map_err(|_| unsupported_rate())?;
    let window_scale = bessel_i0(5.0);
    for index in 0..length {
        let centered = index as f64 - half as f64;
        let phase = PI * centered / rate as f64;
        let sinc = if phase == 0.0 {
            1.0
        } else {
            phase.sin() / phase
        };
        let position = centered / half as f64;
        let window = bessel_i0(5.0 * (1.0 - position * position).sqrt()) / window_scale;
        filter.push(sinc * window);
    }
    let dc = filter.iter().sum::<f64>();
    let filter: Vec<f32> = filter
        .into_iter()
        .map(|value| (value / dc) as f32 * up as f32)
        .collect();
    audio
        .into_iter()
        .map(|channel| {
            let samples = channel
                .len()
                .checked_mul(up)
                .ok_or_else(unsupported_rate)?
                .div_ceil(down);
            let mut output = Vec::new();
            output
                .try_reserve_exact(samples)
                .map_err(|_| unsupported_rate())?;
            for index in 0..samples {
                // Evaluate just the contributing phase of the centered, zero-padded FIR.
                let tap_at_zero = index * down + half;
                let first = tap_at_zero.saturating_sub(length - 1).div_ceil(up);
                let last = (tap_at_zero / up + 1).min(channel.len());
                let mut sum = 0.0;
                for j in first..last {
                    let sample = channel[j];
                    let tap = filter[tap_at_zero - j * up];
                    // SciPy's AArch64 polyphase loop contracts these operations. The
                    // resulting PCM also determines the source's content-addressed ID.
                    if cfg!(target_arch = "aarch64") {
                        sum = sample.mul_add(tap, sum);
                    } else {
                        sum += sample * tap;
                    }
                }
                output.push(sum);
            }
            Ok(output)
        })
        .collect()
}

fn unsupported_rate() -> LibraryError {
    design::invalid("WAV sample rate requires too much memory to resample")
}

fn gcd(mut a: usize, mut b: usize) -> usize {
    while b != 0 {
        (a, b) = (b, a % b);
    }
    a
}

fn bessel_i0(x: f64) -> f64 {
    let square = x * x / 4.0;
    let mut sum = 1.0;
    let mut term = 1.0;
    for k in 1.. {
        term *= square / f64::from(k).powi(2);
        sum += term;
        if term <= f64::EPSILON * sum {
            return sum;
        }
    }
    sum
}
