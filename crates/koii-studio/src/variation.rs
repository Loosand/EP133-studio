use crate::{LibraryError, design};
use serde_json::{Value, json};

const ALWAYS_LOCKED: [&str; 2] = ["length", "normalise"];

/// Validate and vary a design using the same seeded choices and locks as the v1 designer.
#[cfg(feature = "fs")]
pub fn vary(
    design: &Value,
    amount: f64,
    locks: &[String],
    count: i64,
    seed: Option<i64>,
) -> Result<Vec<Value>, LibraryError> {
    vary_with_entropy(design, amount, locks, count, seed, || {
        let mut bytes = [0; 32];
        getrandom::fill(&mut bytes).map_err(|error| {
            LibraryError::Internal(format!("couldn't seed sound variation: {error}"))
        })?;
        Ok(bytes)
    })
}

/// Run the same variation algorithm with entropy supplied by the host when the seed is absent.
pub fn vary_with_entropy(
    design: &Value,
    amount: f64,
    locks: &[String],
    count: i64,
    seed: Option<i64>,
    entropy: impl FnOnce() -> Result<[u8; 32], LibraryError>,
) -> Result<Vec<Value>, LibraryError> {
    if !(1..=16).contains(&count) {
        return Err(design::invalid(format!("count must be 1–16 (got {count})")));
    }
    if !(0.0..=1.0).contains(&amount) {
        return Err(design::invalid(format!(
            "amount must be 0–1 (got {amount:?})"
        )));
    }
    let schema = design::schema_data()?;
    let checked = design::validate(design)?;
    let mut rng = match seed {
        Some(seed) => PythonRandom::integer(seed.unsigned_abs()),
        None => PythonRandom::from_entropy(entropy()?),
    };
    let mut patterns: Vec<_> = locks
        .iter()
        .filter(|lock| !lock.starts_with('!'))
        .map(|lock| path_pattern(lock))
        .collect();
    patterns.extend(ALWAYS_LOCKED.into_iter().filter_map(|lock| {
        (!locks
            .iter()
            .any(|item| item.strip_prefix('!') == Some(lock)))
        .then_some(path_pattern(lock))
    }));
    let fields: Vec<_> = parameters(&checked, schema)
        .into_iter()
        .filter(|parameter| !parameter.locked(&patterns))
        .collect();

    if count == 1 {
        return Ok(vec![randomise(&checked, amount, &fields, &mut rng)?]);
    }
    let name = design
        .get("name")
        .map_or_else(|| "sound".to_owned(), design::python_string);
    (1..=count)
        .map(|index| {
            let mut child_rng = PythonRandom::integer(u64::from(rng.below(1 << 31)));
            let mut child = randomise(&checked, amount, &fields, &mut child_rng)?;
            child["name"] = json!(
                format!("{name} {index}")
                    .chars()
                    .take(40)
                    .collect::<String>()
            );
            Ok(child)
        })
        .collect()
}

