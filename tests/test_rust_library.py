"""Verify that the real Python library and the Rust store can hand off a v1 file."""

import json
import os
import re
import subprocess
from pathlib import Path

import pytest

from koii_studio.library import Library


@pytest.fixture(scope="module")
def probe():
    binary = os.environ.get("KOII_LIBRARY_PROBE")
    if binary is None:
        pytest.skip("set KOII_LIBRARY_PROBE to the compiled library-probe example")
    return Path(binary).resolve(strict=True)


def run_probe(probe, requests, *, home=None, env=None):
    argv = [str(probe), *([str(home)] if home is not None else [])]
    inputs = "".join(json.dumps(request) + "\n" for request in requests)
    process = subprocess.run(argv, env=env, input=inputs, text=True, encoding="utf-8",
                             capture_output=True, timeout=60)
    assert process.returncode == 0, process.stderr
    responses = [json.loads(line) for line in process.stdout.rstrip("\n").split("\n")]
    assert len(responses) == len(requests)
    return responses


def test_python_to_rust_and_back_preserves_library_v1(probe, tmp_path):
    reference = Library(tmp_path)
    reference.set_alias("Clave", "b2")
    reference.save_pattern("Verse", "clave: X.x.")
    reference.save_song("Original", "verse x2", bpm="١٤٠")
    original = json.loads(reference.path.read_text())

    responses = run_probe(probe, [
        {"op": "snapshot"},
        {"op": "expand", "arrangement": "ORIGINAL"},
        {"op": "set_alias", "name": "KICK", "target": "36"},
        {"op": "save_pattern", "name": "VERSE", "text": "clave: x---\nkick: ..x."},
        {"op": "save_pattern", "name": "Fill", "text": "snare: xxxx"},
        {"op": "save_song", "name": "Next", "arrangement": "verse x2, fill", "bpm": "155"},
        {"op": "remove_alias", "name": "kick"},
        {"op": "snapshot"},
    ], home=tmp_path)
    assert all("result" in reply for reply in responses), responses
    before, expanded, alias, verse, _, _, revert, after = [reply["result"] for reply in responses]
    assert before["songs"] == original["songs"]
    assert expanded == [["verse", 140, "1"], ["verse", 140, "1"]]
    assert alias == "36" and verse["tracks"][1]["target"]["kind"] == "note"
    assert revert == "removed 'kick' (back to the built-in A.)"
    assert after["names"] == ["Fill", "Next", "Original", "VERSE"]

    persisted = json.loads(reference.path.read_text())
    assert persisted["version"] == 1
    assert persisted["aliases"] == {"clave": "B2"}
    assert persisted["songs"]["Original"] == original["songs"]["Original"]
    assert re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+00:00", persisted["songs"]["Next"]["saved"])

    reopened = Library(tmp_path)
    assert reopened.lookup("Verse") == ("pattern", "VERSE")
    assert reopened.get_pattern("VERSE").tracks[0].target.label == "B2"
    assert reopened.get_pattern("FILL").tracks[0].target.label == "A1"
    assert reopened.get_song("NEXT") == ("verse x2, fill", "155")
    assert reopened.get_song("ORIGINAL") == ("verse x2", "١٤٠")


def test_rust_keeps_library_errors_and_failed_writes_compatible(probe, tmp_path):
    reference = Library(tmp_path)
    reference.set_alias("clave", "B2")
    reference.save_pattern("Verse", "clave: x...")
    reference.save_song("Song", "Verse")
    before = reference.path.read_bytes()
    replies = run_probe(probe, [
        {"op": "save_pattern", "name": "song", "text": "kick: x..."},
        {"op": "save_song", "name": "verse", "arrangement": "Verse"},
        {"op": "save_pattern", "name": "A1", "text": "kick: x..."},
        {"op": "save_pattern", "name": "x4", "text": "kick: x..."},
        {"op": "save_pattern", "name": "Verse", "text": "kick: ?"},
        {"op": "remove_alias", "name": "kick"},
        {"op": "delete", "name": "missing"},
        {"op": "snapshot"},
    ], home=tmp_path)
    errors = [reply["error"] for reply in replies[:-1]]
    assert errors[0] == "'Song' is already a song; pick another name"
    assert errors[1] == "'Verse' is already a pattern; pick another name"
    assert "looks like a pad label" in errors[2]
    assert "isn't a valid name" in errors[3]
    assert replies[4]["issues"][0]["column"] == 7
    assert errors[5] == "'kick' is built in; point it somewhere else with set_alias instead"
    assert errors[6] == "nothing saved as 'missing'"
    assert replies[-1]["result"]["patterns"]["Verse"]["text"] == "clave: x..."
    assert reference.path.read_bytes() == before

    assert run_probe(probe, [
        {"op": "remove_alias", "name": "CLAVE"},
        {"op": "pattern", "name": "verse"},
        {"op": "delete", "name": "sOnG"},
    ], home=tmp_path)[1]["issues"][0]["message"] == "saved pattern 'Verse' no longer parses:"
    assert Library(tmp_path).lookup("Song") == (None, None)


def test_rust_follows_python_home_precedence_and_legacy_rename(probe, tmp_path):
    for folder, name in [(".koii", "Old"), ("configured", "Current"), ("fallback", "Fallback")]:
        Library(tmp_path / folder).save_pattern(name, "kick: x...")
    env = {**os.environ, "HOME": str(tmp_path), "KOII_STUDIO_HOME": str(tmp_path / "configured"),
           "KOII_HOME": str(tmp_path / "fallback")}
    snapshot = [{"op": "snapshot"}]
    assert run_probe(probe, snapshot, env=env)[0]["result"]["names"] == ["Current"]
    env["KOII_STUDIO_HOME"] = ""
    assert run_probe(probe, snapshot, env=env)[0]["result"]["names"] == ["Fallback"]
    assert (tmp_path / ".koii").exists()
    env["KOII_HOME"] = ""
    renamed = run_probe(probe, snapshot, env=env)[0]["result"]
    assert renamed["names"] == ["Old"]
    assert Path(renamed["path"]) == tmp_path / ".koii-studio" / "library.json"
    assert not (tmp_path / ".koii").exists()

    Library(tmp_path / ".koii").save_pattern("Other", "snare: x...")
    assert run_probe(probe, snapshot, env=env)[0]["result"]["names"] == ["Old"]
    assert Library(tmp_path / ".koii").names() == ["Other"]
