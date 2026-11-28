use crate::LibraryError;
use serde_json::{json, Map, Value};
use std::sync::LazyLock;

pub const SCHEMA_JSON: &str = include_str!("../assets/sound-schema.json");
static SCHEMA: LazyLock<Result<Value, serde_json::Error>> =
    LazyLock::new(|| serde_json::from_str(SCHEMA_JSON));
static PRESETS: LazyLock<Result<Value, serde_json::Error>> =
    LazyLock::new(|| serde_json::from_str(include_str!("../assets/sound-presets.json")));

const ENGINES: &str = "analog, fm, pluck, modal, metal, additive, noise, sample";
const EFFECTS: &str = "eq, drive, lofi, compressor, transient, chorus, delay, reverb, width";
const MAX_EFFECTS: usize = 10;
const MAX_LFOS: usize = 3;
const DESIGN_FIELDS: &[&str] = &[
    "version",
    "name",
    "length",
    "stereo",
    "normalise",
    "layers",
    "effects",
    "instrument",
    "notes",
];
const LAYER_GROUPS: &[&str] = &["engine", "params", "amp", "pitch_env", "filter", "lfos"];

pub(crate) fn invalid(message: impl Into<String>) -> LibraryError {
    LibraryError::Input(message.into())
}

fn asset(data: &'static Result<Value, serde_json::Error>) -> Result<&'static Value, LibraryError> {
    data.as_ref().map_err(|error| {
        LibraryError::Internal(format!("couldn't load the sound design catalogue: {error}"))
    })
}

pub(crate) fn schema_data() -> Result<&'static Value, LibraryError> {
    asset(&SCHEMA)
}

pub fn catalogue() -> Result<Value, LibraryError> {
    let schema = schema_data()?;
    Ok(json!({"presets": schema["presets"], "kit_styles": schema["kit_styles"]}))
}

pub fn default_design() -> Result<Value, LibraryError> {
    validate(&json!({"layers": [{}]}))
}

pub fn preset(name: &str) -> Result<Value, LibraryError> {
    let presets = asset(&PRESETS)?;
    if let Some(design) = presets.get(name) {
        return validate(design);
    }
    let schema = schema_data()?;
    let names = ["drums", "instruments", "fx"]
        .into_iter()
        .flat_map(|group| list(&schema["presets"][group]))
        .filter_map(Value::as_str)
        .collect::<Vec<_>>()
        .join(", ");
    let message = format!("no preset '{name}'. Presets: {names}");
    Err(LibraryError::Internal(format!(
        "KeyError: {}",
        quoted(&message)
    )))
}

/// Fill in v1 design defaults and check the values against the published controls.
pub fn validate(value: &Value) -> Result<Value, LibraryError> {
    let schema = schema_data()?;
    let raw = value
        .as_object()
        .ok_or_else(|| invalid("a design must be a JSON object"))?;
    let unknown = extra_keys(raw, DESIGN_FIELDS, &[]);
    if !unknown.is_empty() {
        return Err(invalid(format!("the design has unknown key(s) {unknown}")));
    }
    let stereo = match raw.get("stereo") {
        None => false,
        Some(Value::Bool(value)) => *value,
        Some(Value::String(value)) if value == "yes" => true,
        Some(Value::String(value)) if value == "no" => false,
        _ => return Err(invalid("stereo must be true or false")),
    };
    let design_specs = list(&schema["design"]);
    let mut design = check_fields(raw, design_specs, "design", &["stereo"])?;
    let name = raw
        .get("name")
        .filter(|value| truthy(value))
        .map_or_else(|| "new sound".to_owned(), python_string);
    design.insert("version".into(), json!(1));
    design.insert(
        "name".into(),
        json!(name.chars().take(40).collect::<String>()),
    );
    design.insert("stereo".into(), json!(stereo));
    if let Some(notes) = raw.get("notes") {
        design.insert(
            "notes".into(),
            json!(python_string(notes).chars().take(2000).collect::<String>()),
        );
    }

    let layers = raw
        .get("layers")
        .and_then(Value::as_array)
        .filter(|layers| !layers.is_empty())
        .ok_or_else(|| invalid("a design needs at least one layer"))?;
    let max_layers = schema["max_layers"].as_u64().unwrap_or(0) as usize;
    if layers.len() > max_layers {
        return Err(invalid(format!("at most {max_layers} layers")));
    }
    let layers = layers
        .iter()
        .enumerate()
        .map(|(index, layer)| validate_layer(layer, schema, &format!("layers[{index}]")))
        .collect::<Result<Vec<_>, _>>()?;
    design.insert("layers".into(), json!(layers));

    let effects = bounded_list(raw.get("effects"), MAX_EFFECTS, "effects")?;
    let effects = effects
        .iter()
        .enumerate()
        .map(|(index, effect)| {
            let place = format!("effects[{index}]");
            let kind = effect["type"]
                .as_str()
                .filter(|kind| schema["effects"].get(kind).is_some())
                .ok_or_else(|| invalid(format!("{place}.type must be one of {EFFECTS}")))?;
            let fields = effect
                .as_object()
                .ok_or_else(|| invalid(format!("{place} must be an object")))?;
            let mut checked = merge(
                fields,
                list(&schema["effects"][kind]["params"]),
                &place,
                &["type"],
            )?;
            checked.insert("type".into(), json!(kind));
            Ok(checked)
        })
        .collect::<Result<Vec<_>, LibraryError>>()?;
    design.insert("effects".into(), json!(effects));

    let instrument = object(
        raw.get("instrument").filter(|value| truthy(value)),
        "instrument",
    )?;
    let root = match instrument.get("root") {
        None => json!("auto"),
        Some(Value::String(root)) if matches!(root.as_str(), "auto" | "none") => json!(root),
        Some(Value::Number(root)) => {
            let note = root
                .as_f64()
                .filter(|root| (0.0..=127.0).contains(root))
                .ok_or_else(root_error)?;
            json!(note as u8)
        }
        _ => return Err(root_error()),
    };
    let mut checked = merge(
        instrument,
        list(&schema["instrument"]),
        "instrument",
        &["root"],
    )?;
    checked.insert("root".into(), root);
    design.insert("instrument".into(), Value::Object(checked));
    Ok(Value::Object(design))
}

