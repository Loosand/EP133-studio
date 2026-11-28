use super::dsp::{time, Biquad};
use super::{round, RATE};
use koii_notation::note_name;
use rustfft::{num_complex::Complex, num_traits::Float, FftPlanner};
use serde_json::{json, Value};
use std::f64::consts::TAU;

pub(super) fn mono(audio: &[Vec<f32>]) -> Vec<f32> {
    match audio {
        [left, right] => left
            .iter()
            .zip(right)
            .map(|(a, b)| (*a + *b) * 0.5)
            .collect(),
        [channel] => channel.clone(),
        _ => (0..audio[0].len())
            .map(|frame| {
                audio.iter().map(|channel| channel[frame]).sum::<f32>() / audio.len() as f32
            })
            .collect(),
    }
}

pub(super) struct Pitch {
    pub frequency: f64,
    pub confidence: f64,
    pub note: u8,
    pub cents: f64,
}

impl Pitch {
    pub fn name(&self) -> String {
        note_name(self.note)
    }

    fn json(&self) -> Value {
        json!({
            "frequency": self.frequency, "confidence": self.confidence, "name": self.name(),
            "note": self.note, "cents": self.cents,
        })
    }
}

fn yin<T: Float + Into<f64>>(frame: &[T]) -> Option<(f64, f64)> {
    let max_lag = (frame.len() / 2).min((RATE / 30.0) as usize);
    let min_lag = (RATE / 2000.0) as usize;
    let length = frame.len() - max_lag;
    let mut cumulative = 0.0_f64;
    let mut normalised = vec![1.0];
    let mut valley = None;
    let mut best = min_lag;
    for lag in 1..max_lag {
        // Subtracting the same frame mean from both operands cancels in the difference.
        let diff = frame[..length]
            .iter()
            .zip(&frame[lag..lag + length])
            .map(|(a, b)| {
                let delta = *a - *b;
                (delta * delta).into()
            })
            .sum::<f64>();
        cumulative += diff;
        let at = diff * lag as f64 / cumulative.max(1e-12);
        normalised.push(at);
        if lag < min_lag {
            continue;
        }
        if at < normalised[best] {
            best = lag;
        }
        if let Some(previous) = valley {
            if at >= normalised[previous] {
                break;
            }
            valley = Some(lag);
        } else if at < 0.12 {
            valley = Some(lag);
        }
    }
    let lag = valley.unwrap_or(best);
    let middle = normalised[lag];
    let mut interpolated = lag as f64;
    if let Some(&c) = normalised.get(lag + 1) {
        let a = normalised[lag - 1];
        let denominator = a - 2.0 * middle + c;
        if denominator > 1e-9 {
            interpolated += (0.5 * (a - c) / denominator).clamp(-1.0, 1.0);
        }
    }
    let frequency = RATE / interpolated;
    (30.0..=2000.0)
        .contains(&frequency)
        .then_some((frequency, (1.0 - middle).clamp(0.0, 1.0)))
}

pub(super) fn pitch<T: Float + Into<f64>>(samples: &[T]) -> Option<Pitch> {
    const FRAME_SIZE: usize = 4096;
    const HALF: usize = FRAME_SIZE / 2;
    if samples.len() < HALF {
        return None;
    }
    let peak = samples
        .iter()
        .enumerate()
        .fold((0, T::zero()), |(index, peak), (i, sample)| {
            if sample.abs() > peak {
                (i, sample.abs())
            } else {
                (index, peak)
            }
        })
        .0;
    let start = (peak + (0.03 * RATE) as usize).min(samples.len().saturating_sub(FRAME_SIZE));
    let stop = (samples.len() - HALF).max(1);
    let estimates: Vec<_> = (start..stop)
        .step_by(HALF)
        .filter_map(|i| {
            let frame = &samples[i..(i + FRAME_SIZE).min(samples.len())];
            let power = frame.iter().map(|x| (*x * *x).into()).sum::<f64>() / frame.len() as f64;
            (frame.len() >= HALF && power.sqrt() >= 1e-3)
                .then(|| yin(frame))
                .flatten()
        })
        .take(6)
        .collect();
    if estimates.is_empty() {
        return None;
    }
    let mut good: Vec<_> = estimates
        .iter()
        .filter(|(_, c)| *c > 0.6)
        .map(|(f, _)| *f)
        .collect();
    let frequency = if good.is_empty() {
        estimates
            .iter()
            .max_by(|(fa, ca), (fb, cb)| ca.total_cmp(cb).then(fa.total_cmp(fb)))?
            .0
    } else {
        median(&mut good)
    };
    let mut confidences: Vec<_> = estimates.iter().map(|(_, c)| *c).collect();
    let exact = 69.0 + 12.0 * (frequency / 440.0).log2();
    let note = exact.round_ties_even();
    Some(Pitch {
        frequency,
        confidence: median(&mut confidences),
        note: note as u8,
        cents: round((exact - note) * 100.0, 10.0) + 0.0,
    })
}

