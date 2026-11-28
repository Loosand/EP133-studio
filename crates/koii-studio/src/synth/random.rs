use super::numpy_normal_tables::{DENSITIES, THRESHOLDS, WIDTHS};
use serde_json::Value;
use sha2::{Digest, Sha256};
use std::fmt::Write as _;

const MULTIPLIER: u128 = (2549297995355413924_u128 << 64) | 4865540595714422341;
const UNIT_53: f64 = 1.0 / (1_u64 << 53) as f64;

/// The stream used by Python's NumPy default_rng for a 32-bit seed.
pub(super) struct Random {
    state: u128,
    increment: u128,
    upper: Option<u32>,
}

impl Random {
    pub(super) fn for_design(design: &Value) -> Self {
        let mut canonical = String::new();
        write_json(&mut canonical, design);
        let hash = Sha256::digest(canonical.as_bytes());
        Self::seed(u32::from_le_bytes([hash[0], hash[1], hash[2], hash[3]]))
    }

    pub(super) fn seed(seed: u32) -> Self {
        let words = seed_words(seed);
        let pair = |high, low| (u128::from(high) << 64) | u128::from(low);
        let initial = pair(words[0], words[1]);
        let increment = (pair(words[2], words[3]) << 1) | 1;
        let mut rng = Self {
            state: increment.wrapping_add(initial),
            increment,
            upper: None,
        };
        rng.advance();
        rng
    }

    fn advance(&mut self) {
        self.state = self
            .state
            .wrapping_mul(MULTIPLIER)
            .wrapping_add(self.increment);
    }

    fn bits(&mut self) -> u64 {
        self.advance();
        let high = (self.state >> 64) as u64;
        (high ^ self.state as u64).rotate_right((high >> 58) as u32)
    }

    pub(super) fn unit(&mut self) -> f64 {
        (self.bits() >> 11) as f64 * UNIT_53
    }

    pub(super) fn uniform(&mut self) -> f64 {
        -1.0 + 2.0 * self.unit()
    }

    pub(super) fn sign(&mut self) -> f64 {
        let word = if let Some(upper) = self.upper.take() {
            upper
        } else {
            let bits = self.bits();
            self.upper = Some((bits >> 32) as u32);
            bits as u32
        };
        // NumPy's choice from two items uses the high bit of a uint32 draw.
        if word >> 31 == 0 {
            -1.0
        } else {
            1.0
        }
    }

    pub(super) fn normal(&mut self) -> f64 {
        const RADIUS: f64 = 3.654_152_885_361_009;
        const INV_RADIUS: f64 = 0.273_661_237_329_758_3;
        loop {
            let bits = self.bits();
            let strip = bits as u8 as usize;
            let magnitude = (bits >> 9) & ((1_u64 << 52) - 1);
            let value = signed(magnitude as f64 * WIDTHS[strip], bits & 0x100 != 0);
            if magnitude < THRESHOLDS[strip] {
                return value;
            }
            if strip == 0 {
                loop {
                    let x = -INV_RADIUS * (-self.unit()).ln_1p();
                    let y = -(-self.unit()).ln_1p();
                    if y + y > x * x {
                        return signed(RADIUS + x, magnitude & 0x100 != 0);
                    }
                }
            }
            let uniform = self.unit();
            let density = DENSITIES[strip];
            if (DENSITIES[strip - 1] - density) * uniform + density < (-0.5 * value * value).exp() {
                return value;
            }
        }
    }
}

fn signed(value: f64, negative: bool) -> f64 {
    if negative {
        -value
    } else {
        value
    }
}

fn seed_words(seed: u32) -> [u64; 4] {
    // The input entropy is one word. SeedSequence fills and mixes a four-word pool.
    let mut salt = 0x43b0_d7e5_u32;
    let mut hash = |word: u32| {
        let combined = word ^ salt;
        salt = salt.wrapping_mul(0x931e_8875);
        let value = combined.wrapping_mul(salt);
        value ^ (value >> 16)
    };
    let mut pool = [hash(seed), hash(0), hash(0), hash(0)];
    for source in 0..pool.len() {
        let entropy = pool[source];
        for (index, word) in pool.iter_mut().enumerate() {
            if index != source {
                let value = word
                    .wrapping_mul(0xca01_f9dd)
                    .wrapping_sub(hash(entropy).wrapping_mul(0x4973_f715));
                *word = value ^ (value >> 16);
            }
        }
    }
    let mut salt = 0x8b51_f9dd_u32;
    let mut take = |index: usize| {
        let salted = pool[index] ^ salt;
        salt = salt.wrapping_mul(0x58f3_8ded);
        let value = salted.wrapping_mul(salt);
        u64::from(value ^ (value >> 16))
    };
    std::array::from_fn(|i| take(i * 2 % 4) | (take((i * 2 + 1) % 4) << 32))
}