fn root_error() -> LibraryError {
    invalid("instrument.root must be 'auto', 'none' or a MIDI note 0–127")
}

fn validate_layer(
    value: &Value,
    schema: &Value,
    place: &str,
) -> Result<Map<String, Value>, LibraryError> {
    let layer = value
        .as_object()
        .ok_or_else(|| invalid(format!("{place} must be an object")))?;
    let engine = layer.get("engine").unwrap_or(&ANALOG);
    let kind = engine
        .as_str()
        .filter(|kind| schema["engines"].get(kind).is_some())
        .ok_or_else(|| {
            invalid(format!(
                "{place}.engine must be one of {ENGINES} (got {})",
                repr(engine)
            ))
        })?;
    let layer_specs = list(&schema["layer"]);
    let unknown = extra_keys(layer, LAYER_GROUPS, layer_specs);
    if !unknown.is_empty() {
        return Err(invalid(format!("{place} has unknown setting(s) {unknown}")));
    }
    let mut checked = check_fields(layer, layer_specs, place, &[])?;
    checked.insert("engine".into(), json!(kind));

    let params_path = format!("{place}.params");
    let engine_specs = list(&schema["engines"][kind]["params"]);
    let params = if kind == "sample" {
        let raw_params = object(
            layer.get("params").filter(|value| truthy(value)),
            &params_path,
        )?;
        let mut params = merge(raw_params, engine_specs, &params_path, &["source"])?;
        let source = match raw_params.get("source") {
            None => "",
            Some(Value::String(source)) => source,
            _ => return Err(invalid(format!("{params_path}.source must be a sound id"))),
        };
        if params["end"].as_f64() <= params["start"].as_f64() {
            return Err(invalid(format!("{params_path}: end must come after start")));
        }
        params.insert("source".into(), json!(source));
        params
    } else {
        merge(
            object(layer.get("params"), &params_path)?,
            engine_specs,
            &params_path,
            &[],
        )?
    };
    checked.insert("params".into(), Value::Object(params));

    for group in ["amp", "pitch_env", "filter"] {
        let path = format!("{place}.{group}");
        let fields = object(layer.get(group), &path)?;
        let merged = merge(fields, list(&schema[group]), &path, &[])?;
        checked.insert(group.to_owned(), Value::Object(merged));
    }

    let lfos_path = format!("{place}.lfos");
    let lfos = bounded_list(layer.get("lfos"), MAX_LFOS, &lfos_path)?;
    let lfos = lfos
        .iter()
        .enumerate()
        .map(|(index, value)| {
            let path = format!("{lfos_path}[{index}]");
            merge(
                object(Some(value), &path)?,
                list(&schema["lfo"]),
                &path,
                &[],
            )
        })
        .collect::<Result<Vec<_>, _>>()?;
    checked.insert("lfos".into(), json!(lfos));
    Ok(checked)
}

static EMPTY_OBJECT: LazyLock<Map<String, Value>> = LazyLock::new(Map::new);
static ANALOG: LazyLock<Value> = LazyLock::new(|| json!("analog"));

fn list(value: &Value) -> &[Value] {
    value.as_array().map(Vec::as_slice).unwrap_or_default()
}

fn bounded_list<'a>(
    value: Option<&'a Value>,
    maximum: usize,
    place: &str,
) -> Result<&'a [Value], LibraryError> {
    let Some(value) = value.filter(|value| truthy(value)) else {
        return Ok(&[]);
    };
    value
        .as_array()
        .map(Vec::as_slice)
        .filter(|list| list.len() <= maximum)
        .ok_or_else(|| invalid(format!("{place} must be a list of at most {maximum}")))
}

