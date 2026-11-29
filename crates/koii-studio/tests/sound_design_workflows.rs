use koii_studio::{kit, synth, variation};
use serde_json::{Value, json};

fn left_design() -> Value {
    json!({
        "name": "A drum",
        "length": 0.6,
        "layers": [
            {
                "engine": "analog",
                "pitch": 40,
                "params": {"wave": "sine"},
                "filter": {"type": "highpass", "cutoff": 300},
                "lfos": [{"target": "pitch", "shape": "sine", "rate": 4, "depth": 0.3}]
            },
            {"engine": "noise", "level": 0.4, "params": {"colour": "white"}}
        ],
        "effects": [
            {"type": "drive", "mode": "tanh", "amount": 0.2},
            {"type": "delay", "mix": 0.2}
        ]
    })
}

#[test]
fn seeded_variations_match_python_and_respect_wildcard_locks() {
    let design = left_design();
    let locks = ["layers.*.amp".to_owned(), "effects.*.mix".to_owned()];
    let varied = variation::vary_with_entropy(&design, 0.69, &locks, 1, Some(-48), || {
        panic!("seeded variation requested entropy")
    })
    .unwrap();
    let child = &varied[0];
    assert_eq!(child["name"], "A drum");
    assert_eq!(child["length"], 0.6);
    assert_eq!(child["normalise"], -1.0);
    assert_eq!(child["layers"][0]["pitch"], 52.0);
    assert_eq!(child["layers"][0]["params"]["voices"], 3.0);
    assert_eq!(child["layers"][0]["filter"]["cutoff"], 1245.0);
    assert_eq!(child["layers"][1]["pitch"], 72.4);
    assert_eq!(child["layers"][1]["amp"]["decay"], 300.0);
    assert_eq!(child["effects"][1]["mix"], 0.2);

    let locks = ["!length", "!normalise", "layers.0.filter"].map(str::to_owned);
    let children =
        variation::vary_with_entropy(&design, 0.57, &locks, 3, Some((1 << 33) + 5), || {
            panic!("seeded variation requested entropy")
        })
        .unwrap();
    assert_eq!(children.len(), 3);
    let expected = [
        ("A drum 1", 4.399, -6.2, 62.6, "crackle", 0.0),
        ("A drum 2", 0.02, 0.0, 25.3, "white", 0.08),
        ("A drum 3", 0.092, -11.6, 38.9, "white", 0.0),
    ];
    for (child, (name, length, gain, pitch, colour, mix)) in children.iter().zip(expected) {
        assert_eq!(child["name"], name);
        assert_eq!(child["length"], length);
        assert_eq!(child["normalise"], gain);
        assert_eq!(child["layers"][0]["pitch"], pitch);
        assert_eq!(child["layers"][0]["filter"]["cutoff"], 300.0);
        assert_eq!(child["layers"][1]["params"]["colour"], colour);
        assert_eq!(child["effects"][1]["mix"], mix);
    }
    assert!(
        variation::vary_with_entropy(&design, 0.5, &[], 0, Some(1), || panic!(
            "seeded variation requested entropy"
        ))
        .is_err()
    );
    assert!(
        variation::vary_with_entropy(&design, 1.5, &[], 1, Some(1), || panic!(
            "seeded variation requested entropy"
        ))
        .is_err()
    );
}

