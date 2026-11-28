use crate::{design, json_file, LibraryError};
use indexmap::IndexMap;
use serde_json::{json, Value};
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
