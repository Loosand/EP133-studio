use koii_notation::{compile_pattern, parse_arrangement, parse_pattern, AliasMap};
use serde_json::{json, Value};

const VECTORS: &str = include_str!("../../../tests/fixtures/notation_contract.json");

#[test]
fn pattern_matches_the_shared_notation_contract() {
    let vectors: Value = serde_json::from_str(VECTORS).unwrap();
    for case in vectors["patterns"].as_array().unwrap() {
        let id = &case["id"];
        let aliases: AliasMap = serde_json::from_value(case["aliases"].clone()).unwrap();
        let result = parse_pattern(case["text"].as_str().unwrap(), Some(&aliases));
        if let Some(issues) = case.get("issues") {
            assert_eq!(&json!(result.unwrap_err().0), issues, "{id}");
            continue;
        }
        let pattern = result.unwrap();
        let view = pattern.to_json();
        let summary = json!({
            "bpm": view["bpm"], "swing": view["swing"], "grid": view["grid"], "steps": view["length"],
            "beats": pattern.length_beats().to_string(), "warnings": view["warnings"],
        });
        assert_eq!(summary, case["summary"], "{id}");
        let events: Vec<_> = compile_pattern(&pattern, 1)
            .iter()
            .map(|event| {
                json!([
                    event.beat.to_string(),
                    event.kind,
                    event.note,
                    event.velocity,
                    event.channel
                ])
            })
            .collect();
        assert_eq!(json!(events), case["events"], "{id}");
    }
}

#[test]
fn arrangement_matches_the_shared_notation_contract() {
    let vectors: Value = serde_json::from_str(VECTORS).unwrap();
    for case in vectors["arrangements"].as_array().unwrap() {
        let id = &case["id"];
        let result = parse_arrangement(case["text"].as_str().unwrap());
        if let Some(issues) = case.get("issues") {
            assert_eq!(&json!(result.unwrap_err().0), issues, "{id}");
        } else {
            assert_eq!(json!(result.unwrap()), case["sections"], "{id}");
        }
    }
}