fn object<'a>(
    value: Option<&'a Value>,
    place: &str,
) -> Result<&'a Map<String, Value>, LibraryError> {
    match value {
        None | Some(Value::Null) => Ok(&EMPTY_OBJECT),
        Some(Value::Object(fields)) => Ok(fields),
        _ => Err(invalid(format!("{place} must be an object"))),
    }
}

fn extra_keys(values: &Map<String, Value>, allowed: &[&str], specs: &[Value]) -> String {
    let mut keys: Vec<_> = values
        .keys()
        .filter(|key| {
            !allowed.contains(&key.as_str())
                && !specs.iter().any(|spec| spec["name"] == key.as_str())
        })
        .map(String::as_str)
        .collect();
    keys.sort_unstable();
    keys.join(", ")
}

fn merge(
    values: &Map<String, Value>,
    specs: &[Value],
    place: &str,
    allowed: &[&str],
) -> Result<Map<String, Value>, LibraryError> {
    let unknown = extra_keys(values, allowed, specs);
    if !unknown.is_empty() {
        let known = specs
            .iter()
            .filter_map(|spec| spec["name"].as_str())
            .filter(|name| !allowed.contains(name))
            .collect::<Vec<_>>()
            .join(", ");
        return Err(invalid(format!(
            "{place} has unknown setting(s) {unknown}. Known: {known}"
        )));
    }
    check_fields(values, specs, place, allowed)
}

fn check_fields(
    values: &Map<String, Value>,
    specs: &[Value],
    place: &str,
    skip: &[&str],
) -> Result<Map<String, Value>, LibraryError> {
    specs
        .iter()
        .filter_map(|spec| {
            spec["name"]
                .as_str()
                .filter(|name| !skip.contains(name))
                .map(|name| (name, spec))
        })
        .map(|(name, spec)| {
            let value = values.get(name).unwrap_or(&spec["default"]);
            let field = format!("{place}.{name}");
            let checked = check_field(value, spec, &field)?;
            Ok((name.to_owned(), checked))
        })
        .collect()
}

fn check_field(value: &Value, spec: &Value, field: &str) -> Result<Value, LibraryError> {
    if spec["scale"] == "choice" {
        let choices = list(&spec["choices"]);
        if choices.contains(value) {
            return Ok(value.clone());
        }
        let options = choices
            .iter()
            .filter_map(Value::as_str)
            .collect::<Vec<_>>()
            .join(", ");
        return Err(invalid(format!(
            "{field} must be one of {options} (got {})",
            repr(value)
        )));
    }
    let number = value
        .as_f64()
        .ok_or_else(|| invalid(format!("{field} must be a number (got {})", repr(value))))?;
    let low = &spec["low"];
    let high = &spec["high"];
    if low.as_f64().is_some_and(|low| number < low)
        || high.as_f64().is_some_and(|high| number > high)
    {
        let unit = spec["unit"].as_str().unwrap_or_default();
        let unit = if unit.is_empty() {
            String::new()
        } else {
            format!(" {unit}")
        };
        return Err(invalid(format!(
            "{field} must be {low}–{high}{unit} (got {value})"
        )));
    }
    Ok(json!(number))
}

fn truthy(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(value) => *value,
        Value::Number(value) => value.as_f64() != Some(0.0),
        Value::String(value) => !value.is_empty(),
        Value::Array(value) => !value.is_empty(),
        Value::Object(value) => !value.is_empty(),
    }
}

pub(crate) fn python_string(value: &Value) -> String {
    value.as_str().map_or_else(|| repr(value), str::to_owned)
}

fn repr(value: &Value) -> String {
    match value {
        Value::Null => "None".to_owned(),
        Value::Bool(true) => "True".to_owned(),
        Value::Bool(false) => "False".to_owned(),
        Value::Number(value) => value.to_string(),
        Value::String(value) => quoted(value),
        Value::Array(items) => format!(
            "[{}]",
            items.iter().map(repr).collect::<Vec<_>>().join(", ")
        ),
        Value::Object(items) => format!(
            "{{{}}}",
            items
                .iter()
                .map(|(key, value)| { format!("{}: {}", quoted(key), repr(value)) })
                .collect::<Vec<_>>()
                .join(", ")
        ),
    }
}

pub(crate) fn quoted(value: &str) -> String {
    let quote = if value.contains('\'') && !value.contains('"') {
        '"'
    } else {
        '\''
    };
    let mut text = String::from(quote);
    for character in value.chars() {
        match character {
            '\\' => text.push_str("\\\\"),
            '\n' => text.push_str("\\n"),
            '\r' => text.push_str("\\r"),
            '\t' => text.push_str("\\t"),
            other if other == quote => {
                text.push('\\');
                text.push(other);
            }
            other => text.push(other),
        }
    }
    text.push(quote);
    text
}