#[test]
fn morph_blends_compatible_layers_and_preserves_crossfade_order() {
    let right = json!({
        "name": "B ooh",
        "length": 2.4,
        "stereo": true,
        "layers": [
            {
                "engine": "analog",
                "pitch": 160,
                "params": {"wave": "saw"},
                "filter": {"type": "lowpass", "cutoff": 1200},
                "lfos": [{"target": "amp", "shape": "triangle", "rate": 16, "depth": 0.6}]
            },
            {"engine": "metal", "level": 0.4, "params": {"cluster": "cowbell"}}
        ],
        "effects": [
            {"type": "drive", "mode": "fold", "amount": 0.8},
            {"type": "reverb", "mix": 0.3}
        ]
    });
    let left = left_design();
    let before = variation::morph(&left, &right, 0.25).unwrap();
    assert_eq!(before["name"], "A drum");
    assert_eq!(before["length"], 0.849);
    assert_eq!(before["layers"][0]["filter"]["type"], "highpass");
    assert_eq!(before["effects"][1]["type"], "delay");

    let midway = variation::morph(&left, &right, 0.5).unwrap();
    assert_eq!(midway["name"], "B ooh");
    assert_eq!(midway["stereo"], true);
    assert_eq!(midway["length"], 1.2);
    assert_eq!(midway["layers"][0]["pitch"], 80.0);
    assert_eq!(midway["layers"][0]["params"]["wave"], "saw");
    assert_eq!(midway["layers"][0]["filter"]["type"], "lowpass");
    assert_eq!(midway["layers"][0]["filter"]["cutoff"], 600.0);
    assert_eq!(
        midway["layers"][0]["lfos"][0],
        json!({"target": "amp", "shape": "triangle", "rate": 8.0, "depth": 0.45, "fade": 0.0})
    );
    assert_eq!(midway["layers"][1]["engine"], "noise");
    assert_eq!(midway["layers"][2]["engine"], "metal");
    assert_eq!(midway["layers"][1]["level"], 0.2);
    assert_eq!(midway["layers"][2]["level"], 0.2);
    assert_eq!(
        midway["effects"][0],
        json!({"type": "drive", "mode": "tanh", "amount": 0.5, "mix": 1.0})
    );
    assert_eq!(midway["effects"][1]["type"], "reverb");
}

#[test]
fn kits_and_factory_catalogue_use_the_python_pad_and_slot_layout() {
    let expected = [
        ("808", "808 kick short", "808 cowbell", 1),
        ("909", "909 kick b", "909 tom lo", 1),
        ("lofi", "lofi kick b", "lofi shaker", 3),
        ("acoustic", "acoustic kick b", "acoustic shaker", 1),
        ("industrial", "industrial kick b", "industrial shaker", 3),
        ("glitch", "glitch kick b", "glitch shaker", 2),
    ];
    for (style, kick, percussion, effects) in expected {
        let rows = kit::kit(style).unwrap();
        assert_eq!(rows.len(), 12);
        assert_eq!(rows[1]["design"]["name"], kick);
        assert_eq!(rows[9]["design"]["name"], percussion);
        assert_eq!(
            rows[0]["design"]["effects"].as_array().unwrap().len(),
            effects
        );
        for (row, (pad, role)) in rows
            .iter()
            .zip(kit::KIT_PADS.into_iter().zip(kit::KIT_ROLES))
        {
            assert_eq!(row["pad"], pad);
            assert_eq!(row["role"], role);
        }
    }
    assert_eq!(
        kit::factory_sounds(None).unwrap(),
        json!({
            "Kicks": 31, "Snares": 46, "Cymbals and Hats": 54,
            "Percussion": 46, "Bass": 35, "Melodic & Synth": 60
        })
    );
    let kicks = kit::factory_sounds(Some("KICKS")).unwrap();
    assert_eq!(kicks.as_object().unwrap().len(), 31);
    assert!(kit::kit("alien").is_err());
    assert!(kit::factory_sounds(Some("alien")).is_err());
}

#[test]
fn stereo_fingerprint_matches_the_python_numeric_reference() {
    let audio: Vec<Vec<f32>> = [(1.0, 0.0, 12.0), (0.6, 0.2, 9.0)]
        .into_iter()
        .map(|(level, phase, decay)| {
            (0..10240)
                .map(|index| {
                    let t = f64::from(index) / 46_875.0;
                    (level
                        * (2.0 * std::f64::consts::PI * 220.0 * t + phase).sin()
                        * (-decay * t).exp()) as f32
                })
                .collect()
        })
        .collect();
    let expected = [
        -5.999759009,
        -5.988682345,
        0.000000422,
        -5.999900216,
        -5.999999966,
        -6.0,
        -6.0,
        -6.0,
        2.344438950,
        -2.361577307,
        -0.666195495,
        0.000007548,
        2.000278870,
    ];
    for (index, (actual, expected)) in synth::fingerprints(&audio)
        .into_iter()
        .zip(expected)
        .enumerate()
    {
        assert!(
            (actual - expected).abs() < 1e-6,
            "fingerprint[{index}]: {actual} vs {expected}"
        );
    }
    assert_eq!(synth::fingerprints(&[vec![0.0; 8192]]), [0.0; 13]);
}