fn median(values: &mut [f64]) -> f64 {
    values.sort_by(f64::total_cmp);
    let middle = values.len() / 2;
    if values.len().is_multiple_of(2) {
        (values[middle - 1] + values[middle]) / 2.0
    } else {
        values[middle]
    }
}

fn level(amplitude: f64) -> f64 {
    if amplitude > 0.0 {
        amplitude.log10() * 20.0
    } else {
        -120.0
    }
}

fn loudness(audio: &[Vec<f32>]) -> (f64, f64, f64) {
    let length = audio[0].len();
    let count = length * audio.len();
    let (peak, power) = audio
        .iter()
        .flatten()
        .fold((0.0_f64, 0.0), |(peak, power), &sample| {
            (
                peak.max(f64::from(sample.abs())),
                power + f64::from(sample * sample),
            )
        });
    let high = Biquad::new("highshelf", 1500.0, 0.707, 4.0);
    let low = Biquad::new("highpass", 38.0, 0.5, 0.0);
    let mut weighted = 0.0;
    for channel in audio {
        let mut data: Vec<f64> = channel.iter().map(|&sample| f64::from(sample)).collect();
        high.filter(&mut data);
        low.filter(&mut data);
        weighted += data.iter().map(|&x| x * x).sum::<f64>();
    }
    let rms = (power / count as f64).sqrt();
    let weighted = weighted / length as f64;
    let lufs = if weighted > 0.0 {
        -0.691 + 10.0 * weighted.log10()
    } else {
        -120.0
    };
    (level(peak), level(rms), lufs)
}

fn envelope_times<T: Float + Into<f64>>(samples: &[T]) -> (f64, f64) {
    let mut state = 0.0;
    let smooth: Vec<_> = samples
        .iter()
        .map(|sample| {
            state = 0.01 * sample.abs().into() + 0.99 * state;
            state
        })
        .collect();
    let peak = smooth.iter().copied().fold(0.0, f64::max);
    if peak == 0.0 {
        return (0.0, 0.0);
    }
    let start = smooth
        .iter()
        .position(|level| *level >= peak * 0.1)
        .unwrap_or_default();
    let rest = &smooth[start..];
    let mut own_peak: f64 = 0.0;
    for level in rest {
        if *level < 0.5 * own_peak {
            break;
        }
        own_peak = own_peak.max(*level);
    }
    let top = start
        + rest
            .iter()
            .position(|level| *level >= own_peak * 0.9)
            .unwrap_or_default();
    let decay = smooth[top..]
        .iter()
        .position(|level| *level < smooth[top] * 0.01)
        .unwrap_or(smooth.len() - top);
    (time(top - start), time(decay))
}

pub(super) fn window(i: usize, length: usize) -> f64 {
    if length == 1 {
        1.0
    } else {
        (1.0 - (TAU * i as f64 / (length - 1) as f64).cos()) * 0.5
    }
}

fn fft_window<T: Copy + Into<f64>>(
    samples: &[T],
    size: usize,
    window_length: usize,
) -> Vec<Complex<f64>> {
    let mut bins = vec![Complex::default(); size];
    for (index, (&sample, bin)) in samples.iter().zip(&mut bins).enumerate() {
        bin.re = sample.into() * window(index, window_length);
    }
    bins
}

fn band_bins(size: usize, count: usize, low: f64, high: f64) -> Vec<std::ops::Range<usize>> {
    let hz = RATE / size as f64;
    let edges: Vec<_> = (0..=count)
        .map(|i| ((low * (high / low).powf(i as f64 / count as f64)) / hz).ceil() as usize)
        .collect();
    edges.windows(2).map(|pair| pair[0]..pair[1]).collect()
}

fn brightness(samples: &[f32], planner: &mut FftPlanner<f64>) -> f64 {
    let size = samples.len();
    let mut bins = fft_window(samples, size, size);
    planner.plan_fft_forward(size).process(&mut bins);
    centroid(bins[..=size / 2].iter().map(|bin| bin.norm()), size)
}

