"""Replay sampler workflows against Python and the candidate selected by the contract harness."""

import asyncio
import base64
import io
import json
import wave

import numpy as np

from koii_studio.events import EventBus
from koii_studio.sound_design import SoundDesigner
from koii_studio.synth.edit import wav_bytes
from koii_studio.synth.sources import SourceStore
from test_backend_contract import COMMAND_HEADERS, backend, command


RATE = 46875


def without_timestamp(entry):
    return {key: value for key, value in entry.items() if key != "created"}


def encoded(audio, rate=RATE):
    return base64.b64encode(wav_bytes(audio, rate)).decode()


def unpack_pcm(wav):
    with wave.open(io.BytesIO(base64.b64decode(wav, validate=True))) as reader:
        format_ = reader.getframerate(), reader.getnchannels(), reader.getsampwidth(), reader.getnframes()
        return format_, np.frombuffer(reader.readframes(reader.getnframes()), dtype="<i2").astype(np.int32)


def voices(frames, rate):
    seconds = np.arange(frames) / rate
    left = 0.55 * np.sin(2 * np.pi * 233 * seconds) * np.exp(-seconds * 1.1)
    right = 0.4 * np.cos(2 * np.pi * 311 * seconds) * np.exp(-seconds * 0.3)
    return np.stack([left, right]).astype(np.float32)


def test_source_import_edit_rename_slice_and_delete(tmp_path):
    async def scenario():
        reference_home = tmp_path / "reference"
        application_home = tmp_path / "application"
        reference = SoundDesigner(EventBus(), reference_home, None)
        wav = encoded(voices(34_000, 44_100), 44_100)
        async with backend(application_home) as (_, http):
            target = await command(http, "source_add", wav=wav, name="Old tape", origin="file")
            original = reference.add_source(wav, "Old tape", "file")
            assert without_timestamp(target) == without_timestamp(original)
            source = target["id"]
            target_wav = application_home / "sources" / f"{source}.wav"
            original_bytes = target_wav.read_bytes()
            assert original_bytes == (reference_home / "sources" / f"{source}.wav").read_bytes()

            edits = [
                {"op": "trim", "start": 0.05, "end": 0.54},
                {"op": "reverse"}, {"op": "fade", "out": 0.02}, {"op": "gain", "db": -3},
            ]
            target = await command(http, "source_save_edit", id=source, edits=edits)
            expected = reference.save_edit(source, edits)
            assert without_timestamp(target) == without_timestamp(expected)
            assert target_wav.read_bytes() == original_bytes

            for options in [{"slices": 3}, {"starts": [-0.1, 0, 0.18, 0.18, 0.37, 99.0]}]:
                pieces = await command(http, "source_chop", id=source, edits=edits, **options)
                expected = reference.chop(source, edits, **options)
                assert len(pieces) == len(expected) == 3
                assert list(map(without_timestamp, pieces)) == list(map(without_timestamp, expected))

            name = "气氛 🎹" * 12
            renamed = await command(http, "source_rename", id=source, name=name)
            assert without_timestamp(renamed) == without_timestamp(reference.sources.rename(source, name))
            # A fresh Python process/store can read the migrated index and sample bytes.
            reopened = SourceStore(application_home)
            assert reopened.info(source)["name"] == name[:40]
            np.testing.assert_allclose(reopened.load(source), SourceStore(reference_home).load(source), atol=0, rtol=0)

            assert await command(http, "source_delete", id=source) is None
            assert not target_wav.exists()
            assert source not in json.loads((application_home / "sources/index.json").read_text())
            missing = await http.post("/api/source_get", headers=COMMAND_HEADERS, json={"id": source})
            assert missing.status_code == 400
            assert missing.json()["error"] == f"no source '{source}'"

    asyncio.run(scenario())


def test_pitch_stretch_and_bounce_match_python(tmp_path):
    async def scenario():
        reference = SoundDesigner(EventBus(), tmp_path / "reference", None)
        application_home = tmp_path / "application"
        tone = voices(32_000, RATE)
        source_wav = encoded(tone)
        expected_source = reference.add_source(source_wav, "voices")["id"]

        times = np.arange(RATE) / RATE
        delayed = np.zeros((1, times.size), dtype=np.float32)
        attack = 3400
        delayed[0, attack:] = 0.8 * np.sin(2 * np.pi * 420 * times[: times.size - attack])
        bounce_wav = encoded(delayed)
        async with backend(application_home) as (_, http):
            actual_source = (await command(http, "source_add", wav=source_wav, name="voices"))["id"]
            assert actual_source == expected_source
            for edits in [
                [{"op": "stretch", "factor": 1.37}],
                [{"op": "pitch", "semitones": -12.0}],
                [{"op": "pitch", "semitones": 3.5, "keep_length": False}],
            ]:
                expected = reference.source_audio(expected_source, edits)
                actual = await command(http, "source_get", id=actual_source, edits=edits)
                expected_format, expected_pcm = unpack_pcm(expected["wav"])
                actual_format, actual_pcm = unpack_pcm(actual["wav"])
                assert actual_format == expected_format
                assert np.max(np.abs(actual_pcm - expected_pcm)) <= 1

            bounce = await command(http, "bounce_save", wav=bounce_wav, name="bar",
                                   bars=0.5, bpm=180, latency=0.068)
            expected = reference.save_bounce(bounce_wav, "bar", 0.5, 180, latency=0.068)
            assert without_timestamp(bounce) == without_timestamp(expected)
            assert bounce["origin"] == "bounce"
            assert bounce["seconds"] == 0.667

            drums = np.zeros((1, RATE), dtype=np.float32)
            attack = np.linspace(1, 0, 1024, dtype=np.float32) * np.sin(2 * np.pi * 173 * times[:1024])
            for start in (1024, 11_000, 23_000):
                drums[0, start:start + 1024] = attack
            drum_wav = encoded(drums)
            saved = await command(http, "source_add", wav=drum_wav, name="hits")
            expected_source = reference.add_source(drum_wav, "hits")
            assert saved["id"] == expected_source["id"]
            pieces = await command(http, "source_chop", id=saved["id"], sensitivity=0.72)
            expected = reference.chop(expected_source["id"], sensitivity=0.72)
            assert len(pieces) == len(expected) == 3
            assert list(map(without_timestamp, pieces)) == list(map(without_timestamp, expected))

    asyncio.run(scenario())