fn randomise(
    design: &Value,
    amount: f64,
    fields: &[Parameter<'_>],
    rng: &mut PythonRandom,
) -> Result<Value, LibraryError> {
    let mut varied = design.clone();
    for field in fields {
        let current = get(design, &field.path);
        if field.choice() {
            if rng.unit() >= amount / 3.0 {
                continue;
            }
            let choices: Vec<_> = array(&field.spec["choices"])
                .iter()
                .filter(|&choice| choice != current)
                .collect();
            let changed = if choices.is_empty() {
                rng.below(1);
                current
            } else {
                choices[rng.below(choices.len() as u32) as usize]
            };
            *get_mut(&mut varied, &field.path) = changed.clone();
        } else {
            let weight = match field.name() {
                "pitch" => 0.15,
                "level" => 0.5,
                _ => 1.0,
            };
            let reach = amount * weight;
            let shift = -reach + (2.0 * reach) * rng.unit();
            let position = field.to_unit(number(current)) + shift;
            *get_mut(&mut varied, &field.path) = json!(field.at_unit(position));
        }
    }
    design::validate(&varied)
}

/// Blend matching layers and effects while crossfading layers of different types.
pub fn morph(a: &Value, b: &Value, t: f64) -> Result<Value, LibraryError> {
    if !(0.0..=1.0).contains(&t) {
        return Err(design::invalid(format!("t must be 0–1 (got {t:?})")));
    }
    let schema = design::schema_data()?;
    let a = design::validate(a)?;
    let b = design::validate(b)?;
    let fields = parameters(&a, schema);
    let mut output = a.clone();
    let selected = if t < 0.5 { &a } else { &b };
    for key in ["name", "stereo", "instrument"] {
        output[key] = selected[key].clone();
    }
    for parameter in fields.iter().filter(|parameter| parameter.path.len() == 1) {
        let key = parameter.name();
        output[key] = parameter.blend(&a[key], &b[key], t);
    }

    let mut layers = Vec::new();
    let mut fading = Vec::new();
    for index in 0..array(&a["layers"]).len().max(array(&b["layers"]).len()) {
        let pair = [a["layers"].get(index), b["layers"].get(index)];
        if let [Some(left), Some(right)] = pair {
            if matching_layers(left, right) {
                let mut blended = blend_component(left, right, "layers", index, &fields, t);
                if t >= 0.5 {
                    blended["filter"]["type"] = right["filter"]["type"].clone();
                    if let Some(lfos) = blended["lfos"].as_array_mut() {
                        for (lfo, chosen) in lfos.iter_mut().zip(array(&right["lfos"])) {
                            lfo["target"] = chosen["target"].clone();
                            lfo["shape"] = chosen["shape"].clone();
                        }
                    }
                }
                layers.push(blended);
                continue;
            }
        }
        for (layer, weight) in pair.into_iter().zip([1.0 - t, t]) {
            if let Some(layer) = layer.filter(|_| weight > 0.0) {
                let mut faded = layer.clone();
                faded["level"] = json!(decimal(number(&layer["level"]) * weight, 3));
                fading.push(faded);
            }
        }
    }
    fading.sort_by(|a, b| number(&b["level"]).total_cmp(&number(&a["level"])));
    layers.extend(fading);
    layers.truncate(schema["max_layers"].as_u64().unwrap_or(6) as usize);
    if layers.is_empty() {
        layers.push(a["layers"][0].clone());
    }
    output["layers"] = json!(layers);

    let mut effects = Vec::new();
    for index in 0..array(&a["effects"]).len().max(array(&b["effects"]).len()) {
        let left = a["effects"].get(index);
        let right = b["effects"].get(index);
        if let (Some(left), Some(right)) = (left, right) {
            if left["type"] == right["type"] {
                effects.push(blend_component(left, right, "effects", index, &fields, t));
                continue;
            }
        }
        if let Some(chosen) = if t < 0.5 { left } else { right } {
            effects.push(chosen.clone());
        }
    }
    output["effects"] = json!(effects);
    design::validate(&output)
}

fn matching_layers(a: &Value, b: &Value) -> bool {
    a["engine"] == b["engine"]
        && array(&a["lfos"]).len() == array(&b["lfos"]).len()
        && (a["engine"] != "sample" || a["params"]["source"] == b["params"]["source"])
}

fn blend_component(
    a: &Value,
    b: &Value,
    group: &str,
    index: usize,
    fields: &[Parameter<'_>],
    t: f64,
) -> Value {
    let mut output = a.clone();
    let prefix = [Part::Field(group), Part::Index(index)];
    for field in fields {
        if let Some(path) = field.path.strip_prefix(&prefix) {
            *get_mut(&mut output, path) = field.blend(get(a, path), get(b, path), t);
        }
    }
    output
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Part<'a> {
    Field(&'a str),
    Index(usize),
}

impl Part<'_> {
    fn matches(self, text: &str) -> bool {
        text == "*"
            || match self {
                Self::Field(name) => text == name,
                Self::Index(index) => text == index.to_string(),
            }
    }
}

fn path_pattern(name: &str) -> Vec<&str> {
    name.trim()
        .split('.')
        .filter(|part| !part.is_empty())
        .collect()
}

fn get<'a>(value: &'a Value, path: &[Part<'_>]) -> &'a Value {
    path.iter().fold(value, |value, part| match part {
        Part::Field(key) => &value[*key],
        Part::Index(index) => &value[*index],
    })
}

fn get_mut<'a>(value: &'a mut Value, path: &[Part<'_>]) -> &'a mut Value {
    path.iter().fold(value, |value, part| match part {
        Part::Field(key) => &mut value[*key],
        Part::Index(index) => &mut value[*index],
    })
}

struct Parameter<'a> {
    path: Vec<Part<'a>>,
    spec: &'a Value,
}

impl Parameter<'_> {
    fn name(&self) -> &str {
        self.spec["name"].as_str().unwrap_or_default()
    }

    fn choice(&self) -> bool {
        self.spec["scale"] == "choice"
    }

    fn locked(&self, locks: &[Vec<&str>]) -> bool {
        locks.iter().any(|lock| {
            lock.len() <= self.path.len()
                && self
                    .path
                    .iter()
                    .zip(lock)
                    .all(|(part, matchable)| part.matches(matchable))
        })
    }

    fn to_unit(&self, value: f64) -> f64 {
        let low = number(&self.spec["low"]);
        let high = number(&self.spec["high"]);
        if self.spec["scale"] == "log" && low > 0.0 {
            (value / low).ln() / (high / low).ln()
        } else {
            (value - low) / (high - low)
        }
    }

    fn at_unit(&self, position: f64) -> f64 {
        let position = position.clamp(0.0, 1.0);
        let low = number(&self.spec["low"]);
        let high = number(&self.spec["high"]);
        let value = if self.spec["scale"] == "log" && low > 0.0 {
            low * (high / low).powf(position)
        } else {
            low + position * (high - low)
        };
        let places = self.spec["decimals"].as_u64().unwrap_or(0) as usize;
        decimal(value, places).clamp(low, high)
    }

    fn blend(&self, a: &Value, b: &Value, t: f64) -> Value {
        if self.choice() {
            return (if t < 0.5 { a } else { b }).clone();
        }
        json!(self.at_unit((1.0 - t) * self.to_unit(number(a)) + t * self.to_unit(number(b))))
    }
}

fn parameters<'a>(design: &Value, schema: &'a Value) -> Vec<Parameter<'a>> {
    let mut fields = Vec::new();
    collect(&mut fields, &[], &schema["design"], false);
    for (index, layer) in array(&design["layers"]).iter().enumerate() {
        let prefix = [Part::Field("layers"), Part::Index(index)];
        collect(&mut fields, &prefix, &schema["layer"], false);
        let engine = layer["engine"].as_str().unwrap_or_default();
        for (group, specs, choices) in [
            ("params", &schema["engines"][engine]["params"], true),
            ("amp", &schema["amp"], false),
            ("pitch_env", &schema["pitch_env"], false),
            ("filter", &schema["filter"], false),
        ] {
            collect(
                &mut fields,
                &[prefix[0], prefix[1], Part::Field(group)],
                specs,
                choices,
            );
        }
        for (lfo, _) in array(&layer["lfos"]).iter().enumerate() {
            collect(
                &mut fields,
                &[prefix[0], prefix[1], Part::Field("lfos"), Part::Index(lfo)],
                &schema["lfo"],
                false,
            );
        }
    }
    for (index, effect) in array(&design["effects"]).iter().enumerate() {
        let kind = effect["type"].as_str().unwrap_or_default();
        collect(
            &mut fields,
            &[Part::Field("effects"), Part::Index(index)],
            &schema["effects"][kind]["params"],
            true,
        );
    }
    fields
}

