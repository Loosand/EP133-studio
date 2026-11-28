use crate::{design, json_file, LibraryError};
use chrono::Local;
use indexmap::IndexMap;
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::fs;
use std::io::{self, Write};
use std::path::{Path, PathBuf};

/// The index shared with Python's recordings, imported files, edits and slices.
pub struct SourceIndex(PathBuf);

impl SourceIndex {
    pub fn new(home: &Path) -> Self {
        Self(home.join("sources").join("index.json"))
    }

    pub fn info(&self, id: &str) -> Result<Value, LibraryError> {
        let mut entries = self.entries()?;
        let entry = entries
            .shift_remove(id)
            .ok_or_else(|| design::invalid(format!("no source '{id}'")))?;
        Ok(with_id(id, entry))
    }

    pub fn listing(&self) -> Result<Vec<Value>, LibraryError> {
        let mut items: Vec<_> = self
            .entries()?
            .into_iter()
            .map(|(id, entry)| with_id(&id, entry))
            .collect();
        items.sort_by(|left, right| {
            right["created"]
                .as_str()
                .unwrap_or_default()
                .cmp(left["created"].as_str().unwrap_or_default())
        });
        Ok(items)
    }

    /// Save audio first and then publish its index entry under the writer lock.
    pub fn store_wav(&self, wav: &[u8], mut metadata: Value) -> Result<Value, LibraryError> {
        let id: String = Sha256::digest(wav)
            .iter()
            .take(5)
            .map(|byte| format!("{byte:02x}"))
            .collect();
        metadata["created"] = json!(Local::now().format("%Y-%m-%dT%H:%M:%S").to_string());
        let path = self.wav_path(&id)?;
        json_file::update(
            &self.0,
            ".sources.lock",
            json_file::read_or_default,
            |entries: &mut IndexMap<String, Value>| {
                let mut temp =
                    tempfile::NamedTempFile::new_in(path.parent().unwrap_or(Path::new(".")))
                        .map_err(|error| LibraryError::io(&path, error))?;
                temp.write_all(wav)
                    .and_then(|()| temp.as_file().sync_all())
                    .map_err(|error| LibraryError::io(&path, error))?;
                temp.persist(&path)
                    .map_err(|error| LibraryError::io(&path, error.error))?;
                entries.insert(id.clone(), metadata.clone());
                Ok(())
            },
        )?;
        Ok(with_id(&id, metadata))
    }

    pub fn rename(&self, id: &str, name: &str) -> Result<Value, LibraryError> {
        let (_, entry) = json_file::update(
            &self.0,
            ".sources.lock",
            json_file::read_or_default,
            |entries: &mut IndexMap<String, Value>| {
                let entry = entries
                    .get_mut(id)
                    .ok_or_else(|| design::invalid(format!("no source '{id}'")))?;
                entry["name"] = json!(name.chars().take(40).collect::<String>());
                Ok(entry.clone())
            },
        )?;
        Ok(with_id(id, entry))
    }

    pub fn delete(&self, id: &str) -> Result<(), LibraryError> {
        let path = self.wav_path(id)?;
        json_file::update_and_then(
            &self.0,
            ".sources.lock",
            json_file::read_or_default,
            |entries: &mut IndexMap<String, Value>| {
                entries
                    .shift_remove(id)
                    .ok_or_else(|| design::invalid(format!("no source '{id}'")))
                    .map(|_| ())
            },
            |_| match fs::remove_file(&path) {
                Ok(()) => Ok(()),
                Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(()),
                Err(error) => Err(LibraryError::io(&path, error)),
            },
        )?;
        Ok(())
    }

    pub fn wav_path(&self, id: &str) -> Result<PathBuf, LibraryError> {
        if Path::new(id).file_name().and_then(|name| name.to_str()) != Some(id) {
            return Err(design::invalid(format!("no source '{id}'")));
        }
        Ok(self.0.with_file_name(format!("{id}.wav")))
    }

    fn entries(&self) -> Result<IndexMap<String, Value>, LibraryError> {
        json_file::read_or_default(&self.0)
    }
}

fn with_id(id: &str, mut entry: Value) -> Value {
    if let Some(metadata) = entry.as_object_mut() {
        metadata.entry("id").or_insert_with(|| json!(id));
        entry
    } else {
        json!({"id": id})
    }
}
