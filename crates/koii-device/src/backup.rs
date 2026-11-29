use crate::{DeviceError, DeviceFiles, Node, Sound, pcm_to_wav, wav_pcm_crc};
use chrono::Local;
use serde_json::{Value, json};
use std::collections::BTreeMap;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};

const MANIFEST: &str = "manifest.json";

#[derive(Clone, Debug)]
pub struct Progress {
    pub stage: &'static str,
    pub done: usize,
    pub total: usize,
    pub message: String,
    pub bytes_read: u64,
    pub reused: usize,
}

impl Progress {
    pub fn with_message(stage: &'static str, message: impl Into<String>) -> Self {
        Self {
            stage,
            done: 0,
            total: 0,
            message: message.into(),
            bytes_read: 0,
            reused: 0,
        }
    }
}

pub fn latest_backup(root: &Path) -> Option<PathBuf> {
    fs::read_dir(root)
        .ok()?
        .filter_map(Result::ok)
        .map(|entry| entry.path())
        .filter(|entry| {
            entry.is_dir()
                && manifest(entry).is_some_and(|value| value["complete"].as_bool() == Some(true))
        })
        .max()
}

fn manifest(folder: &Path) -> Option<Value> {
    serde_json::from_slice(&fs::read(folder.join(MANIFEST)).ok()?).ok()
}

trait Source {
    fn sounds(&self) -> Result<Vec<Sound>, DeviceError>;
    fn sound(&self, slot: u16) -> Result<(Vec<u8>, Sound), DeviceError>;
    fn projects(&self) -> Result<Vec<Node>, DeviceError>;
    fn project(&self, id: u16) -> Result<Vec<u8>, DeviceError>;
}

impl Source for DeviceFiles {
    fn sounds(&self) -> Result<Vec<Sound>, DeviceError> {
        self.list_sounds(true)
    }
    fn sound(&self, slot: u16) -> Result<(Vec<u8>, Sound), DeviceError> {
        self.read_sound(slot)
    }
    fn projects(&self) -> Result<Vec<Node>, DeviceError> {
        self.list_projects()
    }
    fn project(&self, id: u16) -> Result<Vec<u8>, DeviceError> {
        self.read_project(id).map(|(data, _)| data)
    }
}

pub fn backup_device(
    source: &DeviceFiles,
    root: &Path,
    cancel: &AtomicBool,
    report: impl FnMut(Progress),
) -> Result<(), DeviceError> {
    backup(source, root, cancel, report)
}

fn io_error(path: &Path, error: io::Error) -> DeviceError {
    DeviceError(format!("{}: {error}", path.display()))
}

fn create_folder(root: &Path, name: &str) -> Result<PathBuf, DeviceError> {
    fs::create_dir_all(root).map_err(|error| io_error(root, error))?;
    for number in 0u32.. {
        let folder = root.join(if number == 0 {
            name.to_owned()
        } else {
            format!("{name}-{number:03}")
        });
        match fs::create_dir(&folder) {
            Ok(()) => return Ok(folder),
            Err(error) if error.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(error) => return Err(io_error(&folder, error)),
        }
    }
    Err(DeviceError("couldn't create a backup directory".to_owned()))
}

fn write_manifest(folder: &Path, data: &Value) -> Result<(), DeviceError> {
    let path = folder.join(MANIFEST);
    let mut tmp =
        tempfile::NamedTempFile::new_in(folder).map_err(|error| io_error(folder, error))?;
    serde_json::to_writer_pretty(&mut tmp, data).map_err(|error| DeviceError(error.to_string()))?;
    tmp.as_file()
        .sync_all()
        .map_err(|error| io_error(&path, error))?;
    tmp.persist(&path)
        .map_err(|error| io_error(&path, error.error))?;
    Ok(())
}

fn safe_name(name: &str) -> String {
    let mut safe = String::new();
    let mut invalid = false;
    for ch in name.chars() {
        if ch.is_alphanumeric() || matches!(ch, '_' | '-' | ' ' | '.') {
            safe.push(ch);
            invalid = false;
        } else if !invalid {
            safe.push('_');
            invalid = true;
        }
    }
    let safe: String = safe.trim_matches([' ', '.']).chars().take(40).collect();
    if safe.is_empty() {
        "sound".to_owned()
    } else {
        safe
    }
}

