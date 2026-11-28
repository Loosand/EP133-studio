"""Replay sound exploration and backup-based matching through the public API."""

import asyncio
import base64
import json

import numpy as np
import pytest

from koii_studio.device import FACTORY_SOUNDS
from koii_studio.synth import presets, variation
from koii_studio.synth.analysis import features, nearest
from koii_studio.synth.edit import read_wav_bytes, to_device_rate, wav_bytes
from koii_studio.synth.schema import validate
from test_backend_contract import backend, command, tool_text


def test_variations_morph_and_kits_match_the_python_designs(tmp_path):
    async def scenario():
        async with backend(tmp_path) as (mcp, http):
            design = presets.preset("808 kick")
            locks = ["!length", "layers.*.amp", "effects.*.mix"]
            params = {"design": design, "count": 3, "amount": 0.71, "locks": locks, "seed": -(2**34 + 19)}
            expected = variation.evolve(**params)
            assert await command(http, "design_vary", **params) == expected
            mcp_variations = json.loads(await tool_text(mcp, "vary_sound", params))["variations"]
            assert [item["design"] for item in mcp_variations] == expected

            a, b = presets.preset("808 kick"), presets.preset("bell")
            for blend in (0.0, 0.35, 0.5, 1.0):
                assert await command(http, "design_morph", a=a, b=b, t=blend) == variation.morph(a, b, blend)
            actual_morph = json.loads(await tool_text(mcp, "morph_sounds", {"a": a, "b": b, "t": 0.35}))
            assert actual_morph["design"] == variation.morph(a, b, 0.35)
            assert actual_morph["summary"].startswith(f"'{actual_morph['design']['name']}': ")

            for style in presets.KIT_STYLES:
                rows = [{**row, "design": validate(row["design"])} for row in presets.kit(style)]
                assert await command(http, "kit", style=style) == rows
                expected_catalogue = [
                    {"pad": row["pad"], "role": row["role"], "name": row["design"]["name"]} for row in rows
                ]
                actual = json.loads(await tool_text(mcp, "make_kit", {"style": style}))
                assert actual == {"kit": expected_catalogue, "designs": [row["design"] for row in rows]}

            categories = json.loads(await tool_text(mcp, "list_factory_sounds"))
            assert categories == {name: len(slots) for name, slots in FACTORY_SOUNDS.items()}
            for name, slots in FACTORY_SOUNDS.items():
                actual = json.loads(await tool_text(mcp, "list_factory_sounds", {"category": name.upper()}))
                assert actual == {str(slot): sample for slot, sample in slots.items()}

    asyncio.run(scenario())


def make_backup(home, name, sounds, *, complete=True):
    backup = home / "backups" / name
    (backup / "sounds").mkdir(parents=True)
    (backup / "manifest.json").write_text(json.dumps({"complete": complete, "sounds": sounds}))
    return backup


def test_preview_indexes_backup_sounds_and_reuses_the_cache(tmp_path):
    rows = [
        {"slot": 112, "name": "Test Bell", "crc": 112, "file": "112.wav"},
        {"slot": 101, "name": "Test Kick", "crc": 101, "file": "101.wav"},
    ]
    backup = make_backup(tmp_path, "2026-10-23-1105", rows)
    make_backup(tmp_path, "2026-10-23-1115", [], complete=False)
    reference = {}
    for row, rate, frequency in zip(rows, (48000, 46875), (440, 83)):
        t = np.arange(int(rate * 0.1)) / rate
        audio = 0.75 * np.sin(2 * np.pi * frequency * t) * np.exp(-15 * t)
        data = wav_bytes(audio.astype(np.float32), rate)
        (backup / "sounds" / row["file"]).write_bytes(data)
        decoded, rate = read_wav_bytes(data)
        fingerprint = [round(float(value), 4) for value in features(to_device_rate(decoded, rate))]
        reference[row["slot"]] = {"name": row["name"], "features": fingerprint}

    async def ready_preview(http, expected_backup):
        for _ in range(50):
            result = await command(http, "design_preview", design=design)
            status = result["fingerprints"]
            if status["ready"] and status["backup"] == expected_backup and len(result["similar"]) == 2:
                return result
            await asyncio.sleep(0.05)
        pytest.fail(f"backup fingerprints did not become ready: {status!r}")

    design = {"name": "bass comparison", "length": 0.12, "layers": [{"engine": "analog", "pitch": 84}]}

    async def scenario():
        async with backend(tmp_path) as (_, http):
            inactive = await command(http, "design_preview", design=design, similar=False)
            assert inactive["similar"] == []
            assert inactive["fingerprints"] == {"ready": False, "building": False, "sounds": 0, "backup": None}

            preview = await ready_preview(http, backup.name)
            assert preview["fingerprints"] == {"ready": True, "building": False, "sounds": 2, "backup": backup.name}
            wave, _ = read_wav_bytes(base64.b64decode(preview["wav"], validate=True))
            target = wave * 32768 / 32767
            expected = nearest(features(target), reference)
            for actual, match in zip(preview["similar"], expected):
                assert (actual["slot"], actual["name"]) == (match["slot"], match["name"])
                assert actual["distance"] == pytest.approx(match["distance"], abs=0.001)

            cache = json.loads((tmp_path / "fingerprints.json").read_text())
            assert cache["version"] == 2
            for slot, item in reference.items():
                assert cache["fingerprints"][str(slot)] == pytest.approx(item["features"], abs=0.0001)
            # The new manifest repeats the checksums without storing the old WAVs.
            reused = make_backup(tmp_path, "2026-10-23-1125", rows)
            refreshed = await ready_preview(http, reused.name)
            assert refreshed["similar"] == preview["similar"]

    asyncio.run(scenario())
