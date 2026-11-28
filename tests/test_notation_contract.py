"""Check the shared notation vectors against the Python reference."""

import json
from dataclasses import asdict
from pathlib import Path

import pytest

from koii_studio.notation import NotationError, parse_arrangement, parse_pattern
from koii_studio.sequence import NOTE_ON, compile_pattern


VECTORS = json.loads((Path(__file__).parent / "fixtures" / "notation_contract.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", VECTORS["patterns"], ids=lambda case: case["id"])
def test_pattern_contract(case):
    if "issues" in case:
        with pytest.raises(NotationError) as exc:
            parse_pattern(case["text"], case["aliases"])
        assert [asdict(issue) for issue in exc.value.issues] == case["issues"]
        return

    pattern = parse_pattern(case["text"], case["aliases"])
    assert {
        "bpm": pattern.bpm, "swing": pattern.swing, "grid": pattern.grid, "steps": pattern.length,
        "beats": str(pattern.length_beats), "warnings": pattern.warnings,
    } == case["summary"]
    events = [
        [str(event.beat), "note_on" if event.kind == NOTE_ON else "note_off", event.note, event.velocity, event.channel]
        for event in compile_pattern(pattern)
    ]
    assert events == case["events"]


@pytest.mark.parametrize("case", VECTORS["arrangements"], ids=lambda case: case["id"])
def test_arrangement_contract(case):
    if "issues" in case:
        with pytest.raises(NotationError) as exc:
            parse_arrangement(case["text"])
        assert [asdict(issue) for issue in exc.value.issues] == case["issues"]
        return

    assert [asdict(section) for section in parse_arrangement(case["text"])] == case["sections"]
