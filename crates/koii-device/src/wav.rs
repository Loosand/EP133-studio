use crate::{DeviceError, DEVICE_RATE};
use std::f64::consts::PI;

const LOBES: f64 = 8.0;
const PCM_GUID: [u8; 16] = [
    1, 0, 0, 0, 0, 0, 0x10, 0, 0x80, 0, 0, 0xaa, 0, 0x38, 0x9b, 0x71,
];

#[derive(Debug, Eq, PartialEq)]
pub struct Pcm {
    pub bytes: Vec<u8>,
    pub channels: u16,
    pub sample_rate: u32,
}

impl Pcm {
    pub fn seconds(&self) -> f64 {
        self.bytes.len() as f64 / (2.0 * f64::from(self.channels) * f64::from(self.sample_rate))
    }
}

fn word(bytes: &[u8]) -> u16 {
    u16::from_le_bytes([bytes[0], bytes[1]])
}

fn integer(bytes: &[u8]) -> u32 {
    u32::from_le_bytes([bytes[0], bytes[1], bytes[2], bytes[3]])
}

fn invalid(message: &str) -> DeviceError {
    DeviceError(message.to_owned())
}

struct Wave<'a> {
    channels: u16,
    rate: u32,
    width: usize,
    data: &'a [u8],
}

fn read_wave(bytes: &[u8]) -> Result<Wave<'_>, DeviceError> {
    if bytes.len() < 12 || &bytes[..4] != b"RIFF" || &bytes[8..12] != b"WAVE" {
        return Err(invalid("file does not start with RIFF/WAVE"));
    }
    let end = (integer(&bytes[4..8]) as usize)
        .saturating_add(8)
        .min(bytes.len());
    let mut chunks = bytes.get(12..end).unwrap_or_default();
    let mut format = None;
    while chunks.len() >= 8 {
        let id = &chunks[..4];
        let size = integer(&chunks[4..8]) as usize;
        chunks = &chunks[8..];
        let data = &chunks[..size.min(chunks.len())];
        if id == b"fmt " {
            if data.len() < 16 {
                return Err(invalid("WAV is missing its PCM format"));
            }
            let tag = word(data);
            if tag != 1 && !(tag == 0xfffe && data.get(24..40) == Some(&PCM_GUID)) {
                return Err(invalid("WAV must contain uncompressed integer PCM"));
            }
            let channels = word(&data[2..4]);
            let rate = integer(&data[4..8]);
            let width = usize::from(word(&data[14..16]).div_ceil(8));
            if !(1..=4).contains(&width) || channels == 0 || rate == 0 {
                return Err(invalid(
                    "WAV has an invalid channel count, rate or PCM width",
                ));
            }
            format = Some((channels, rate, width));
        } else if id == b"data" {
            let (channels, rate, width) =
                format.ok_or_else(|| invalid("WAV data precedes its format"))?;
            return Ok(Wave {
                channels,
                rate,
                width,
                data,
            });
        }
        chunks = chunks
            .get(size.saturating_add(size % 2)..)
            .unwrap_or_default();
    }
    Err(invalid("WAV is missing its PCM data"))
}

fn decode(bytes: &[u8]) -> f64 {
    match *bytes {
        [value] => (f64::from(value) - 128.0) / 128.0,
        [lo, hi] => f64::from(i16::from_le_bytes([lo, hi])) / 32768.0,
        [a, b, c] => f64::from(i32::from_le_bytes([0, a, b, c])) / 2147483648.0,
        [a, b, c, d] => f64::from(i32::from_le_bytes([a, b, c, d])) / 2147483648.0,
        _ => 0.0,
    }
}

fn resample(samples: Vec<f64>, rate: u32) -> Result<Vec<f64>, DeviceError> {
    if rate == DEVICE_RATE || samples.is_empty() {
        return Ok(samples);
    }
    let ratio = f64::from(DEVICE_RATE) / f64::from(rate);
    let cutoff = ratio.min(1.0);
    let count = (samples.len() as f64 * ratio) as usize;
    let half = LOBES / cutoff;
    let mut output = Vec::new();
    output
        .try_reserve_exact(count)
        .map_err(|_| invalid("WAV is too large to convert"))?;
    for index in 0..count {
        let center = index as f64 / ratio;
        let start = ((center - half).floor() as isize + 1).max(0) as usize;
        let end = (((center + half).floor() as usize) + 1).min(samples.len());
        let mut total = 0.0;
        let mut weights = 0.0;
        for (offset, sample) in samples[start..end].iter().enumerate() {
            let delta = ((start + offset) as f64 - center) * cutoff;
            let weight = if delta == 0.0 {
                1.0
            } else if delta.abs() >= LOBES {
                continue;
            } else {
                let angle = PI * delta;
                angle.sin() / angle * (angle / LOBES).sin() / (angle / LOBES)
            };
            total += sample * weight;
            weights += weight;
        }
        output.push(if weights == 0.0 { 0.0 } else { total / weights });
    }
    Ok(output)
}

