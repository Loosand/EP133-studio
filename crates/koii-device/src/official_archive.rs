//! Read-only inspection of ZIP-based EP Sample Tool backups.

use crate::protocol::error;
use crate::{DeviceError, wav::archive_pcm};
use serde::Serialize;
use serde_json::Value;
use std::collections::{BTreeMap, BTreeSet};
use std::io::{Cursor, Read};
use zip::ZipArchive;

/// Bound the compressed archive and the total data decompressed during inspection.
pub const ARCHIVE_LIMIT: u64 = 288 * 1024 * 1024;
const WAV_LIMIT: u64 = 129 * 1024 * 1024;
const PROJECT_LIMIT: u64 = 16 * 1024 * 1024;
const META_LIMIT: u64 = 64 * 1024;

#[derive(Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum ArchiveKind {
    Project,
    System,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveSample {
    pub slot: u16,
    pub name: String,
    pub pcm_bytes: u32,
    pub crc32: u32,
    pub channels: u16,
    pub sample_rate: u32,
}

#[derive(Debug, Serialize)]
pub struct ArchiveProject {
    pub project: u16,
    pub bytes: u32,
    pub crc32: u32,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ArchiveSummary {
    pub kind: ArchiveKind,
    pub device: String,
    pub firmware: Option<String>,
    pub samples: Vec<ArchiveSample>,
    pub projects: Vec<ArchiveProject>,
}

fn archive_error(source: impl std::fmt::Display) -> DeviceError {
    error(format!("Invalid EP Sample Tool backup: {source}"))
}

fn safe_path(path: &str) -> bool {
    path.as_bytes().get(1) != Some(&b':')
        && path.split('/').all(|part| {
            !part.is_empty() && !matches!(part, "." | "..") && !part.contains(['\\', '\0'])
        })
}

fn numbers(value: &str, digits: usize, max: u16) -> Option<u16> {
    if value.len() != digits || !value.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    value.parse().ok().filter(|n| (1..=max).contains(n))
}

fn verify_tar(mut remaining: &[u8]) -> Result<(), DeviceError> {
    const BLOCK: usize = 512;
    if remaining.len() < 2 * BLOCK || !remaining.len().is_multiple_of(BLOCK) {
        return Err(error("project TAR has an invalid length"));
    }
    let mut paths = BTreeSet::new();
    while let Some(block) = remaining.get(..BLOCK) {
        if block.iter().all(|byte| *byte == 0) {
            break;
        }
        let header = tar::Header::from_byte_slice(block);
        let path = header.path_bytes();
        let path = std::str::from_utf8(&path)
            .map_err(|source| error(source.to_string()))?
            .trim_end_matches('/');
        let kind = header.entry_type();
        if !safe_path(path) || !(kind.is_file() || kind.is_dir()) || !paths.insert(path.to_owned())
        {
            return Err(error(format!(
                "unsafe or duplicate project TAR entry {path:?}"
            )));
        }
        let expected = header.cksum().map_err(|source| error(source.to_string()))?;
        let actual: u32 = block[..148]
            .iter()
            .chain(&block[156..])
            .map(|byte| u32::from(*byte))
            .sum::<u32>()
            + 8 * u32::from(b' ');
        if actual != expected {
            return Err(error(format!(
                "project TAR header checksum failed for {path}"
            )));
        }
        // The EP-133 leaves the size field unset for directory headers.
        let size = if kind.is_dir() && block[124..136].iter().all(|byte| matches!(*byte, 0 | b' '))
        {
            0
        } else {
            header
                .entry_size()
                .map_err(|source| error(source.to_string()))?
        };
        if size > (remaining.len() - BLOCK) as u64 || (kind.is_dir() && size != 0) {
            return Err(error(format!("invalid size for project TAR entry {path}")));
        }
        let padded = (size as usize).next_multiple_of(BLOCK);
        remaining = &remaining[BLOCK + padded..];
    }
    if remaining.len() < 2 * BLOCK || remaining.iter().any(|byte| *byte != 0) {
        return Err(error("project TAR is missing its end records"));
    }
    Ok(())
}

enum Member<'a> {
    Meta,
    Sample { slot: u16, name: &'a str },
    Project(u16),
}

impl Member<'_> {
    fn limit(&self) -> u64 {
        match self {
            Self::Meta => META_LIMIT,
            Self::Sample { .. } => WAV_LIMIT,
            Self::Project(_) => PROJECT_LIMIT,
        }
    }
}

