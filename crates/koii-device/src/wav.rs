use crate::{DEVICE_RATE, DeviceError};
use std::f64::consts::PI;

const LOBES: f64 = 8.0;
const PCM_GUID: [u8; 16] = [
    1, 0, 0, 0, 0, 0, 0x10, 0, 0x80, 0, 0, 0xaa, 0, 0x38, 0x9b, 0x71,
];

/// PCM or float WAV samples, kept at the file's original rate and channel count.
pub struct DecodedWav {
    pub channels: Vec<Vec<f32>>,
    pub sample_rate: u32,
}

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
    bits: u16,
    width: usize,
    float: bool,
    data: &'a [u8],
    complete: bool,
}

fn read_wave(bytes: &[u8], allow_float: bool) -> Result<Wave<'_>, DeviceError> {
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
            let mut tag = word(data);
            if tag == 0xfffe {
                if let Some(guid) = data.get(24..40).filter(|guid| guid[2..] == PCM_GUID[2..]) {
                    tag = word(guid);
                }
            }
            let float = tag == 3 && allow_float;
            if tag != 1 && !float {
                return Err(invalid(if allow_float {
                    "WAV must contain uncompressed integer PCM or IEEE float audio"
                } else {
                    "WAV must contain uncompressed integer PCM"
                }));
            }
            let channels = word(&data[2..4]);
            let rate = integer(&data[4..8]);
            let bits = word(&data[14..16]);
            let width = usize::from(bits.div_ceil(8));
            let valid_width = if float {
                matches!(bits, 32 | 64)
            } else {
                (1..=4).contains(&width)
            };
            if !valid_width || channels == 0 || rate == 0 {
                return Err(invalid(
                    "WAV has an invalid channel count, rate or PCM width",
                ));
            }
            format = Some((channels, rate, bits, width, float));
        } else if id == b"data" {
            let (channels, rate, bits, width, float) =
                format.ok_or_else(|| invalid("WAV data precedes its format"))?;
            return Ok(Wave {
                channels,
                rate,
                bits,
                width,
                float,
                data,
                complete: data.len() == size,
            });
        }
        chunks = chunks
            .get(size.saturating_add(size % 2)..)
            .unwrap_or_default();
    }
    Err(invalid("WAV is missing its PCM data"))
}

pub(crate) fn archive_pcm(bytes: &[u8]) -> Result<(u16, u32, &[u8]), DeviceError> {
    let wave = read_wave(bytes, false)?;
    if u64::from(integer(&bytes[4..8])) + 8 != bytes.len() as u64
        || !wave.complete
        || wave.bits != 16
        || !matches!(wave.channels, 1 | 2)
        || wave.data.is_empty()
        || !wave.data.len().is_multiple_of(usize::from(wave.channels) * 2)
    {
        return Err(invalid("archive WAV is not complete 16-bit mono or stereo PCM"));
    }
    Ok((wave.channels, wave.rate, wave.data))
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

/// Decode WAV samples without changing their rate, levels or channel layout.
pub fn decode_wav(bytes: &[u8]) -> Result<DecodedWav, DeviceError> {
    let wave = read_wave(bytes, true)?;
    let count = usize::from(wave.channels);
    let frames = wave.data.chunks_exact(count * wave.width);
    let mut channels: Vec<Vec<f32>> = (0..count)
        .map(|_| Vec::with_capacity(frames.len()))
        .collect();
    for frame in frames {
        for (samples, bytes) in channels.iter_mut().zip(frame.chunks_exact(wave.width)) {
            let sample = if wave.float {
                match *bytes {
                    [a, b, c, d] => f32::from_le_bytes([a, b, c, d]),
                    [a, b, c, d, e, f, g, h] => f64::from_le_bytes([a, b, c, d, e, f, g, h]) as f32,
                    _ => unreachable!("the float WAV format has a validated sample width"),
                }
            } else {
                decode(bytes) as f32
            };
            samples.push(sample);
        }
    }
    Ok(DecodedWav {
        channels,
        sample_rate: wave.rate,
    })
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
    let wave = read_wave(bytes, false)?;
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

/// Verify the PCM data of a stored 16-bit WAV without resampling.
pub fn wav_pcm_crc(bytes: &[u8], expected_bytes: u32) -> Result<u32, DeviceError> {
    let wave = read_wave(bytes, false)?;
    if wave.width != 2 || wave.data.len() != expected_bytes as usize {
        return Err(invalid("backup WAV does not match its PCM size or format"));
    }
    Ok(crc32fast::hash(wave.data))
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
        let wave = read_wave(&wav, false).unwrap();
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
