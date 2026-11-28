use crate::{design, LibraryError};
use serde_json::{json, Map, Value};
use std::sync::LazyLock;

/// The group A pad order used for both generated kits and uploaded slices.
pub const KIT_PADS: [&str; 12] = [
    "A.", "A0", "AEnter", "A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9",
];

/// Names of the twelve roles in a generated kit.
pub const KIT_ROLES: [&str; 12] = [
    "kick", "kick2", "clap", "snare", "snare2", "rim", "perc", "hat", "openhat", "perc2", "ride",
    "crash",
];

const KIT_STYLES: &str = "808, 909, lofi, acoustic, industrial, glitch";
const FACTORY_CATEGORIES: &str =
    "Kicks, Snares, Cymbals and Hats, Percussion, Bass, Melodic & Synth";

// These catalogues contain the v1 Python presets and its transcribed factory names.
static KITS: LazyLock<Result<Value, serde_json::Error>> =
    LazyLock::new(|| serde_json::from_str(include_str!("../assets/sound-kits.json")));
static FACTORY: LazyLock<Result<Value, serde_json::Error>> =
    LazyLock::new(|| serde_json::from_str(include_str!("../assets/factory-sounds.json")));

/// Build the twelve validated designs in group A pad order.
pub fn kit(style: &str) -> Result<Vec<Value>, LibraryError> {
    let kits = read_catalogue(&KITS, "sound kits")?;
    let designs = kits.get(style).and_then(Value::as_array).ok_or_else(|| {
        let message = format!("no kit style '{style}'. Styles: {KIT_STYLES}");
        LibraryError::Internal(format!("KeyError: {}", design::quoted(&message)))
    })?;
    if designs.len() != KIT_PADS.len() {
        return Err(LibraryError::Internal(format!(
            "kit '{style}' must have twelve designs"
        )));
    }
    designs
        .iter()
        .zip(KIT_PADS.into_iter().zip(KIT_ROLES))
        .map(|(design, (pad, role))| {
            Ok(json!({"pad": pad, "role": role, "design": design::validate(design)?}))
        })
        .collect()
}

/// Return factory category counts, or the transcribed slots for one category.
pub fn factory_sounds(category: Option<&str>) -> Result<Value, LibraryError> {
    let factory = read_catalogue(&FACTORY, "factory sounds")?;
    let categories = factory
        .as_object()
        .ok_or_else(|| LibraryError::Internal("invalid factory sound catalogue".to_owned()))?;
    if let Some(category) = category {
        let folded = category.to_lowercase();
        return categories
            .iter()
            .find(|(name, _)| name.to_lowercase() == folded)
            .map(|(_, sounds)| sounds.clone())
            .ok_or_else(|| {
                design::invalid(format!(
                    "unknown category '{category}'. Categories: {FACTORY_CATEGORIES}"
                ))
            });
    }
    let counts: Map<String, Value> = categories
        .iter()
        .map(|(name, sounds)| (name.clone(), json!(sounds.as_object().map_or(0, Map::len))))
        .collect();
    Ok(Value::Object(counts))
}

fn read_catalogue(
    asset: &'static Result<Value, serde_json::Error>,
    name: &str,
) -> Result<&'static Value, LibraryError> {
    asset
        .as_ref()
        .map_err(|error| LibraryError::Internal(format!("couldn't load {name}: {error}")))
}