fn reusable(previous: Option<&Path>) -> BTreeMap<u16, (u64, PathBuf)> {
    let Some(previous) = previous else {
        return BTreeMap::new();
    };
    manifest(previous)
        .into_iter()
        .flat_map(|value| value["sounds"].as_array().cloned().unwrap_or_default())
        .filter_map(|entry| {
            let slot = u16::try_from(entry["slot"].as_u64()?).ok()?;
            let crc = entry["crc"].as_u64()?;
            let file = entry["file"].as_str()?;
            let filename = Path::new(file).file_name()?.to_str()?;
            (filename == file).then(|| (slot, (crc, previous.join("sounds").join(filename))))
        })
        .collect()
}

pub fn backed_up_pcm(root: &Path, slot: u16) -> Option<(u32, Vec<u8>)> {
    let (stored_crc, path) = reusable(latest_backup(root).as_deref()).remove(&slot)?;
    let crc = u32::try_from(stored_crc).ok()?;
    let mut wav = fs::read(path).ok()?;
    let pcm = wav.get(44..)?;
    if wav.get(..4)? != b"RIFF" || wav.get(36..40)? != b"data" || crc32fast::hash(pcm) != crc {
        return None;
    }
    Some((crc, wav.split_off(44)))
}

fn backup(
    source: &impl Source,
    root: &Path,
    cancel: &AtomicBool,
    mut report: impl FnMut(Progress),
) -> Result<(), DeviceError> {
    let stamp = Local::now();
    let folder = create_folder(root, &stamp.format("%Y-%m-%d-%H%M%S").to_string())?;
    for name in ["sounds", "projects"] {
        let path = folder.join(name);
        fs::create_dir(&path).map_err(|error| io_error(&path, error))?;
    }
    let previous = reusable(latest_backup(root).as_deref());
    let mut manifest = json!({
        "format": 1, "device": "EP-133", "created": stamp.format("%Y-%m-%dT%H:%M:%S%z").to_string(),
        "complete": false, "sounds": [], "projects": [],
    });
    let mut sounds = Vec::new();
    let mut projects = Vec::new();
    write_manifest(&folder, &manifest)?;
    report(Progress::with_message(
        "listing",
        "listing the sample library",
    ));
    let info = source.sounds()?;
    let mut progress = Progress::with_message("sounds", "");
    progress.total = info.len();
    for sound in info {
        if cancel.load(Ordering::Acquire) {
            break;
        }
        let file = format!("{:03} {}.wav", sound.slot, safe_name(&sound.name));
        let path = folder.join("sounds").join(&file);
        let reused = previous.get(&sound.slot).is_some_and(|(crc, earlier)| {
            let Some(expected) = sound.crc().filter(|value| u64::from(*value) == *crc) else {
                return false;
            };
            fs::read(earlier).ok().is_some_and(|wav| {
                wav_pcm_crc(&wav, sound.bytes).ok() == Some(expected)
                    && fs::write(&path, wav).is_ok()
            })
        });
        let sound = if reused {
            progress.reused += 1;
            sound
        } else {
            let (pcm, sound) = source.sound(sound.slot).map_err(|error| {
                DeviceError(format!("backup sample slot {}: {error}", sound.slot))
            })?;
            let wav = pcm_to_wav(&pcm, sound.sample_rate(), sound.channels())?;
            fs::write(&path, wav).map_err(|error| io_error(&path, error))?;
            progress.bytes_read += pcm.len() as u64;
            sound
        };
        sounds.push(json!({
            "slot": sound.slot, "name": sound.name, "file": file, "bytes": sound.bytes,
            "crc": sound.crc(), "metadata": sound.metadata,
        }));
        progress.done = sounds.len();
        progress.message = format!("{:03} {}", sound.slot, sound.name);
        report(progress.clone());
        if progress.done.is_multiple_of(25) {
            manifest["sounds"] = json!(sounds);
            write_manifest(&folder, &manifest)?;
        }
    }
    let sound_count = progress.total;
    if !cancel.load(Ordering::Acquire) {
        let info = source.projects()?;
        progress.stage = "projects";
        progress.total = info.len();
        for project in info {
            if cancel.load(Ordering::Acquire) {
                break;
            }
            let data = source.project(project.id).map_err(|error| {
                DeviceError(format!("backup project node {}: {error}", project.id))
            })?;
            let name = if project.name.is_empty() {
                project.id.to_string()
            } else {
                project.name.clone()
            };
            let file = format!("{}.tar", safe_name(&name));
            let path = folder.join("projects").join(&file);
            fs::write(&path, &data).map_err(|error| io_error(&path, error))?;
            projects.push(json!({
                "id": project.id, "name": project.name, "file": file, "bytes": data.len(), "crc": crc32fast::hash(&data),
            }));
            progress.done = projects.len();
            progress.message = format!("project {}", project.name);
            progress.bytes_read += data.len() as u64;
            report(progress.clone());
        }
    }
    let complete = !cancel.load(Ordering::Acquire);
    manifest["complete"] = json!(complete);
    manifest["sounds"] = json!(sounds);
    manifest["projects"] = json!(projects);
    write_manifest(&folder, &manifest)?;
    progress.stage = if complete { "done" } else { "cancelled" };
    progress.done = sounds.len();
    progress.total = sound_count;
    progress.message = if !complete && sounds.len() < sound_count {
        "backup cancelled; it isn't complete".to_owned()
    } else {
        format!(
            "{} sounds and {} projects in {}",
            sounds.len(),
            projects.len(),
            folder.display()
        )
    };
    report(progress);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::AtomicUsize;

    struct Fake(AtomicUsize);

    impl Source for Fake {
        fn sounds(&self) -> Result<Vec<Sound>, DeviceError> {
            Ok(vec![self.make_sound()])
        }

        fn sound(&self, _: u16) -> Result<(Vec<u8>, Sound), DeviceError> {
            self.0.fetch_add(1, Ordering::SeqCst);
            Ok((vec![1, 2], self.make_sound()))
        }

        fn projects(&self) -> Result<Vec<Node>, DeviceError> {
            Ok(vec![Node {
                id: 2001,
                name: "first song".to_owned(),
                bytes: 3,
                flags: 0,
            }])
        }

        fn project(&self, _: u16) -> Result<Vec<u8>, DeviceError> {
            Ok(vec![3, 4, 5])
        }
    }

    impl Fake {
        fn make_sound(&self) -> Sound {
            Sound {
                slot: 7,
                name: "kick".to_owned(),
                bytes: 2,
                metadata: json!({"crc": crc32fast::hash(&[1, 2])}),
            }
        }
    }

    #[test]
    fn complete_backup_is_reusable_and_preserves_manifest_format() {
        let fake = Fake(AtomicUsize::new(0));
        let home = tempfile::tempdir().unwrap();
        let cancel = AtomicBool::new(false);
        backup(&fake, home.path(), &cancel, |_| ()).unwrap();
        let folder = latest_backup(home.path()).unwrap();
        let data = manifest(&folder).unwrap();
        assert_eq!(data["format"], 1);
        assert_eq!(data["sounds"][0]["slot"], 7);
        assert!(folder.join("sounds/007 kick.wav").is_file());
        assert!(folder.join("projects/first song.tar").is_file());
        backup(&fake, home.path(), &cancel, |_| ()).unwrap();
        assert_eq!(fake.0.load(Ordering::SeqCst), 1);
    }

    #[test]
    fn preview_and_backup_reject_a_corrupted_cached_sample() {
        let home = tempfile::tempdir().unwrap();
        let fake = Fake(AtomicUsize::new(0));
        backup(&fake, home.path(), &AtomicBool::new(false), |_| ()).unwrap();
        let crc = crc32fast::hash(&[1, 2]);
        assert_eq!(backed_up_pcm(home.path(), 7), Some((crc, vec![1, 2])));
        let folder = latest_backup(home.path()).unwrap();
        let path = folder.join("sounds/007 kick.wav");
        let mut wav = fs::read(&path).unwrap();
        wav[44] = 0;
        fs::write(path, wav).unwrap();
        assert_eq!(backed_up_pcm(home.path(), 7), None);

        backup(&fake, home.path(), &AtomicBool::new(false), |_| ()).unwrap();
        assert_eq!(fake.0.load(Ordering::SeqCst), 2);
        assert_eq!(backed_up_pcm(home.path(), 7), Some((crc, vec![1, 2])));
    }

    #[test]
    fn a_cancelled_backup_cannot_be_used_as_complete() {
        let fake = Fake(AtomicUsize::new(0));
        let home = tempfile::tempdir().unwrap();
        let cancel = AtomicBool::new(false);
        backup(&fake, home.path(), &cancel, |progress| {
            if progress.stage == "listing" {
                cancel.store(true, Ordering::Release);
            }
        })
        .unwrap();
        assert!(latest_backup(home.path()).is_none());
        assert_eq!(fake.0.load(Ordering::SeqCst), 0);
    }
}
