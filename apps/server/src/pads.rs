use crate::events::{lock, Events};
use crate::samples::{blocking, device, metadata_equal, save_json, Samples};
use chrono::{SecondsFormat, Utc};
use koii_device::{DeviceFiles, DeviceSession, PROJECTS_NODE};
use koii_studio::LibraryError;
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::fs;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};

const GROUPS: &str = "ABCD";
const KEYS: [(&str, u16); 12] = [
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
const FIRST_PROJECT: u16 = 3000;
const PROJECT_STEP: u16 = 1000;
const FIRST_GROUP: u16 = 200;
const GROUP_STEP: u16 = 100;
const HISTORY_LIMIT: usize = 200;
const PROJECT_COUNT: u16 = 9;
const MODES: [&str; 3] = ["oneshot", "key", "legato"];
const RANGES: [(&str, &str, i64, i64); 5] = [
    ("channel", "midi.channel", 0, 16),
    ("level", "sound.amplitude", 0, 100),
    ("attack", "envelope.attack", 0, 255),
    ("release", "envelope.release", 0, 255),
    ("pan", "sound.pan", -16, 16),
];
const SETTINGS: [&str; 9] = [
    "sound",
    "channel",
    "mode",
    "level",
    "attack",
    "release",
    "pan",
    "trim_start",
    "trim_end",
];

#[derive(Clone)]
pub struct Pads(Arc<State>);

struct State {
    events: Events,
    files: DeviceFiles,
    samples: Samples,
    history: PathBuf,
    changing: Mutex<()>,
}

struct PadWriteTarget {
    project: u16,
    sound: Option<u16>,
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
struct Pad {
    group: char,
    key: &'static str,
    offset: u16,
}

impl Pad {
    fn parse(value: &str) -> Result<Self, LibraryError> {
        let value = value.trim();
        let mut chars = value.chars();
        let group = chars.next().unwrap_or_default().to_ascii_uppercase();
        let key = chars.as_str();
        let key = if ["e", "ent", "enter"]
            .iter()
            .any(|alias| key.eq_ignore_ascii_case(alias))
        {
            "Enter"
        } else {
            key
        };
        if GROUPS.contains(group) {
            if let Some(&(key, offset)) = KEYS.iter().find(|&&(candidate, _)| candidate == key) {
                return Ok(Self { group, key, offset });
            }
        }
        Err(input(format!(
            "'{value}' isn't a pad. Pads are a group A–D and a key: A. A0 AEnter A1 … A9 (e.g. D1)"
        )))
    }

    fn label(self) -> String {
        format!("{}{}", self.group, self.key)
    }

    fn node(self, project: u16) -> u16 {
        project_node(project)
            + FIRST_GROUP
            + (self.group as u16 - 'A' as u16) * GROUP_STEP
            + self.offset
    }
}

#[derive(Serialize, Deserialize)]
struct Change {
    when: String,
    project: u16,
    pad: String,
    changes: Map<String, Value>,
    before: Value,
    after: Value,
}

impl Pads {
    pub fn new(home: PathBuf, events: Events, samples: Samples) -> Self {
        Self::with_device(home, events, samples, DeviceFiles::default())
    }

    pub fn with_device(
        home: PathBuf,
        events: Events,
        samples: Samples,
        files: DeviceFiles,
    ) -> Self {
        Self(Arc::new(State {
            events,
            files,
            samples,
            history: home.join("pad-changes.json"),
            changing: Mutex::default(),
        }))
    }

    pub async fn active_project(&self) -> Result<u16, LibraryError> {
        let state = self.0.clone();
        blocking(move || {
            state
                .files
                .with_session("pads: active project", device, active_project)
        })
        .await
    }

    pub async fn open_project(&self, project: u16) -> Result<Value, LibraryError> {
        let state = self.0.clone();
        blocking(move || state.open_project(project)).await
    }

    pub async fn get(
        &self,
        group: Option<String>,
        pad: Option<String>,
    ) -> Result<Value, LibraryError> {
        let state = self.0.clone();
        blocking(move || state.get(group.as_deref(), pad.as_deref())).await
    }

    pub async fn set(&self, pad: String, settings: Value) -> Result<Value, LibraryError> {
        let state = self.0.clone();
        blocking(move || state.set(&pad, settings, None)).await
    }

    pub async fn set_in_project(
        &self,
        project: u16,
        pad: String,
        settings: Value,
    ) -> Result<Value, LibraryError> {
        let state = self.0.clone();
        let target = PadWriteTarget {
            project,
            sound: None,
        };
        blocking(move || state.set(&pad, settings, Some(target))).await
    }

    pub async fn clear_sample_in_project(
        &self,
        project: u16,
        pad: String,
        sound: u16,
    ) -> Result<bool, LibraryError> {
        let state = self.0.clone();
        let target = PadWriteTarget {
            project,
            sound: Some(sound),
        };
        blocking(move || state.set(&pad, json!({"sound": 0}), Some(target)))
            .await
            .map(|value| !value.is_null())
    }

    pub async fn trim_in_project(
        &self,
        project: u16,
        pad: String,
        sound: u16,
        start: u32,
        end: u32,
    ) -> Result<Value, LibraryError> {
        let state = self.0.clone();
        let target = PadWriteTarget {
            project,
            sound: Some(sound),
        };
        let result = blocking(move || {
            state.set(
                &pad,
                json!({"trim_start": start, "trim_end": end}),
                Some(target),
            )
        })
        .await?;
        if result.is_null() {
            return Err(input(
                "the pad's sample changed; read it again before trimming",
            ));
        }
        Ok(result)
    }

    pub async fn undo(&self) -> Result<Value, LibraryError> {
        let state = self.0.clone();
        blocking(move || state.undo()).await
    }
}

impl State {
    fn get(&self, group: Option<&str>, pad: Option<&str>) -> Result<Value, LibraryError> {
        let targets = match pad.filter(|pad| !pad.is_empty()) {
            Some(pad) => vec![Pad::parse(pad)?],
            None => all_pads(group)?,
        };
        let (project, mut pads, selection) =
            self.files.with_session("pads: read", device, |session| {
                let project = active_project(session)?;
                let mut pads = Vec::with_capacity(targets.len());
                for target in targets {
                    let stored = session.metadata(target.node(project)).map_err(device)?;
                    pads.push(describe(target, &stored));
                }
                let selection = (group.is_none() && pad.is_none())
                    .then(|| active_pad_selection(session, project))
                    .flatten();
                Ok((project, pads, selection))
            })?;
        let names = self.samples.names()?;
        for pad in &mut pads {
            let name = pad["sound"]
                .as_u64()
                .and_then(|slot| u16::try_from(slot).ok())
                .and_then(|slot| names.get(&slot));
            pad["name"] = json!(name);
        }
        let mut response = json!({"project": project, "pads": pads});
        if let Some(selection) = selection {
            response["selection"] = selection;
        }
        Ok(response)
    }

    fn open_project(&self, project: u16) -> Result<Value, LibraryError> {
        validate_project(project)?;
        let _guard = lock(&self.changing);
        let previous = self
            .files
            .with_session("pads: open project", device, |session| {
                let previous = active_project(session)?;
                if previous != project {
                    let node = project_node(project);
                    let group_a = node + FIRST_GROUP;
                    session.preflight().map_err(device)?;
                    set_active(session, PROJECTS_NODE, node)?;
                    session.wait_applied();
                    if active_project(session)? != project {
                        return Err(input(format!("the EP-133 stayed on project {previous}")));
                    }
                    set_active(session, node + 100, group_a)?;
                    set_active(session, group_a, group_a + 1)?;
                }
                Ok(previous)
            })?;
        let suffix = if previous == project {
            " already".to_owned()
        } else {
            self.files.wait_project();
            format!(" (was {previous})")
        };
        self.events
            .publish("project", json!({"project": project, "previous": previous}));
        Ok(json!({
            "project": project, "previous": previous, "message": format!("project {project} is open{suffix}"),
        }))
    }

    fn set(
        &self,
        pad: &str,
        settings: Value,
        target: Option<PadWriteTarget>,
    ) -> Result<Value, LibraryError> {
        let pad = Pad::parse(pad)?;
        let Value::Object(mut settings) = settings else {
            return Err(input("settings must be an object"));
        };
        settings.retain(|_, value| !value.is_null());
        validate_keys(&settings)?;
        let _guard = lock(&self.changing);
        let readback = self.files.with_session("pads: change", device, |session| {
            let project = active_project(session)?;
            if let Some(target) = &target {
                if target.project != project {
                    return Err(input(format!(
                        "the EP-133 switched to project {project}; open project {} and try again",
                        target.project
                    )));
                }
            }
            let node = pad.node(project);
            let before = session.metadata(node).map_err(device)?;
            if target
                .and_then(|target| target.sound)
                .is_some_and(|sound| !metadata_equal(optional_value(&before["sym"]), &json!(sound)))
            {
                return Ok(None);
            }
            let chosen_sound = settings.get("sound").or_else(|| {
                (settings.contains_key("trim_start") || settings.contains_key("trim_end"))
                    .then_some(&before["sym"])
            });
            let frames = match chosen_sound
                .and_then(Value::as_u64)
                .filter(|slot| (1..=999).contains(slot))
            {
                Some(slot) => sound_frames(session, slot as u16)?,
                None => None,
            };
            let changes = changes_for(&settings, &before, frames)?;
            session.preflight().map_err(device)?;
            session.set_metadata(node, &changes).map_err(device)?;
            session.wait_applied();
            let after = session.metadata(node).map_err(device)?;
            let mut history = self.history();
            history.push(Change {
                when: Utc::now().to_rfc3339_opts(SecondsFormat::Secs, false),
                project,
                pad: pad.label(),
                changes: changes.clone(),
                before: before.clone(),
                after: after.clone(),
            });
            self.save_history(&history)?;
            Ok(Some((project, before, after, changes)))
        })?;
        let Some((project, before, after, changes)) = readback else {
            return Ok(Value::Null);
        };

        let (before, settings) = (describe(pad, &before), describe(pad, &after));
        let label = pad.label();
        self.events.publish(
            "pad",
            json!({"pad": label, "project": project, "settings": settings}),
        );
        let missed: Vec<_> = changes
            .iter()
            .filter(|(key, value)| !metadata_equal(&after[*key], value))
            .map(|(key, value)| {
                format!("{key} (asked {}, got {})", shown(value), shown(&after[key]))
            })
            .collect();
        if !missed.is_empty() {
            return Err(input(format!(
                "the device didn't keep {label}'s {}",
                missed.join(", ")
            )));
        }
        let message = summary(pad, &before, &settings);
        Ok(
            json!({"project": project, "pad": label, "before": before, "after": settings, "message": message}),
        )
    }

    fn undo(&self) -> Result<Value, LibraryError> {
        let _guard = lock(&self.changing);
        let (pad, project, after) = self.files.with_session("pads: undo", device, |session| {
            let mut history = self.history();
            let last = history
                .last()
                .ok_or_else(|| input("no pad changes to undo"))?;
            let pad = Pad::parse(&last.pad)?;
            let project = last.project;
            validate_project(project)?;
            let restore = restoring(&last.before, &last.changes)?;
            if active_project(session)? != project {
                return Err(input(format!(
                    "the last change was to project {project}; open it on the device to undo it"
                )));
            }
            session.preflight().map_err(device)?;
            let node = pad.node(project);
            session.set_metadata(node, &restore).map_err(device)?;
            session.wait_applied();
            let after = session.metadata(node).map_err(device)?;
            let missed: Vec<_> = restore
                .iter()
                .filter(|(key, value)| !metadata_equal(&after[*key], value))
                .map(|(key, _)| key.as_str())
                .collect();
            if !missed.is_empty() {
                return Err(input(format!(
                    "the device didn't put back {}'s {}",
                    pad.label(),
                    missed.join(", ")
                )));
            }
            history.pop();
            self.save_history(&history)?;
            Ok((pad, project, describe(pad, &after)))
        })?;
        let label = pad.label();
        self.events.publish(
            "pad",
            json!({"pad": label, "project": project, "settings": after}),
        );
        let message = format!("put {label} back: {}", settings_text(&after));
        Ok(json!({"pad": label, "after": after, "message": message}))
    }

    fn history(&self) -> Vec<Change> {
        fs::read(&self.history)
            .ok()
            .and_then(|data| serde_json::from_slice(&data).ok())
            .unwrap_or_default()
    }

    fn save_history(&self, history: &[Change]) -> Result<(), LibraryError> {
        save_json(
            &self.history,
            &&history[history.len().saturating_sub(HISTORY_LIMIT)..],
        )
    }
}

fn project_node(project: u16) -> u16 {
    FIRST_PROJECT + (project - 1) * PROJECT_STEP
}

fn active_pad_selection(session: &mut DeviceSession, project: u16) -> Option<Value> {
    let groups_node = project_node(project) + FIRST_GROUP - GROUP_STEP;
    let groups = session.metadata(groups_node).ok()?;
    let group_node = u16::try_from(groups["active"].as_u64()?).ok()?;
    let (_, group_selection) = device_metadata(groups_node, &groups)?;
    let pad_selection = session
        .metadata(group_node)
        .ok()
        .and_then(|group| device_metadata(group_node, &group));
    Some(pad_selection.map_or(group_selection, |(_, selection)| selection))
}

pub(super) fn device_metadata(node: u16, metadata: &Value) -> Option<(&'static str, Value)> {
    let active = metadata["active"]
        .as_u64()
        .and_then(|id| u16::try_from(id).ok());
    if node == PROJECTS_NODE {
        let offset = active?.checked_sub(FIRST_PROJECT)?;
        let project = offset / PROJECT_STEP + 1;
        return (offset % PROJECT_STEP == 0 && project <= PROJECT_COUNT)
            .then_some(("project", json!({"project": project})));
    }
    let offset = node.checked_sub(FIRST_PROJECT)?;
    let project = offset / PROJECT_STEP + 1;
    if project > PROJECT_COUNT {
        return None;
    }
    let local = offset % PROJECT_STEP;
    let separator = FIRST_GROUP - GROUP_STEP;
    let group_for = |offset: u16| -> Option<char> {
        GROUPS
            .chars()
            .nth(usize::from(offset.checked_sub(FIRST_GROUP)? / GROUP_STEP))
    };
    if local == separator {
        let target = active?.checked_sub(project_node(project))?;
        let group = group_for(target)?;
        return ((target - FIRST_GROUP) % GROUP_STEP == 0).then_some((
            "device_pad_selection",
            json!({"project": project, "group": group.to_string()}),
        ));
    }
    let group = group_for(local)?;
    let local_pad = (local - FIRST_GROUP) % GROUP_STEP;
    let pad_label = |offset| {
        KEYS.iter()
            .find(|(_, id)| *id == offset)
            .map(|(key, _)| format!("{group}{key}"))
    };
    if local_pad == 0 {
        let label = pad_label(active?.checked_sub(node)?)?;
        return Some((
            "device_pad_selection",
            json!({"project": project, "group": group.to_string(), "pad": label}),
        ));
    }
    let label = pad_label(local_pad)?;
    let mut event = json!({"project": project, "pad": label});
    if let Some(sound) = metadata["sym"].as_u64().filter(|&slot| slot <= 999) {
        event["sound"] = json!((sound != 0).then_some(sound));
    }
    for (source, key) in [("sample.start", "trim_start"), ("sample.end", "trim_end")] {
        if let Some(value) = metadata[source].as_i64().filter(|&value| value >= -1) {
            event[key] = json!(value);
        }
    }
    (["sound", "trim_start", "trim_end"]
        .iter()
        .any(|key| event.get(key).is_some()))
    .then_some(("device_pad_metadata", event))
}

fn validate_project(project: u16) -> Result<(), LibraryError> {
    if (1..=PROJECT_COUNT).contains(&project) {
        Ok(())
    } else {
        Err(input(format!(
            "projects are 1–{PROJECT_COUNT}, not {project}"
        )))
    }
}

fn active_project(session: &mut DeviceSession) -> Result<u16, LibraryError> {
    let stored = session.metadata(PROJECTS_NODE).map_err(device)?;
    let project = stored["active"]
        .as_u64()
        .and_then(|node| u16::try_from(node).ok())
        .and_then(|node| node.checked_sub(FIRST_PROJECT))
        .map(|offset| offset / PROJECT_STEP + 1);
    project
        .filter(|project| (1..=PROJECT_COUNT).contains(project))
        .ok_or_else(|| input("couldn't tell which project is open on the EP-133"))
}

fn set_active(session: &mut DeviceSession, folder: u16, active: u16) -> Result<(), LibraryError> {
    let values = Map::from_iter([("active".to_owned(), json!(active))]);
    session.set_metadata(folder, &values).map_err(device)
}

fn sound_frames(session: &mut DeviceSession, slot: u16) -> Result<Option<u32>, LibraryError> {
    let Some(node) = session.try_stat(slot).map_err(device)? else {
        return Ok(None);
    };
    let meta = session.metadata(slot).map_err(device)?;
    let channels = meta["channels"]
        .as_u64()
        .and_then(|value| u32::try_from(value).ok())
        .filter(|&value| value != 0)
        .unwrap_or(1);
    let frames = node.bytes / channels / 2;
    Ok((frames > 0).then_some(frames))
}

fn all_pads(group: Option<&str>) -> Result<Vec<Pad>, LibraryError> {
    let upper = group
        .filter(|name| !name.is_empty())
        .map(str::to_ascii_uppercase);
    let groups = upper.as_deref().unwrap_or(GROUPS);
    if upper.is_some() && (groups.len() != 1 || !GROUPS.contains(groups)) {
        return Err(input(format!(
            "groups are A–D, not '{}'",
            group.unwrap_or_default()
        )));
    }
    Ok(groups
        .chars()
        .flat_map(|group| {
            KEYS.into_iter()
                .map(move |(key, offset)| Pad { group, key, offset })
        })
        .collect())
}

fn describe(pad: Pad, metadata: &Value) -> Value {
    let sound = optional_value(&metadata["sym"]);
    let field = |key| {
        if sound.is_null() {
            &Value::Null
        } else {
            &metadata[key]
        }
    };
    json!({
        "pad": pad.label(), "sound": sound, "channel": optional_value(&metadata["midi.channel"]),
        "mode": field("sound.playmode"), "level": field("sound.amplitude"),
        "attack": field("envelope.attack"), "release": field("envelope.release"), "pan": field("sound.pan"),
        "trim_start": field("sample.start"), "trim_end": field("sample.end"),
    })
}

fn optional_value(value: &Value) -> &Value {
    if value.as_f64() == Some(0.0) || value == false || value == "" {
        &Value::Null
    } else {
        value
    }
}

fn validate_keys(settings: &Map<String, Value>) -> Result<(), LibraryError> {
    let unknown: Vec<_> = settings
        .keys()
        .filter(|name| !SETTINGS.contains(&name.as_str()))
        .map(String::as_str)
        .collect();
    if !unknown.is_empty() {
        return Err(input(format!(
            "unknown pad setting {}; use {}",
            unknown.join(", "),
            SETTINGS.join(", ")
        )));
    }
    Ok(())
}

fn changes_for(
    settings: &Map<String, Value>,
    current: &Value,
    frames: Option<u32>,
) -> Result<Map<String, Value>, LibraryError> {
    let mut changes = Map::new();
    if let Some(sound) = settings.get("sound") {
        match sound.as_u64() {
            Some(0) => {
                changes.insert("sym".to_owned(), json!(0));
            }
            Some(slot @ 1..=999) => {
                let frames = frames.ok_or_else(|| {
                    input(format!("slot {slot} is empty, so a pad can't play it"))
                })?;
                changes.insert("sym".to_owned(), json!(slot));
                changes.insert("sample.start".to_owned(), json!(0));
                changes.insert("sample.end".to_owned(), json!(frames));
            }
            _ => {
                return Err(input(format!(
                    "sound must be a sample slot 1–999, not {}",
                    literal(sound)
                )))
            }
        }
    }
    if settings.contains_key("trim_start") || settings.contains_key("trim_end") {
        let Some(((start, end), _)) = settings
            .get("trim_start")
            .and_then(Value::as_u64)
            .zip(settings.get("trim_end").and_then(Value::as_u64))
            .zip(frames)
            .filter(|((start, end), frames)| start < end && *end <= u64::from(*frames))
        else {
            return Err(input(
                "trim needs two frame numbers with 0 ≤ IN < OUT ≤ sample length",
            ));
        };
        changes.insert("sample.start".to_owned(), json!(start));
        changes.insert("sample.end".to_owned(), json!(end));
    }
    for (name, key, low, high) in RANGES {
        if let Some(value) = settings.get(name) {
            let value =
                if name == "channel" && (value.is_null() || value == "none" || value == "off") {
                    &json!(0)
                } else {
                    value
                };
            if !value
                .as_i64()
                .is_some_and(|integer| (low..=high).contains(&integer))
            {
                let range = if name == "channel" {
                    "1–16, or none".to_owned()
                } else {
                    format!("{low}–{high}")
                };
                return Err(input(format!(
                    "{name} must be {range}, not {}",
                    literal(value)
                )));
            }
            changes.insert(key.to_owned(), value.clone());
        }
    }
    if let Some(mode) = settings.get("mode") {
        let checked = mode
            .as_str()
            .filter(|mode| MODES.contains(mode))
            .ok_or_else(|| {
                input(format!(
                    "mode must be {}, not {}",
                    MODES.join(", "),
                    literal(mode)
                ))
            })?;
        changes.insert("sound.playmode".to_owned(), mode.clone());
        changes.entry("envelope.release").or_insert_with(|| {
            if current["sound.playmode"] == checked && !current["envelope.release"].is_null() {
                current["envelope.release"].clone()
            } else {
                json!(if checked == "oneshot" { 255 } else { 128 })
            }
        });
    } else if changes.contains_key("envelope.release")
        && !optional_value(&current["sound.playmode"]).is_null()
    {
        changes.insert(
            "sound.playmode".to_owned(),
            current["sound.playmode"].clone(),
        );
    }
    if changes.is_empty() {
        return Err(input(
            "nothing to change: give sound, channel, mode, level, attack, release or pan",
        ));
    }
    Ok(changes)
}

fn restoring(
    before: &Value,
    changes: &Map<String, Value>,
) -> Result<Map<String, Value>, LibraryError> {
    let had_sound = !optional_value(&before["sym"]).is_null();
    let mut restore = Map::new();
    for key in changes.keys() {
        if let Some(known) = before.get(key) {
            restore.insert(key.clone(), known.clone());
        } else if ["sym", "midi.channel", "sample.start"].contains(&key.as_str()) {
            restore.insert(key.clone(), json!(0));
        } else if had_sound {
            return Err(input(format!(
                "can't undo: the pad had no {key} before, and there's no way to remove it"
            )));
        }
    }
    if restore.contains_key("sound.playmode")
        && restore.get("envelope.release").is_none_or(Value::is_null)
    {
        restore.insert(
            "envelope.release".to_owned(),
            before
                .get("envelope.release")
                .cloned()
                .unwrap_or(json!(255)),
        );
    }
    Ok(restore)
}

fn settings_text(settings: &Value) -> String {
    let channel = &settings["channel"];
    if settings["sound"].is_null() {
        return if channel.is_null() {
            "empty".to_owned()
        } else {
            format!("empty, channel {channel}")
        };
    }
    let channel = if channel.is_null() {
        "none".to_owned()
    } else {
        shown(channel)
    };
    format!(
        "sound {}, channel {channel}, {}, level {}, release {}",
        settings["sound"],
        shown(&settings["mode"]),
        shown(&settings["level"]),
        shown(&settings["release"])
    )
}

fn summary(pad: Pad, before: &Value, after: &Value) -> String {
    let changed: Vec<_> = SETTINGS
        .into_iter()
        .filter(|name| !metadata_equal(&before[*name], &after[*name]))
        .map(|name| format!("{name} {} → {}", shown(&before[name]), shown(&after[name])))
        .collect();
    let changes = if changed.is_empty() {
        "already set like that".to_owned()
    } else {
        changed.join(", ")
    };
    format!(
        "{}: {changes}\n  now: {}",
        pad.label(),
        settings_text(after)
    )
}

fn shown(value: &Value) -> String {
    match value {
        Value::Null => "None".to_owned(),
        Value::Bool(value) => if *value { "True" } else { "False" }.to_owned(),
        Value::String(value) => value.clone(),
        value => value.to_string(),
    }
}

fn literal(value: &Value) -> String {
    if let Value::String(value) = value {
        format!("'{value}'")
    } else {
        shown(value)
    }
}

fn input(message: impl Into<String>) -> LibraryError {
    LibraryError::Input(message.into())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::samples::tests::FakeDevice;

    #[test]
    fn maps_pad_labels_to_file_nodes_and_couples_play_mode_with_release() {
        assert_eq!(Pad::parse(" d1 ").unwrap().node(2), 4507);
        assert_eq!(Pad::parse("be").unwrap().label(), "BEnter");
        assert_eq!(Pad::parse("A.").unwrap().node(9), 11210);
        let before = json!({"sym":9,"sound.playmode":"oneshot","envelope.release":255});
        let settings = json!({"sound":11,"mode":"key","channel":"none"});
        let changes = changes_for(settings.as_object().unwrap(), &before, Some(1024)).unwrap();
        assert_eq!(
            json!(changes),
            json!({
                "sym":11,"sample.start":0,"sample.end":1024,"midi.channel":0,
                "sound.playmode":"key","envelope.release":128,
            })
        );
    }

    #[test]
    fn undo_does_not_invent_missing_metadata_for_existing_sounds() {
        let settings = json!({"level":12});
        let before = json!({"sym":9});
        let changes = changes_for(settings.as_object().unwrap(), &before, None).unwrap();
        assert!(restoring(&before, &changes)
            .unwrap_err()
            .to_string()
            .contains("the pad had no sound.amplitude"));
        assert!(restoring(&json!({}), &changes).unwrap().is_empty());
    }

    #[tokio::test]
    async fn trims_only_the_sample_in_the_expected_project_and_checks_frame_boundaries() {
        let home = tempfile::tempdir().unwrap();
        let fake = FakeDevice::new(home.path());
        fake.add_sound(601, "Kick", vec![1, 0, 2, 0, 3, 0, 4, 0, 5, 0]);
        fake.set_metadata(
            3207,
            json!({"sym": 601, "sample.start": 0, "sample.end": 5}),
        );
        let files = fake.files();
        let events = Events::new();
        let samples = Samples::with_device(home.path().into(), events.clone(), files.clone());
        let pads = Pads::with_device(home.path().into(), events, samples, files);
        assert!(pads
            .trim_in_project(2, "A1".into(), 601, 1, 4)
            .await
            .is_err());
        assert!(pads
            .trim_in_project(1, "A1".into(), 602, 1, 4)
            .await
            .is_err());
        assert!(pads
            .trim_in_project(1, "A1".into(), 601, 1, 6)
            .await
            .is_err());
        let updated = pads
            .trim_in_project(1, "A1".into(), 601, 1, 4)
            .await
            .unwrap();
        assert_eq!(updated["after"]["trim_start"], 1);
        assert_eq!(updated["after"]["trim_end"], 4);
    }

    #[tokio::test]
    async fn pad_changes_survive_restart_and_undo_only_on_the_original_project() {
        let home = tempfile::tempdir().unwrap();
        let fake = FakeDevice::new(home.path());
        fake.add_sound(601, "Kick", vec![1, 0, 2, 0]);
        fake.set_metadata(3207, json!({"sym":0,"midi.channel":10}));
        let events = Events::new();
        let samples = Samples::with_device(home.path().into(), events.clone(), fake.files());
        let pads = || {
            Pads::with_device(
                home.path().into(),
                events.clone(),
                samples.clone(),
                fake.files(),
            )
        };
        let changed = pads()
            .set(
                "A1".to_owned(),
                json!({"sound":601,"mode":"key","level":82}),
            )
            .await
            .unwrap();
        assert_eq!(changed["before"]["sound"], Value::Null);
        assert_eq!(changed["after"]["sound"], 601);
        assert_eq!(changed["after"]["release"], 128);
        let status = pads().get(None, Some("A1".to_owned())).await.unwrap();
        assert_eq!(status["pads"][0]["name"], "Kick");
        let history: Value =
            serde_json::from_slice(&fs::read(home.path().join("pad-changes.json")).unwrap())
                .unwrap();
        assert_eq!(history[0]["after"]["sample.end"], 2);

        assert_eq!(pads().open_project(2).await.unwrap()["previous"], 1);
        assert_eq!(pads().active_project().await.unwrap(), 2);
        assert!(pads()
            .undo()
            .await
            .unwrap_err()
            .to_string()
            .contains("last change was to project 1"));
        pads().open_project(1).await.unwrap();
        let undone = pads().undo().await.unwrap();
        assert_eq!(undone["after"]["sound"], Value::Null);
        assert_eq!(undone["after"]["channel"], 10);
        assert!(pads()
            .undo()
            .await
            .unwrap_err()
            .to_string()
            .contains("no pad changes"));
    }

    #[test]
    fn decodes_live_device_metadata_events_for_project_group_pad_and_trim() {
        assert_eq!(
            device_metadata(PROJECTS_NODE, &json!({"active": 11000})),
            Some(("project", json!({"project": 9})))
        );
        assert_eq!(
            device_metadata(11100, &json!({"active": 11300})),
            Some(("device_pad_selection", json!({"project": 9, "group": "B"})))
        );
        assert_eq!(
            device_metadata(11200, &json!({"active": 11205})),
            Some((
                "device_pad_selection",
                json!({"project": 9, "group": "A", "pad": "A5"})
            ))
        );
        assert_eq!(device_metadata(11300, &json!({"active": 0})), None);
        assert_eq!(
            device_metadata(11205, &json!({"sample.start": 10, "sample.end": 200})),
            Some((
                "device_pad_metadata",
                json!({"project": 9, "pad": "A5", "trim_start": 10, "trim_end": 200})
            ))
        );
    }

    #[tokio::test]
    async fn reading_all_pads_reports_active_group_and_optional_pad_selection() {
        let home = tempfile::tempdir().unwrap();
        let fake = FakeDevice::new(home.path());
        fake.set_metadata(3100, json!({"active": 3300}));
        fake.set_metadata(3300, json!({"active": 3307}));
        let events = Events::new();
        let samples = Samples::with_device(home.path().into(), events.clone(), fake.files());
        let pads = Pads::with_device(home.path().into(), events, samples, fake.files());

        let with_pad = pads.get(None, None).await.unwrap();
        assert_eq!(
            with_pad["selection"],
            json!({"project": 1, "group": "B", "pad": "B1"})
        );

        fake.set_metadata(3300, json!({"active": 0}));
        let group_only = pads.get(None, None).await.unwrap();
        assert_eq!(group_only["selection"], json!({"project": 1, "group": "B"}));
    }
}
