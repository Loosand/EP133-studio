//! EP-133 file protocol and PCM conversion.

#[cfg(feature = "native")]
mod backup;
#[cfg(feature = "native")]
mod files;
pub mod official_archive;
pub mod protocol;
mod wav;

#[cfg(feature = "native")]
pub use backup::{Progress, backed_up_pcm, backup_device, latest_backup};
#[cfg(feature = "native")]
pub use files::{DeviceFiles, DeviceSession, DeviceWire, UploadProgress};
pub use protocol::{
    DEVICE_RATE, DeviceError, Node, PROJECTS_NODE, Sound, clean_sample_name, metadata_event,
    validate_upload,
};
pub use wav::{DecodedWav, Pcm, decode_wav, pcm_to_wav, wav_for_device, wav_pcm_crc};