fn member(path: &str) -> Option<Member<'_>> {
    if path == "meta.json" {
        return Some(Member::Meta);
    }
    if let Some(project) = path.strip_prefix("projects/P") {
        return Some(Member::Project(numbers(
            project.strip_suffix(".tar")?,
            2,
            9,
        )?));
    }
    let (slot, name) = path
        .strip_prefix("sounds/")?
        .strip_suffix(".wav")?
        .split_once(' ')?;
    (!name.is_empty() && !name.contains('/')).then_some(Member::Sample {
        slot: numbers(slot, 3, 999)?,
        name,
    })
}

/// Check the complete archive and report its logical projects and sample checksums.
pub fn inspect(bytes: &[u8]) -> Result<ArchiveSummary, DeviceError> {
    if bytes.len() as u64 > ARCHIVE_LIMIT {
        return Err(archive_error("archive exceeds the size limit"));
    }
    let mut zip = ZipArchive::new(Cursor::new(bytes)).map_err(archive_error)?;
    if zip.len() > 1012 || zip.has_duplicate_names() {
        return Err(archive_error("too many entries or duplicate archive paths"));
    }

    let mut meta = None;
    let mut samples = BTreeMap::new();
    let mut projects = BTreeMap::new();
    let mut total = 0;
    for index in 0..zip.len() {
        let mut entry = zip.by_index(index).map_err(archive_error)?;
        let raw = entry.name_raw();
        let name = std::str::from_utf8(raw).map_err(archive_error)?;
        let path = name.strip_prefix('/').unwrap_or(name);
        if entry.is_dir() && entry.size() == 0 && matches!(path, "sounds/" | "projects/") {
            continue;
        }
        if !safe_path(path) || !entry.is_file() {
            return Err(archive_error(format!("unsafe archive entry {name:?}")));
        }
        let path = path.to_owned();
        let item = member(&path)
            .ok_or_else(|| archive_error(format!("unexpected archive entry {path:?}")))?;
        let size = entry.size();
        if size > item.limit() || size > ARCHIVE_LIMIT - total {
            return Err(archive_error(format!("{path} exceeds the size limit")));
        }
        total += size;
        let crc = entry.crc32();
        let mut data = Vec::new();
        (&mut entry)
            .take(size + 1)
            .read_to_end(&mut data)
            .map_err(archive_error)?;
        if data.len() as u64 != size || crc32fast::hash(&data) != crc {
            return Err(archive_error(format!("{path} failed its ZIP checksum")));
        }

        let duplicated = match item {
            Member::Meta => meta
                .replace(serde_json::from_slice::<Value>(&data).map_err(archive_error)?)
                .is_some(),
            Member::Sample { slot, name } => {
                let (channels, sample_rate, pcm) = archive_pcm(&data)
                    .map_err(|source| archive_error(format!("{path}: {source}")))?;
                samples
                    .insert(
                        slot,
                        ArchiveSample {
                            slot,
                            name: name.to_owned(),
                            pcm_bytes: pcm.len() as u32,
                            crc32: crc32fast::hash(pcm),
                            channels,
                            sample_rate,
                        },
                    )
                    .is_some()
            }
            Member::Project(project) => {
                verify_tar(&data).map_err(|source| archive_error(format!("{path}: {source}")))?;
                projects
                    .insert(
                        project,
                        ArchiveProject {
                            project,
                            bytes: size as u32,
                            crc32: crc,
                        },
                    )
                    .is_some()
            }
        };
        if duplicated {
            return Err(archive_error(format!("duplicate logical entry {path}")));
        }
    }

    let meta = meta.ok_or_else(|| archive_error("missing meta.json"))?;
    if meta["pak_version"].as_u64() != Some(1) || meta["device_name"].as_str() != Some("EP-133") {
        return Err(archive_error("unsupported archive version or device model"));
    }
    let kind = match meta["pak_type"].as_str() {
        Some("project") if projects.len() == 1 => ArchiveKind::Project,
        Some("user") => ArchiveKind::System,
        _ => {
            return Err(archive_error(
                "the archive type and project count do not match",
            ));
        }
    };
    Ok(ArchiveSummary {
        kind,
        device: "EP-133".to_owned(),
        firmware: meta["device_version"].as_str().map(str::to_owned),
        samples: samples.into_values().collect(),
        projects: projects.into_values().collect(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{DEVICE_RATE, pcm_to_wav};
    use std::io::Write;
    use zip::{CompressionMethod, ZipWriter, write::SimpleFileOptions};

    fn archive(kind: &str, files: &[(&str, &[u8])]) -> Vec<u8> {
        let mut project = tar::Builder::new(Vec::new());
        let mut header = tar::Header::new_ustar();
        header.set_mode(0o644);
        header.set_size(1);
        project
            .append_data(&mut header, "settings", &[0][..])
            .unwrap();
        let mut directory = tar::Header::new_ustar();
        directory.set_path("pads").unwrap();
        directory.set_entry_type(tar::EntryType::Directory);
        directory.as_mut_bytes()[124..136].fill(0);
        directory.set_cksum();
        let mut project_bytes = directory.as_bytes().to_vec();
        project_bytes.extend(project.into_inner().unwrap());

        let mut zip = ZipWriter::new(Cursor::new(Vec::new()));
        let options = SimpleFileOptions::default().compression_method(CompressionMethod::Deflated);
        zip.start_file("/meta.json", options).unwrap();
        zip.write_all(
            serde_json::json!({
                "device_name": "EP-133", "pak_version": 1, "pak_type": kind
            })
            .to_string()
            .as_bytes(),
        )
        .unwrap();
        zip.start_file("/projects/P09.tar", options).unwrap();
        zip.write_all(&project_bytes).unwrap();
        for (path, data) in files {
            zip.start_file(path, options).unwrap();
            zip.write_all(data).unwrap();
        }
        zip.finish().unwrap().into_inner()
    }

    #[test]
    fn official_project_preserves_slot_and_pcm_crc() {
        let pcm = [1, 0, 3, 0];
        let wav = pcm_to_wav(&pcm, DEVICE_RATE, 1).unwrap();
        let result = inspect(&archive("project", &[("/sounds/988 Test.wav", &wav)])).unwrap();
        assert_eq!(result.kind, ArchiveKind::Project);
        assert_eq!(result.projects[0].project, 9);
        assert_eq!(result.samples[0].slot, 988);
        assert_eq!(result.samples[0].crc32, crc32fast::hash(&pcm));
    }

    #[test]
    fn official_user_backup_is_the_system_kind() {
        let result = inspect(&archive("user", &[])).unwrap();
        assert_eq!(result.kind, ArchiveKind::System);
    }

    #[test]
    fn different_archive_paths_cannot_define_the_same_slot() {
        let wav = pcm_to_wav(&[1, 0], DEVICE_RATE, 1).unwrap();
        let result = inspect(&archive(
            "project",
            &[
                ("/sounds/988 First.wav", &wav),
                ("/sounds/988 Second.wav", &wav),
            ],
        ))
        .unwrap_err();
        assert!(result.to_string().contains("duplicate logical entry"));
    }

    #[test]
    fn a_valid_zip_cannot_hide_a_truncated_wav() {
        let mut wav = pcm_to_wav(&[1, 0, 3, 0], DEVICE_RATE, 1).unwrap();
        wav.truncate(wav.len() - 2);
        let result = inspect(&archive("project", &[("/sounds/988 Test.wav", &wav)])).unwrap_err();
        assert!(result.to_string().contains("not complete 16-bit"));
    }
}