fn centroid(amplitudes: impl Iterator<Item = f64>, fft_size: usize) -> f64 {
    let hz = RATE / fft_size as f64;
    let (sum, weighted) = amplitudes
        .enumerate()
        .fold((0.0, 0.0), |(sum, weighted), (i, amplitude)| {
            (sum + amplitude, weighted + amplitude * (i as f64 * hz))
        });
    if sum > 0.0 {
        weighted / sum
    } else {
        0.0
    }
}

fn spectrum(samples: &[f32], planner: &mut FftPlanner<f64>) -> Vec<f64> {
    let size = samples.len().max(2048).next_power_of_two();
    let mut bins = fft_window(samples, size, samples.len());
    planner.plan_fft_forward(size).process(&mut bins);
    band_bins(size, 64, 25.0, 20000.0)
        .into_iter()
        .map(|range| {
            let amplitude = if range.is_empty() {
                0.0
            } else {
                let count = range.len();
                let power = bins[range].iter().map(Complex::norm_sqr).sum::<f64>();
                (power / count as f64).sqrt() / samples.len() as f64
            };
            round(level(amplitude), 10.0)
        })
        .collect()
}

fn spectrogram(samples: &[f32], planner: &mut FftPlanner<f64>) -> Vec<Vec<f64>> {
    const SIZE: usize = 1024;
    const ROWS: usize = 160;
    let hop = (samples.len().saturating_sub(SIZE) / (ROWS - 1)).max(1);
    let count = (samples.len() / hop).clamp(1, ROWS);
    let ranges = band_bins(SIZE, 48, 40.0, 20000.0);
    let fft = planner.plan_fft_forward(SIZE);
    let mut scratch = vec![Complex::default(); fft.get_inplace_scratch_len()];
    (0..count)
        .map(|row| {
            let start = row * hop;
            let end = (start + SIZE).min(samples.len());
            let mut bins = fft_window(&samples[start..end], SIZE, SIZE);
            fft.process_with_scratch(&mut bins, &mut scratch);
            ranges
                .iter()
                .map(|range| {
                    let peak = bins[range.clone()]
                        .iter()
                        .map(Complex::norm_sqr)
                        .fold(0.0, f64::max);
                    round(level(peak.sqrt() / SIZE as f64), 10.0)
                })
                .collect()
        })
        .collect()
}

pub(super) fn report(audio: &[Vec<f32>]) -> Value {
    let samples = mono(audio);
    let (peak, rms, lufs) = loudness(audio);
    let (attack, decay) = envelope_times(&samples);
    let pitch = pitch(&samples).map_or(json!({"frequency": null, "confidence": 0.0}), |p| p.json());
    let mut planner = FftPlanner::new();
    json!({
        "seconds": time(samples.len()), "channels": audio.len(), "pitch": pitch, "peak_db": peak,
        "rms_db": rms, "lufs": lufs, "attack": attack, "decay": decay,
        "brightness": brightness(&samples, &mut planner), "spectrum": spectrum(&samples, &mut planner),
        "spectrogram": spectrogram(&samples, &mut planner), "spectrum_range": [25, 20000],
        "spectrogram_range": [40, 20000],
    })
}

pub(super) struct Loop {
    pub start: usize,
    pub end: usize,
    pub score: f64,
}

