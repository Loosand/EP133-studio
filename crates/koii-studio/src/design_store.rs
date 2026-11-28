use crate::{design, json_file, LibraryError};
use chrono::Local;
use indexmap::IndexMap;
use serde_json::{json, Value};
use std::path::{Path, PathBuf};

type Entries = IndexMap<String, Value>;

/// The Python-compatible v1 design file and its associated source index.
pub struct DesignStore {
    path: PathBuf,
    sources: PathBuf,
}

impl DesignStore {
    pub fn new(home: &Path) -> Self {
        Self {
            path: home.join("designs.json"),
            sources: home.join("sources").join("index.json"),
        }
    }

    pub fn save(&self, design: &Value, name: Option<&str>) -> Result<String, LibraryError> {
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
                let slots = entries
                    .get(&key)
                    .and_then(|entry| entry.get("slots"))
                    .cloned()
                    .unwrap_or_else(|| json!([]));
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

        let entries: Entries = json_file::read_or_default(&self.sources)?;
        let mut sources: Vec<_> = entries
            .into_iter()
            .map(|(id, entry)| {
                let mut entry = entry.as_object().cloned().unwrap_or_default();
                entry.entry("id").or_insert_with(|| json!(id));
                entry
            })
            .collect();
        sources.sort_by(|left, right| {
            right
                .get("created")
                .and_then(Value::as_str)
                .unwrap_or_default()
                .cmp(
                    left.get("created")
                        .and_then(Value::as_str)
                        .unwrap_or_default(),
                )
        });
        Ok(json!({"designs": designs, "sources": sources}))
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
