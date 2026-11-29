//! Project and pad addressing in the EP-133 file protocol.

use super::{DeviceError, error};
use serde_json::{Map, Value, json};

pub const GROUPS: &str = "ABCD";
pub const KEYS: [(&str, u16); 12] = [
    (".", 10),
    ("0", 11),
    ("Enter", 12),
    ("1", 7),
    ("2", 8),
    ("3", 9),
    ("4", 4),
    ("5", 5),
    ("6", 6),
    ("7", 1),
    ("8", 2),
    ("9", 3),
];
pub const FIRST_PROJECT: u16 = 3000;
pub const PROJECT_STEP: u16 = 1000;
pub const PROJECT_COUNT: u16 = 9;
pub const FIRST_GROUP: u16 = 200;
pub const GROUP_STEP: u16 = 100;

/// Find the pad metadata node within a known project, using a label such as `A7`.
pub fn pad_node(project: u16, label: &str) -> Result<u16, DeviceError> {
    if !(1..=PROJECT_COUNT).contains(&project) {
        return Err(error("Choose a project from 1 to 9"));
    }
    let mut chars = label.chars();
    let group = chars
        .next()
        .and_then(|group| GROUPS.find(group))
        .ok_or_else(|| error("Choose a pad in group A–D"))?;
    let (_, offset) = KEYS
        .iter()
        .find(|(key, _)| *key == chars.as_str())
        .ok_or_else(|| error("Choose a valid pad key"))?;
    Ok(FIRST_PROJECT
        + (project - 1) * PROJECT_STEP
        + FIRST_GROUP
        + group as u16 * GROUP_STEP
        + offset)
}

/// Read the active project's number from the projects folder's metadata.
pub fn active_project(metadata: &Value) -> Result<u16, DeviceError> {
    let project = metadata["active"]
        .as_u64()
        .and_then(|node| u16::try_from(node).ok())
        .and_then(|node| node.checked_sub(FIRST_PROJECT))
        .filter(|offset| offset % PROJECT_STEP == 0)
        .map(|offset| offset / PROJECT_STEP + 1)
        .filter(|project| *project <= PROJECT_COUNT);
    project.ok_or_else(|| error("The EP-133 did not identify its active project"))
}

/// Change a pad to use the full sample, clearing trim from its previous sound.
pub fn sample_assignment(slot: u16, frames: u32) -> Map<String, Value> {
    Map::from_iter([
        ("sym".to_owned(), json!(slot)),
        ("sample.start".to_owned(), json!(0)),
        ("sample.end".to_owned(), json!(frames)),
    ])
}