pub(super) fn find_loop(samples: &[f32], frequency: Option<f64>) -> Option<Loop> {
    let frames = samples.len();
    if (frames as f64) < RATE * 0.15 {
        return None;
    }
    let period = RATE / frequency.unwrap_or(100.0);
    let rising: Vec<_> = samples
        .windows(2)
        .enumerate()
        .filter_map(|(i, pair)| (pair[0] < 0.0 && pair[1] >= 0.0).then_some(i))
        .collect();
    if rising.len() < 4 {
        return None;
    }
    let nearest = |at: usize| -> usize {
        let right = rising.partition_point(|&x| x < at);
        match (
            right.checked_sub(1).map(|i| rising[i]),
            rising.get(right).copied(),
        ) {
            (None, Some(right)) => right,
            (Some(left), None) => left,
            (Some(left), Some(right)) if at - left <= right - at => left,
            (_, Some(right)) => right,
            _ => at,
        }
    };
    let width = (period * 2.0).max(0.01 * RATE) as usize;
    let region_start = (frames as f64 * 0.35) as usize;
    let region_end = (frames as f64 * 0.85) as usize;
    let limit = region_start as f64 + period * 8.0;
    let targets: Vec<_> = if frequency.is_some() {
        (4..400)
            .map(|n| (period * f64::from(n)).round_ties_even() as usize)
            .collect()
    } else {
        (1..8)
            .map(|n| (0.1 * RATE * f64::from(n)) as usize)
            .collect()
    };

    let mut candidates = Vec::new();
    for &start in rising
        .iter()
        .filter(|&&at| at > region_start && (at as f64) < limit)
        .take(12)
    {
        for target in &targets {
            let guess = start + target;
            if guess + width >= region_end {
                break;
            }
            let end = nearest(guess);
            if end <= start + width || end + width >= frames {
                continue;
            }
            let (ab, aa, bb) = samples[start..start + width]
                .iter()
                .zip(&samples[end..end + width])
                .fold((0.0, 0.0, 0.0), |(ab, aa, bb), (&a, &b)| {
                    let a = f64::from(a);
                    let b = f64::from(b);
                    (ab + a * b, aa + a * a, bb + b * b)
                });
            let score = ab / (aa.sqrt() * bb.sqrt() + 1e-9);
            candidates.push(Loop { start, end, score });
        }
    }
    let best = candidates
        .iter()
        .map(|candidate| candidate.score)
        .reduce(f64::max)?;
    // Iterate in candidate order so equally long loops keep the earlier start.
    candidates
        .into_iter()
        .rev()
        .filter(|candidate| candidate.score >= best - 0.02)
        .max_by_key(|candidate| candidate.end - candidate.start)
        .map(|mut candidate| {
            candidate.score = round(candidate.score, 1000.0);
            candidate
        })
}

pub(super) fn crossfade(audio: &mut [Vec<f32>], repeats: &Loop) {
    let fade = ((0.02 * RATE) as usize)
        .min(repeats.start)
        .min((repeats.end - repeats.start) / 2);
    if fade < 8 {
        return;
    }
    for channel in audio {
        for offset in 0..fade {
            let alpha = offset as f64 / (fade - 1) as f64;
            let from = repeats.start - fade + offset;
            let to = repeats.end - fade + offset;
            channel[to] =
                (f64::from(channel[to]) * (1.0 - alpha) + f64::from(channel[from]) * alpha) as f32;
        }
    }
}

pub(super) fn onsets(audio: &[Vec<f32>], sensitivity: f64) -> Vec<usize> {
    const SIZE: usize = 1024;
    const HOP: usize = 256;
    const WIDTH: usize = 16;
    let source = mono(audio);
    if source.len() < SIZE * 2 {
        return vec![0];
    }
    let count = 1 + (source.len() - SIZE) / HOP;
    let mut planner = FftPlanner::new();
    let fft = planner.plan_fft_forward(SIZE);
    let mut scratch = vec![Complex::default(); fft.get_inplace_scratch_len()];
    let mut flux = vec![0.0; count];
    let mut prior = vec![0.0; SIZE / 2 + 1];
    for (index, flux) in flux.iter_mut().enumerate() {
        let mut bins = fft_window(&source[index * HOP..index * HOP + SIZE], SIZE, SIZE);
        fft.process_with_scratch(&mut bins, &mut scratch);
        for (before, bin) in prior.iter_mut().zip(bins) {
            let level = (bin.norm() * 10.0).ln_1p();
            if index > 0 {
                *flux += (level - *before).max(0.0);
            }
            *before = level;
        }
    }
    let peak_flux = flux.iter().copied().fold(0.0, f64::max) + 1e-9;
    flux.iter_mut().for_each(|value| *value /= peak_flux);
    let gap = ((0.06 * RATE / HOP as f64) as usize).max(1);
    let mut previous_peak = None;
    let strongest = source.iter().map(|sample| sample.abs()).fold(0.0, f32::max);
    let first_sound = source
        .iter()
        .position(|sample| sample.abs() > 0.02 * strongest)
        .unwrap_or_default();
    let mut starts = vec![first_sound.saturating_sub(64)];

    for i in 1..count - 1 {
        let peak = flux[i];
        if peak < flux[i - 1] || peak < flux[i + 1] || previous_peak.is_some_and(|at| i - at < gap)
        {
            continue;
        }
        let mut neighbourhood = std::array::from_fn::<_, { WIDTH * 2 + 1 }, _>(|j| {
            flux[(i + j).saturating_sub(WIDTH).min(count - 1)]
        });
        let (_, median, _) = neighbourhood.select_nth_unstable_by(WIDTH, f64::total_cmp);
        if peak > *median + (1.0 - sensitivity) * 0.5 + 0.02 {
            previous_peak = Some(i);
            let position = refine_onset(&source, i * HOP, SIZE);
            if position > first_sound + gap * HOP {
                starts.push(snap_onset(&source, position));
            }
        }
    }
    starts
}