fn collect<'a>(
    fields: &mut Vec<Parameter<'a>>,
    prefix: &[Part<'a>],
    specs: &'a Value,
    choices: bool,
) {
    for spec in array(specs) {
        let Some(name) = spec["name"].as_str() else {
            continue;
        };
        if spec["scale"] == "choice"
            && (!choices || matches!(name, "source" | "mode" | "type" | "target"))
        {
            continue;
        }
        let mut path = prefix.to_vec();
        path.push(Part::Field(name));
        fields.push(Parameter { path, spec });
    }
}

fn decimal(value: f64, places: usize) -> f64 {
    format!("{value:.places$}").parse().unwrap_or(value)
}

fn number(value: &Value) -> f64 {
    value.as_f64().unwrap_or_default()
}

fn array(value: &Value) -> &[Value] {
    value.as_array().map_or(&[], Vec::as_slice)
}

const RNG_SIZE: usize = 624;

// The v1 designer uses CPython's MT19937 for variation. The DSP seed is separate.
struct PythonRandom {
    state: [u32; RNG_SIZE],
    index: usize,
}

impl PythonRandom {
    fn integer(seed: u64) -> Self {
        let words = [seed as u32, (seed >> 32) as u32];
        let length = if words[1] == 0 { 1 } else { 2 };
        Self::from_words(&words[..length])
    }

