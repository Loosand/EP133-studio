use super::{
    DEVICE_RATE, DeviceError, INIT_REQUEST, MetadataRead, SOUNDS_NODE, Sound, TIMEOUT, chunk_size,
    clean_sample_name, error, metadata_write, parse_stat, stat_request, validate_upload, word,
};
use serde_json::{Map, Value, json};
use std::time::Duration;

const WRITE_TIMEOUT: Duration = Duration::from_secs(15);

/// Which physical delay the host applies before sending a write request.
#[derive(Clone, Copy)]
pub enum UploadDelay {
    None,
    Page,
    Commit,
}

impl UploadDelay {
    /// Delays used by both EP-133 hardware transports.
    pub const fn duration(self) -> Duration {
        match self {
            Self::None => Duration::ZERO,
            Self::Page => Duration::from_millis(6),
            Self::Commit => Duration::from_millis(50),
        }
    }
}

pub struct UploadRequest {
    pub payload: Vec<u8>,
    pub timeout: Duration,
    pub delay: UploadDelay,
}

pub enum UploadUpdate {
    Continue,
    Opened,
    Writing { done: usize, total: usize },
    Complete(Sound),
}

enum Phase {
    Init,
    Open {
        chunk: usize,
    },
    Write {
        chunk: usize,
        offset: usize,
        page: u16,
    },
    End(u16),
    Reinitialize,
    SetMetadata,
    ReadMetadata(MetadataRead),
    Stat(Value),
    Done,
}

/// Shared PCM upload. The host controls port I/O, preflight, authorization, and slot ownership.
pub struct SoundUpload<P> {
    slot: u16,
    pcm: P,
    name: String,
    metadata: Vec<u8>,
    phase: Phase,
}

impl<P: AsRef<[u8]>> SoundUpload<P> {
    pub fn new(
        slot: u16,
        pcm: P,
        name: &str,
        channels: u16,
        settings: &Map<String, Value>,
    ) -> Result<Self, DeviceError> {
        validate_upload(slot, pcm.as_ref(), channels, settings)?;
        let name = clean_sample_name(name);
        let mut settings = settings.clone();
        settings.insert("samplerate".to_owned(), json!(DEVICE_RATE));
        settings.insert("channels".to_owned(), json!(channels));
        settings.insert("format".to_owned(), json!("s16"));
        settings.insert("name".to_owned(), json!(name));
        let metadata = metadata_write(slot, &settings)?;
        Ok(Self {
            slot,
            pcm,
            name,
            metadata,
            phase: Phase::Init,
        })
    }

    /// The host sends the request after its delay and hands the successful reply to `receive`.
    pub fn request(&self) -> Result<UploadRequest, DeviceError> {
        let mut delay = UploadDelay::None;
        let mut timeout = TIMEOUT;
        let payload = match &self.phase {
            Phase::Init => INIT_REQUEST.to_vec(),
            Phase::Open { .. } => {
                timeout = WRITE_TIMEOUT;
                let bytes = u32::try_from(self.pcm.as_ref().len())
                    .map_err(|_| error("the sound is too large"))?;
                let mut request = vec![0x02, 0x00, 5];
                request.extend(self.slot.to_be_bytes());
                request.extend(SOUNDS_NODE.to_be_bytes());
                request.extend(bytes.to_be_bytes());
                request.extend(format!("{:03}.pcm", self.slot).bytes());
                request.push(0);
                request
            }
            Phase::Write {
                chunk,
                offset,
                page,
            } => {
                timeout = WRITE_TIMEOUT;
                if *page != 0 {
                    delay = UploadDelay::Page;
                }
                let mut request = page_request(*page).to_vec();
                let pcm = self.pcm.as_ref();
                request.extend_from_slice(&pcm[*offset..(*offset + chunk).min(pcm.len())]);
                request
            }
            Phase::End(page) => {
                timeout = WRITE_TIMEOUT;
                if *page != 0 {
                    delay = UploadDelay::Page;
                }
                page_request(*page).to_vec()
            }
            Phase::Reinitialize => {
                delay = UploadDelay::Commit;
                INIT_REQUEST.to_vec()
            }
            Phase::SetMetadata => self.metadata.clone(),
            Phase::ReadMetadata(read) => read.request().to_vec(),
            Phase::Stat(_) => stat_request(self.slot).to_vec(),
            Phase::Done => return Err(error("the upload has already ended")),
        };
        Ok(UploadRequest {
            payload,
            timeout,
            delay,
        })
    }

    /// Update the transaction after an acknowledged request. An error ends the upload.
    pub fn receive(&mut self, reply: &[u8]) -> Result<UploadUpdate, DeviceError> {
        let total = self.pcm.as_ref().len();
        let (next, update) = match std::mem::replace(&mut self.phase, Phase::Done) {
            Phase::Init => {
                let chunk = put_payload_bytes(chunk_size(reply));
                if total.div_ceil(chunk) > usize::from(u16::MAX) {
                    return Err(error("the file exceeds the EP-133 write page limit"));
                }
                (Phase::Open { chunk }, UploadUpdate::Continue)
            }
            Phase::Open { chunk } => {
                if reply.len() >= 2 && word(reply) != self.slot {
                    return Err(error(format!(
                        "the device opened node {}, not {}; stopped",
                        word(reply),
                        self.slot
                    )));
                }
                let next = if total == 0 {
                    Phase::End(0)
                } else {
                    Phase::Write {
                        chunk,
                        offset: 0,
                        page: 0,
                    }
                };
                (next, UploadUpdate::Opened)
            }
            Phase::Write {
                chunk,
                offset,
                page,
            } => {
                let done = (offset + chunk).min(total);
                let page = page + 1;
                let next = if done == total {
                    Phase::End(page)
                } else {
                    Phase::Write {
                        chunk,
                        offset: done,
                        page,
                    }
                };
                (next, UploadUpdate::Writing { done, total })
            }
            Phase::End(_) => (Phase::Reinitialize, UploadUpdate::Continue),
            Phase::Reinitialize => (Phase::SetMetadata, UploadUpdate::Continue),
            Phase::SetMetadata => (
                Phase::ReadMetadata(MetadataRead::new(self.slot)),
                UploadUpdate::Continue,
            ),
            Phase::ReadMetadata(mut read) => {
                let next = match read.receive_page(reply)? {
                    Some(metadata) => Phase::Stat(metadata),
                    None => Phase::ReadMetadata(read),
                };
                (next, UploadUpdate::Continue)
            }
            Phase::Stat(metadata) => {
                let mut info = parse_stat(self.slot, reply)?;
                info.name.clone_from(&self.name);
                let sound = Sound::from_node(info, metadata);
                let crc_matches = sound.crc() == Some(crc32fast::hash(self.pcm.as_ref()));
                if sound.bytes as usize != total || !crc_matches {
                    return Err(error(format!(
                        "slot {} didn't store the sound intact (size {} of {}, checksum {})",
                        self.slot,
                        sound.bytes,
                        total,
                        if crc_matches { "matches" } else { "differs" }
                    )));
                }
                (Phase::Done, UploadUpdate::Complete(sound))
            }
            Phase::Done => return Err(error("the upload has already ended")),
        };
        self.phase = next;
        Ok(update)
    }
}

fn page_request(page: u16) -> [u8; 4] {
    let [hi, lo] = page.to_be_bytes();
    [0x02, 0x01, hi, lo]
}

fn put_payload_bytes(chunk: usize) -> usize {
    let budget = chunk.saturating_sub(6);
    if budget <= 11 {
        433
    } else {
        let available = budget - 12;
        (available - available / 8).max(1)
    }
}