/// Convert an integer PCM WAV to the EP-133's 16-bit little-endian format.
pub fn wav_for_device(bytes: &[u8], keep_stereo: bool) -> Result<Pcm, DeviceError> {
    let wave = read_wave(bytes)?;
    let input_channels = usize::from(wave.channels);
    let keep_stereo = keep_stereo && input_channels == 2;
    let channels = if keep_stereo { 2 } else { 1 };
    let frames = wave.data.chunks_exact(input_channels * wave.width);
    let mut left = Vec::with_capacity(frames.len());
    let mut right = Vec::new();
    if keep_stereo {
        right.reserve_exact(frames.len());
    }
    for frame in frames {
        if keep_stereo {
            left.push(decode(&frame[..wave.width]));
            right.push(decode(&frame[wave.width..]));
        } else {
            left.push(
                frame.chunks_exact(wave.width).map(decode).sum::<f64>() / input_channels as f64,
            );
        }
    }
    let left = resample(left, wave.rate)?;
    let right = resample(right, wave.rate)?;
    let mut bytes = Vec::with_capacity(left.len() * usize::from(channels) * 2);
    let sample =
        |value: f64| ((value.clamp(-1.0, 1.0) * 32767.0).round_ties_even() as i16).to_le_bytes();
    for (index, &value) in left.iter().enumerate() {
        bytes.extend_from_slice(&sample(value));
        if keep_stereo {
            bytes.extend_from_slice(&sample(right[index]));
        }
    }
    Ok(Pcm {
        bytes,
        channels,
        sample_rate: DEVICE_RATE,
    })
}

/// Encode a WAV download with complete 16-bit frames, matching Python's wave module.
pub fn pcm_to_wav(pcm: &[u8], rate: u32, channels: u16) -> Result<Vec<u8>, DeviceError> {
    let frame_bytes = channels
        .checked_mul(2)
        .filter(|n| *n != 0)
        .ok_or_else(|| invalid("invalid PCM channel count"))?;
    let byte_rate = rate
        .checked_mul(u32::from(frame_bytes))
        .filter(|n| *n != 0)
        .ok_or_else(|| invalid("invalid PCM sample rate"))?;
    let len = pcm.len() - pcm.len() % usize::from(frame_bytes);
    let data_len = u32::try_from(len)
        .ok()
        .filter(|size| *size <= u32::MAX - 36)
        .ok_or_else(|| invalid("PCM is too large for a WAV file"))?;
    let mut output = Vec::with_capacity(len + 44);
    output.extend_from_slice(b"RIFF");
    output.extend_from_slice(&(36 + data_len).to_le_bytes());
    output.extend_from_slice(b"WAVEfmt ");
    output.extend_from_slice(&16u32.to_le_bytes());
    output.extend_from_slice(&1u16.to_le_bytes());
    output.extend_from_slice(&channels.to_le_bytes());
    output.extend_from_slice(&rate.to_le_bytes());
    output.extend_from_slice(&byte_rate.to_le_bytes());
    output.extend_from_slice(&frame_bytes.to_le_bytes());
    output.extend_from_slice(&16u16.to_le_bytes());
    output.extend_from_slice(b"data");
    output.extend_from_slice(&data_len.to_le_bytes());
    output.extend_from_slice(&pcm[..len]);
    Ok(output)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pcm_download_keeps_complete_frames() {
        let wav = pcm_to_wav(&[1, 2, 3, 4, 5], DEVICE_RATE, 2).unwrap();
        let wave = read_wave(&wav).unwrap();
        assert_eq!((wave.rate, wave.channels, wave.width), (DEVICE_RATE, 2, 2));
        assert_eq!(wave.data, [1, 2, 3, 4]);
    }

    #[test]
    fn wave_conversion_mixes_channels_or_preserves_stereo() {
        let wav = pcm_to_wav(&[0, 0x40, 0, 0xc0], DEVICE_RATE, 2).unwrap();
        let stereo = wav_for_device(&wav, true).unwrap();
        assert_eq!(stereo.channels, 2);
        assert_eq!(stereo.bytes, [0, 0x40, 0, 0xc0]);
        assert_eq!(wav_for_device(&wav, false).unwrap().bytes, [0, 0]);
    }
}