    fn from_entropy(bytes: [u8; 32]) -> Self {
        let words: [u32; 8] = std::array::from_fn(|i| {
            let offset = i * 4;
            u32::from_le_bytes([
                bytes[offset],
                bytes[offset + 1],
                bytes[offset + 2],
                bytes[offset + 3],
            ])
        });
        Self::from_words(&words)
    }

    fn from_words(words: &[u32]) -> Self {
        let mut state = [0_u32; RNG_SIZE];
        state[0] = 19_650_218;
        for index in 1..RNG_SIZE {
            let previous = state[index - 1];
            state[index] = (previous ^ (previous >> 30))
                .wrapping_mul(1_812_433_253)
                .wrapping_add(index as u32);
        }
        let mut index = 1;
        for key in (0..RNG_SIZE.max(words.len())).map(|key| key % words.len()) {
            let previous = state[index - 1];
            state[index] = (state[index] ^ (previous ^ (previous >> 30)).wrapping_mul(1_664_525))
                .wrapping_add(words[key])
                .wrapping_add(key as u32);
            index = advance_seed(&mut state, index);
        }
        for _ in 1..RNG_SIZE {
            let previous = state[index - 1];
            state[index] = (state[index]
                ^ (previous ^ (previous >> 30)).wrapping_mul(1_566_083_941))
            .wrapping_sub(index as u32);
            index = advance_seed(&mut state, index);
        }
        state[0] = 0x8000_0000;
        Self {
            state,
            index: RNG_SIZE,
        }
    }

    fn bits(&mut self) -> u32 {
        if self.index == RNG_SIZE {
            for index in 0..RNG_SIZE {
                let combined = (self.state[index] & 0x8000_0000)
                    | (self.state[(index + 1) % RNG_SIZE] & 0x7fff_ffff);
                let mask = if combined & 1 == 0 { 0 } else { 0x9908_b0df };
                self.state[index] = self.state[(index + 397) % RNG_SIZE] ^ (combined >> 1) ^ mask;
            }
            self.index = 0;
        }
        let mut bits = self.state[self.index];
        self.index += 1;
        bits ^= bits >> 11;
        bits ^= (bits << 7) & 0x9d2c_5680;
        bits ^= (bits << 15) & 0xefc6_0000;
        bits ^ (bits >> 18)
    }

    fn unit(&mut self) -> f64 {
        let high = u64::from(self.bits() >> 5);
        let low = u64::from(self.bits() >> 6);
        ((high << 26) | low) as f64 / (1_u64 << 53) as f64
    }

    fn below(&mut self, limit: u32) -> u32 {
        let discard = limit.leading_zeros();
        loop {
            let draw = self.bits() >> discard;
            if draw < limit {
                return draw;
            }
        }
    }
}

fn advance_seed(state: &mut [u32; RNG_SIZE], index: usize) -> usize {
    if index + 1 == RNG_SIZE {
        state[0] = state[RNG_SIZE - 1];
        1
    } else {
        index + 1
    }
}
