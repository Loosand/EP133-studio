"""Replay Python's behaviour against the compiled Rust notation example."""

import io
import json
import os
import random
import subprocess
from dataclasses import asdict
from pathlib import Path

import pytest

from koii_studio.notation import NotationError, parse_arrangement, parse_pattern, pattern_to_dict, render_pattern
from koii_studio.score import build_score, score_to_dict, score_to_musicxml
from koii_studio.sequence import NOTE_ON, compile_pattern, expand, layer, timeline, to_midi_file
from patterns import random_pattern_text
from test_validation import ARRANGEMENTS


@pytest.fixture(scope="module")
def oracle():
    binary = os.environ.get("KOII_NOTATION_ORACLE")
    if binary is None:
        pytest.skip("set KOII_NOTATION_ORACLE to the compiled notation-oracle example")
    return Path(binary).resolve(strict=True)


def midi_bytes(sections, channel=1, ticks=480):
    output = io.BytesIO()
    to_midi_file(sections, channel, ticks).save(file=output)
    return list(output.getvalue())


def pattern_output(text, aliases=None):
    pattern = parse_pattern(text, aliases)
    score = build_score(pattern)
    return {
        "pattern": pattern_to_dict(pattern),
        "rendered": render_pattern(pattern),
        "events": [
            [str(e.beat), "note_on" if e.kind == NOTE_ON else "note_off", e.note, e.velocity, e.channel]
            for e in compile_pattern(pattern)
        ],
        "score": score_to_dict(score),
        "musicxml": score_to_musicxml(score),
        "midi": midi_bytes([layer([("pattern", pattern)])]),
    }


def song_output(case):
    patterns = {key.lower(): parse_pattern(text) for key, text in case["patterns"].items()}
    songs = {key.lower(): (song["arrangement"], song.get("bpm")) for key, song in case["songs"].items()}
    sections = expand(case["text"], lambda key: patterns.get(key.lower()), lambda key: songs.get(key.lower()),
                      bpm=case.get("bpm"))
    events, duration = timeline(sections, case["channel"])
    return {
        "sections": [[section.label, section.bpm, str(section.length_beats)] for section in sections],
        "timeline": [
            {"seconds": seconds, "kind": msg.type, "note": msg.note, "velocity": msg.velocity, "channel": msg.channel}
            for seconds, msg in events
        ],
        "duration": duration,
        "midi": midi_bytes(sections, case["channel"], case["ticks_per_beat"]),
    }


def reference(case):
    op = case["op"]
    try:
        if op == "pattern":
            result = pattern_output(case["text"], case.get("aliases"))
        elif op == "arrangement":
            result = [asdict(entry) for entry in parse_arrangement(case["text"])]
        else:
            result = song_output(case)
    except NotationError as exc:
        return {"error": str(exc), "issues": [asdict(issue) for issue in exc.issues]}
    return {"result": result}


def compare(oracle, requests):
    for start in range(0, len(requests), 25):
        cases = requests[start:start + 25]
        completed = subprocess.run([str(oracle)], input="".join(json.dumps(case) + "\n" for case in cases),
                                   text=True, encoding="utf-8", capture_output=True, timeout=60)
        assert completed.returncode == 0, completed.stderr
        lines = completed.stdout.rstrip("\n").split("\n")
        assert len(lines) == len(cases)
        for index, (case, line) in enumerate(zip(cases, lines), start):
            actual, expected = json.loads(line), reference(case)
            context = f"{case['op']} #{index}, input {case['text'][:200]!r}"
            assert actual.keys() == expected.keys(), (context, actual.get("error"), expected.get("error"))
            if case["op"] == "pattern" and "result" in expected:
                for field, value in expected["result"].items():
                    assert actual["result"][field] == value, (context, field)
            else:
                assert actual == expected, context


def test_rust_matches_python_for_generated_patterns(oracle):
    compare(oracle, [
        {"op": "pattern", "text": random_pattern_text(random.Random(seed), swing=seed % 2 == 0)}
        for seed in range(250)
    ])


def test_rust_matches_python_notation_edges(oracle):
    texts = [
        "", "x... # snare", "@", "@bpm ١٢٣\nkick: X123456789o.", "@bpm over\nkick: x",
        "@swing 75\r\n@grid 1/16t\r\nA↵: x.-0..", "ch2: x...\rch2 notes: C#2+44 B٠",
        " \u2003A.: x💥0.", "ch16: x--.\u2028ch16 notes: F#9+C-1", "keys notes: C4\nhd: x",
        "\tkick: x\nkick: -o\nhat: x.", "kick: x...\nKICK: -..X", "@map piano = ch2\npiano: x\npiano notes: C4+b",
        "kick: x...xx.\nhat: x.", "kick: x.v.\nhat: x0..", "kick: |", "kick: x\n\nkick: |",
        "@map snare = 36\nsnare: x.", "A.: \u00a0x", "kick: ....", "@grid 1/8t\nA.: x",
        "@map lead = ch2\nlead: x" + "-" * 22 + ".\nlead notes: C1+Eb1 Db3",
        "kick: " + "." * 1025, "A.: x\nch2: X\nch2 notes: " + "+".join(str(n) for n in range(36, 51)),
        "\u0085@map Aö = Bfx\u0085Aö: x...", "@map C. = Ch０５\nC.: x...\nC. notes: C4",
    ]
    requests = [{"op": "pattern", "text": text} for text in texts]
    requests.append({"op": "pattern", "text": "CLAVE: X-\nclave: -o",
                     "aliases": {"Clave": "B1"}})
    compare(oracle, requests)


def test_rust_matches_python_arrangement_edges(oracle):
    compare(oracle, [{"op": "arrangement", "text": text} for text in [
        *ARRANGEMENTS, "verse ×٤\nfill x ９９９", "αβ+响 x2", "verse x 00003", "verse X2",
        "verse\u2028fill", "part.1 + part_2 ×2\x1f", "verse³ + ㊿", "a+b x1000000", " \t,# empty",
    ]])


def test_rust_matches_python_song_timeline_and_midi(oracle):
    patterns = {
        "intro": "@bpm 95\nkick: x.x.",
        "fill": "@bpm 150\n@grid 1/8\nsnare: x...",
        "bass": "@bpm 110\n@map bass = ch3\nbass: xx--\nbass notes: C1+Eb1 G2 D2",
        "short": "@grid 1/8\nhat: x",
        "misfit": "snare: x..",
    }
    songs = {
        "Beat": {"arrangement": "INTRO x2, intro+bass, fill", "bpm": 107},
        "next": {"arrangement": "Beat x2, short", "bpm": None},
        "self": {"arrangement": "self", "bpm": None},
    }
    compare(oracle, [
        {"op": "song", "text": text, "patterns": patterns, "songs": songs,
         "bpm": bpm, "channel": 5, "ticks_per_beat": ticks}
        for text, bpm, ticks in [
            ("next, fill", None, 480), ("Beat x2, intro", 144, 480), ("short,fill", 0, 5),
            ("fill+misfit", None, 480), ("missing+next, other", None, 480),
            ("self", None, 480), ("fill", 301, 480),
        ]
    ])