fn write_json(out: &mut String, value: &Value) {
    // The Python seed hashes json.dumps(design, sort_keys=True), including its
    // whitespace, ASCII escapes, and exponent spelling.
    match value {
        Value::Object(map) => {
            out.push('{');
            let mut keys: Vec<_> = map.keys().collect();
            keys.sort_unstable();
            for (i, key) in keys.into_iter().enumerate() {
                if i > 0 {
                    out.push_str(", ");
                }
                write_string(out, key);
                out.push_str(": ");
                write_json(out, &map[key]);
            }
            out.push('}');
        }
        Value::Array(values) => {
            out.push('[');
            for (i, item) in values.iter().enumerate() {
                if i > 0 {
                    out.push_str(", ");
                }
                write_json(out, item);
            }
            out.push(']');
        }
        Value::String(text) => write_string(out, text),
        Value::Number(number) if number.is_f64() => {
            let decimal = format!("{:?}", number.as_f64().unwrap_or_default());
            if let Some((mantissa, exponent)) = decimal.split_once('e') {
                let power: i32 = exponent.parse().unwrap_or_default();
                let _ = write!(out, "{mantissa}e{power:+03}");
            } else {
                out.push_str(&decimal);
            }
        }
        _ => {
            let _ = write!(out, "{value}");
        }
    }
}

fn write_string(out: &mut String, value: &str) {
    out.push('"');
    for character in value.chars() {
        match character {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            '\n' => out.push_str("\\n"),
            '\r' => out.push_str("\\r"),
            '\t' => out.push_str("\\t"),
            '\u{8}' => out.push_str("\\b"),
            '\u{c}' => out.push_str("\\f"),
            '\u{20}'..='\u{7e}' => out.push(character),
            other => {
                let mut pair = [0; 2];
                for unit in other.encode_utf16(&mut pair) {
                    let _ = write!(out, "\\u{unit:04x}");
                }
            }
        }
    }
    out.push('"');
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn pcg64_matches_numpy_words_and_normals() {
        let mut rng = Random::seed(0);
        assert_eq!(
            [rng.bits(), rng.bits(), rng.bits()],
            [
                0xa30f_ebcf_d9c2_825f,
                0x4510_bdf8_82d9_d721,
                0x0a7d_3da9_4ecd_e8b8,
            ]
        );
        let mut rng = Random::seed(0);
        let expected = [
            0x3fc0_17ed_89db_8441,
            0xbfc0_e8cf_e9bd_45cc,
            0x3fe4_7e57_a468_b06d,
        ];
        assert_eq!(expected, std::array::from_fn(|_| rng.normal().to_bits()));
    }

    #[test]
    fn interleaved_signs_keep_the_cached_half_word() {
        let mut rng = Random::seed(7);
        let expected = [
            (0x3fe4_00c8_353e_3ca9, 1.0, 0xbfd1_8b79_80d8_1558),
            (0x3fcc_d396_d5ea_b510, 1.0, 0xbfdd_1953_7e30_9692),
            (0x3feb_f426_5ae9_1f44, 1.0, 0x3ff5_7185_8a94_1e07),
            (0x3fe9_8197_bf24_34c3, -1.0, 0xbfe3_daee_2d56_e58b),
        ];
        assert_eq!(
            expected,
            std::array::from_fn(|_| { (rng.unit().to_bits(), rng.sign(), rng.normal().to_bits()) })
        );
    }

    #[test]
    fn design_seed_keeps_python_json_spacing_and_ascii_escapes() {
        let value = json!({"é": ["🎹\n\u{0000}", 0.0, 1e-5, 1e17], "a": true});
        let mut result = String::new();
        write_json(&mut result, &value);
        assert_eq!(
            result,
            r#"{"a": true, "\u00e9": ["\ud83c\udfb9\n\u0000", 0.0, 1e-05, 1e+17]}"#
        );
    }
}
