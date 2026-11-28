"""Replay the Python WAV conversion contract against the Rust PCM converter."""

import os
import random
import subprocess
import wave
from pathlib import Path

import pytest

from koii_studio.audio import wav_for_device


@pytest.fixture(scope="module")
def rust_wav():
    binary = os.environ.get("KOII_WAV_ORACLE")
    if binary is None:
        pytest.skip("set KOII_WAV_ORACLE to the compiled wav-oracle example")
    return Path(binary).resolve(strict=True)


@pytest.mark.parametrize("width,channels,rate,stereo", [
    (1, 1, 44100, False),
    (2, 1, 48000, False),
    (2, 2, 44100, True),
    (3, 2, 48000, False),
    (4, 3, 32000, True),
    (4, 1, 46875, False),
])
def test_rust_wav_conversion_preserves_python_pcm(rust_wav, tmp_path, width, channels, rate, stereo):
    path = tmp_path / "clip.wav"
    bits = width * 8
    rng = random.Random(11)
    values = [rng.randrange(1 << bits) for _ in range(137 * channels)]
    values[:4] = [0, (1 << bits) - 1, 1 << (bits - 1), (1 << (bits - 1)) - 1]
    with wave.open(str(path), "wb") as fixture:
        fixture.setnchannels(channels)
        fixture.setsampwidth(width)
        fixture.setframerate(rate)
        fixture.writeframes(b"".join(value.to_bytes(width, "little") for value in values))

    expected, _, _ = wav_for_device(path, keep_stereo=stereo)
    args = [str(rust_wav), str(path), *(["--stereo"] if stereo else [])]
    actual = subprocess.run(args, check=True, capture_output=True, timeout=20).stdout
    assert actual == expected
