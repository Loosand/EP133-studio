use crate::{design, json_file, LibraryError, SourceIndex};
use chrono::Local;
use indexmap::IndexMap;
use serde_json::{json, Value};
use std::path::{Path, PathBuf};

type Entries = IndexMap<String, Value>;

/// The Python-compatible v1 design file and its associated source index.
pub struct DesignStore {
    path: PathBuf,
    sources: SourceIndex,
}

impl DesignStore {
    pub fn new(home: &Path) -> Self {
        Self {
            path: home.join("designs.json"),
            sources: SourceIndex::new(home),
        }
    }

    pub fn save(&self, design: &Value, name: Option<&str>) -> Result<String, LibraryError> {
        self.save_with_slot(design, name, None)
    }

    /// Save a rendered design and give it exclusive ownership of the saved slot reference.
    pub fn save_uploaded(&self, design: &Value, slot: u16) -> Result<String, LibraryError> {
        self.save_with_slot(design, None, Some(slot))
    }

    fn save_with_slot(
        &self,
        design: &Value,
        name: Option<&str>,
        slot: Option<u16>,
    ) -> Result<String, LibraryError> {
        let mut checked = design::validate(design)?;
        let input = name
            .filter(|name| !name.is_empty())
            .unwrap_or_else(|| checked["name"].as_str().unwrap_or_default());
        let key = design_key(input)?;
        checked["name"] = json!(&key);
        json_file::update(
            &self.path,
            ".designs.lock",
            json_file::read_or_default,
            |entries: &mut Entries| {
                if let Some(slot) = slot {
                    remove_slot(entries, slot);
                }
                let mut slots = entries
                    .get(&key)
                    .and_then(|entry| entry["slots"].as_array())
                    .cloned()
                    .unwrap_or_default();
                if let Some(slot) = slot {
                    slots.push(json!(slot));
                    slots.sort_by_key(|value| value.as_u64());
                    slots.dedup();
                }
                let saved = Local::now().format("%Y-%m-%dT%H:%M:%S").to_string();
                entries.insert(
                    key.clone(),
                    json!({"design": checked, "slots": slots, "saved": saved}),
                );
                entries.sort_keys();
                Ok(())
            },
        )?;
        Ok(key)
    }

    pub fn get(&self, name: &str) -> Result<Value, LibraryError> {
        let entries: Entries = json_file::read_or_default(&self.path)?;
        entries
            .get(&design_key(name)?)
            .and_then(|entry| entry.get("design"))
            .cloned()
            .ok_or_else(|| missing(name))
    }

    pub fn delete(&self, name: &str) -> Result<(), LibraryError> {
        let key = design_key(name)?;
        json_file::update(
            &self.path,
            ".designs.lock",
            json_file::read_or_default,
            |entries: &mut Entries| {
                entries.shift_remove(&key).ok_or_else(|| missing(name))?;
                entries.sort_keys();
                Ok(())
            },
        )?;
        Ok(())
    }

    pub fn slots_of(&self, name: &str) -> Result<Vec<u16>, LibraryError> {
        let entries: Entries = json_file::read_or_default(&self.path)?;
        let key = design_key(name)?;
        Ok(entries
            .get(&key)
            .and_then(|entry| entry["slots"].as_array())
            .into_iter()
            .flatten()
            .filter_map(|value| value.as_u64().and_then(|slot| u16::try_from(slot).ok()))
            .collect())
    }

    pub fn unlink_slot(&self, slot: u16) -> Result<(), LibraryError> {
        json_file::update(
            &self.path,
            ".designs.lock",
            json_file::read_or_default,
            |entries: &mut Entries| {
                remove_slot(entries, slot);
                Ok(())
            },
        )?;
        Ok(())
    }

    pub fn for_slot(&self, slot: u16) -> Result<Option<Value>, LibraryError> {
        let entries: Entries = json_file::read_or_default(&self.path)?;
        let slot = json!(slot);
        Ok(entries.into_values().find_map(|mut entry| {
            let slots = entry["slots"].as_array()?;
            if slots.contains(&slot) {
                entry.as_object_mut()?.remove("design")
            } else {
                None
            }
        }))
    }

    pub fn listing(&self) -> Result<Value, LibraryError> {
        let entries: Entries = json_file::read_or_default(&self.path)?;
        let mut designs: Vec<_> = entries
            .into_iter()
            .map(|(name, entry)| {
                json!({
                    "name": name,
                    "slots": entry.get("slots").cloned().unwrap_or_else(|| json!([])),
                    "saved": entry["saved"],
                    "notes": entry["design"].get("notes").cloned().unwrap_or_else(|| json!("")),
                })
            })
            .collect();
        designs.sort_by(|left, right| date(right, "saved").cmp(date(left, "saved")));

        let sources = self.sources.listing()?;
        Ok(json!({"designs": designs, "sources": sources}))
    }
}

fn remove_slot(entries: &mut Entries, slot: u16) {
    for entry in entries.values_mut() {
        if let Some(slots) = entry["slots"].as_array_mut() {
            slots.retain(|value| value != &json!(slot));
        }
    }
}

fn date<'a>(value: &'a Value, key: &str) -> &'a str {
    value[key].as_str().unwrap_or_default()
}

fn design_key(name: &str) -> Result<String, LibraryError> {
    let lower = name.to_lowercase();
    let key = lower.split_whitespace().collect::<Vec<_>>().join(" ");
    if key.len() <= 40
        && key
            .as_bytes()
            .first()
            .is_some_and(u8::is_ascii_alphanumeric)
        && key
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || b" _.-".contains(&byte))
    {
        Ok(key)
    } else {
        Err(design::invalid(format!(
            "'{name}' can't be a design name: use letters, numbers, spaces, '-', '_' or '.' (max 40)"
        )))
    }
}

fn missing(name: &str) -> LibraryError {
    design::invalid(format!("no saved design '{name}'"))
}