fn refine_onset(source: &[f32], offset: usize, size: usize) -> usize {
    const BLOCK: usize = 64;
    let start = offset.saturating_sub(size / 4);
    let end = (offset + size + size / 4).min(source.len());
    let energy: Vec<f32> = source[start..end]
        .chunks_exact(BLOCK)
        .map(|samples| (samples.iter().map(|x| x * x).sum::<f32>() / BLOCK as f32).sqrt() + 1e-6)
        .collect();
    if energy.len() < 3 {
        return start;
    }
    let mut chosen = 0;
    let mut best = 0.0;
    for (index, pair) in energy.windows(2).enumerate() {
        let rise = pair[1] / pair[0];
        if rise > best {
            best = rise;
            chosen = index;
        }
    }
    let floor = energy[..=chosen]
        .iter()
        .copied()
        .fold(f32::INFINITY, f32::min);
    while chosen > 0 && (energy[chosen - 1] < energy[chosen] || energy[chosen] > 4.0 * floor) {
        chosen -= 1;
    }
    start + chosen * BLOCK
}

fn snap_onset(source: &[f32], position: usize) -> usize {
    let low = position.saturating_sub(256).max(1);
    let sign = |value: f32| value.partial_cmp(&0.0);
    if low >= position {
        return position;
    }
    source[low..=position]
        .windows(2)
        .rposition(|pair| sign(pair[0]) != sign(pair[1]))
        .map_or(position, |index| low + index + 1)
}

pub(super) fn fingerprints(audio: &[Vec<f32>]) -> [f64; 13] {
    const EDGES: [f64; 9] = [
        20.0,
        60.0,
        150.0,
        400.0,
        1000.0,
        2500.0,
        6000.0,
        12000.0,
        RATE / 2.0,
    ];
    const FLOOR: f64 = 1e-12;
    let mut features = [0.0; 13];
    if audio.is_empty() {
        return features;
    }
    let mono = mono(audio);
    let peak = mono.iter().map(|x| x.abs()).fold(0.0, f32::max);
    if peak < 1e-6 {
        return features;
    }
    let samples: Vec<f64> = mono
        .into_iter()
        .map(|s| f64::from(s) / f64::from(peak))
        .collect();
    let size = samples.len();
    let mut bins = fft_window(&samples, size, size);
    FftPlanner::new().plan_fft_forward(size).process(&mut bins);
    let spectrum: Vec<_> = bins[..=size / 2].iter().map(|bin| bin.norm()).collect();
    // Match rfftfreq's operation order when a bin falls on a band boundary.
    let hz = (size as f64 * RATE.recip()).recip();
    let mut energies = [0.0; 8];
    for (index, amplitude) in spectrum.iter().enumerate() {
        let frequency = index as f64 * hz;
        let boundary = EDGES.partition_point(|edge| *edge <= frequency);
        if boundary > 0 && boundary < EDGES.len() {
            energies[boundary - 1] += amplitude * amplitude;
        }
    }
    let total = energies.iter().sum::<f64>() + FLOOR;
    for (feature, energy) in features.iter_mut().zip(energies) {
        *feature = (energy / total + 1e-6).log10();
    }
    let count = spectrum.len() as f64;
    let geometric = (spectrum.iter().map(|bin| (bin + FLOOR).ln()).sum::<f64>() / count).exp();
    let arithmetic = spectrum.iter().sum::<f64>() / count;
    let (attack, decay) = envelope_times(&samples);
    let detected = (size > 4096)
        .then(|| pitch(&samples))
        .flatten()
        .filter(|pitch| pitch.confidence > 0.7);
    features[8] = (centroid(spectrum.iter().copied(), size) + 1.0).log10();
    features[9] = (attack + 1e-3).log10();
    features[10] = (decay + 1e-3).log10();
    features[11] = 4.0 * geometric / (arithmetic + FLOOR);
    features[12] = detected.map_or(-1.0, |pitch| (pitch.frequency / 55.0).log2());
    features
}
