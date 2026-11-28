"""Replay the public backend contract against Python or KOII_MIGRATION_SERVER."""

import asyncio
import io
import json
import os
import re
import shlex
import socket
import sys
from contextlib import asynccontextmanager
from datetime import timedelta
from pathlib import Path
from urllib.parse import quote
from xml.etree import ElementTree

import anyio
import httpx
import mido
import pytest
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client


PYTHON_SERVER = (sys.executable, str(Path(__file__).resolve().parents[1] / "koii_studio_server.py"))
COMMAND_HEADERS = {"X-Koii-Studio": "1"}
TOOL_NAMES = set("""
    audition backup_device cancel_backup change_sound_settings check_pattern chop_source
    connect delete delete_upload design_sound disconnect export_midi export_musicxml get_pads
    install_pack kit_status list_designs list_device_sounds list_factory_sounds list_library
    list_midi_ports list_packs make_kit morph_sounds open_project open_visualiser pack_status
    play play_sample remove_alias remove_pack save_design save_pattern save_song set_alias
    set_pad show show_kit sound_design_schema sound_presets status stop undo_pad_change
    upload_design upload_sample vary_sound
""".split())
PROMPT_NAMES = {"design_a_sound", "device_guide", "make_a_beat", "notation_guide", "sound_design_guide"}
MCP_CATALOG = (
    Path(__file__).resolve().parents[1] / "crates" / "koii-studio-server" / "assets" / "mcp-catalog.json"
)

PATTERN = "@bpm 120\n@swing 60\n@map bass = ch2\nkick: X..o\nbass: .x-.\nbass notes: C1+Eb1"
INVALID_PATTERN = "kick: x.v.\nhat: x0.."
ISSUES = [
    {"line": 1, "column": 9, "message": "unknown step 'v'. Steps are x X o 1-9 (hits), . (rest), - (hold); "
                                         "spaces and | are ignored"},
    {"line": 2, "column": 7, "message": "'0' is not a step; use '.' for a rest or 1-9 for a level"},
]
NOTATION_ERROR = "\n".join(f"line {i['line']}, col {i['column']}: {i['message']}" for i in ISSUES)


async def tool_text(session, name, arguments=None):
    result = await session.call_tool(name, arguments)
    assert not result.isError, result.content
    assert len(result.content) == 1 and result.content[0].type == "text"
    return result.content[0].text


@asynccontextmanager
async def backend(home, *, reference=False):
    configured = os.environ.get("KOII_MIGRATION_SERVER")
    argv = PYTHON_SERVER if reference or configured is None else shlex.split(configured)
    assert argv, "KOII_MIGRATION_SERVER must contain an executable command"
    with socket.socket() as listener:
        listener.bind(("127.0.0.1", 0))
        port = listener.getsockname()[1]
    parameters = StdioServerParameters(command=argv[0], args=list(argv[1:]), env={
        "HOME": str(home),
        "KOII_STUDIO_HOME": str(home),
        "KOII_STUDIO_WEB_PORT": str(port),
        "KOII_STUDIO_WEB": "on",
    })
    # Process startup can contend with other builds. Startup performance is measured separately.
    with anyio.fail_after(90):
        async with stdio_client(parameters) as (read, write):
            async with ClientSession(read, write, read_timeout_seconds=timedelta(seconds=30)) as session:
                initialized = await session.initialize()
                assert initialized.serverInfo.name == "koii-studio"
                status = await tool_text(session, "status")
                visualiser = re.search(r"^visualiser: (http://127\.0\.0\.1:\d+/)$", status, re.MULTILINE)
                assert visualiser, f"the MCP process did not start the loopback visualiser: {status!r}"
                async with httpx.AsyncClient(base_url=visualiser.group(1), timeout=10, trust_env=False) as http:
                    yield session, http


def http_result(response):
    assert response.status_code == 200, response.text
    assert response.headers["content-type"].split(";")[0] == "application/json"
    assert response.headers["cache-control"] == "no-store"
    payload = response.json()
    assert payload["ok"] is True and set(payload) == {"ok", "result"}
    return payload["result"]


async def command(http, endpoint, **body):
    return http_result(await http.post(f"/api/{endpoint}", json=body, headers=COMMAND_HEADERS))


async def catalog(list_page, key):
    page = await list_page()
    items = list(getattr(page, key))
    while page.nextCursor is not None:
        page = await list_page(cursor=page.nextCursor)
        items.extend(getattr(page, key))
    return {entry.name: entry for entry in items}


def test_mcp_catalog_and_notation(tmp_path):
    async def scenario():
        async with backend(tmp_path) as (mcp, http):
            tools = await catalog(mcp.list_tools, "tools")
            assert set(tools) == TOOL_NAMES
            prompts = await catalog(mcp.list_prompts, "prompts")
            assert set(prompts) == PROMPT_NAMES
            frozen = json.loads(MCP_CATALOG.read_text())
            for field, entries in (("tools", tools), ("prompts", prompts)):
                assert {
                    name: item.model_dump(mode="json", by_alias=True, exclude_none=True)
                    for name, item in entries.items()
                } == {item["name"]: item for item in frozen[field]}
            assert await tool_text(mcp, "open_visualiser", {"open_browser": False}) == f"visualiser at {http.base_url}"
            prompt = await mcp.get_prompt("make_a_beat", {"style": "swing", "bpm": "96"})
            assert "a swing beat at around 96 BPM" in prompt.messages[0].content.text
            design_prompt = await mcp.get_prompt("design_a_sound", {"idea": "a dusted kick"})
            assert "with design_sound, and tell me" in design_prompt.messages[0].content.text
            checked = await mcp.call_tool("check_pattern", {"text": PATTERN})
            assert not checked.isError and len(checked.content) == 1
            assert checked.content[0].text == (
                "OK\n4 steps of 1/16 (1 beats) · 120 BPM · swing 60%\n"
                "  kick  A. (36)    X..o\n  bass  ch2        .x-.   C1+Eb1"
            )
            assert checked.structuredContent == {"result": checked.content[0].text}
            result = await mcp.call_tool("check_pattern", {"text": INVALID_PATTERN})
            assert result.isError and NOTATION_ERROR in result.content[0].text
            missing = await mcp.call_tool("check_pattern", {})
            assert missing.isError and "text" in missing.content[0].text

    asyncio.run(scenario())


def test_http_notation_and_exports(tmp_path):
    async def scenario():
        async with backend(tmp_path) as (_, http):
            page = await http.get("/")
            assert page.status_code == 200 and page.headers["content-type"].startswith("text/html")
            assert "<title>koii studio</title>" in page.text
            parsed = await command(http, "check", text=PATTERN)
            assert {key: value for key, value in parsed.items() if key not in {"tracks", "score"}} == {
                "bpm": 120, "swing": 60, "grid": "1/16", "steps_per_beat": 4, "step_beats": 0.25,
                "length": 4, "beats": 1, "maps": {"bass": "ch2"}, "warnings": [], "source": PATTERN,
            }
            assert parsed["tracks"] == [
                {"name": "kick", "target": {"kind": "pad", "label": "A.", "note": 36, "channel": None},
                 "symbols": list("X..o"), "notes": [], "midi_notes": [], "line": 4},
                {"name": "bass", "target": {"kind": "channel", "label": "ch2", "note": None, "channel": 2},
                 "symbols": list(".x-."), "notes": ["C1+Eb1"], "midi_notes": [[24, 27]], "line": 5},
            ]
            drums, bass = parsed["score"]["staves"]
            assert (drums["kind"], bass["kind"]) == ("drums", "pitched")
            hit = next(item for item in bass["bars"][0] if not item["rest"])
            assert (hit["start"], hit["length"], [head["midi"] for head in hit["heads"]]) == (0.25, 0.5, [24, 27])

            invalid = await http.post("/api/check", json={"text": INVALID_PATTERN}, headers=COMMAND_HEADERS)
            assert invalid.status_code == 400
            assert invalid.json() == {"ok": False, "error": NOTATION_ERROR, "issues": ISSUES}
            assert (await http.post("/api/stop", json={})).status_code == 403
            assert (await http.get("/api/state", headers={"Host": "nonlocal.invalid"})).status_code == 403
            assert (await http.post("/api/no_such_command", headers=COMMAND_HEADERS)).status_code == 404

            midi = await http.get(f"/api/midi?what={quote(PATTERN)}")
            assert midi.status_code == 200 and midi.headers["content-type"] == "audio/midi"
            assert midi.headers["content-disposition"] == 'attachment; filename="pattern.mid"'
            smf = mido.MidiFile(file=io.BytesIO(midi.content))
            assert smf.ticks_per_beat == 480 and len(smf.tracks) == 1
            track = smf.tracks[0]
            assert [message.type for message in track if message.is_meta] == ["track_name", "set_tempo", "end_of_track"]
            assert (track[0].name, track[1].tempo, track[1].time) == ("koii studio", 500000, 0)
            tick = 0
            events = []
            for message in track:
                tick += message.time
                if not message.is_meta:
                    events.append((tick, message.type, message.channel, message.note, message.velocity))
            assert tick == 480
            assert events == [
                (0, "note_on", 0, 36, 127), (144, "note_off", 0, 36, 0),
                (144, "note_on", 1, 24, 100), (144, "note_on", 1, 27, 100),
                (384, "note_off", 1, 24, 0), (384, "note_off", 1, 27, 0),
                (384, "note_on", 0, 36, 50), (480, "note_off", 0, 36, 0),
            ]

            xml = await http.get(f"/api/musicxml?what={quote(PATTERN)}")
            assert xml.status_code == 200 and xml.headers["content-type"] == "application/vnd.recordare.musicxml+xml"
            assert xml.headers["content-disposition"] == 'attachment; filename="pattern.musicxml"'
            score = ElementTree.fromstring(xml.content)
            assert score.tag == "score-partwise"
            assert [part.text for part in score.findall("./part-list/score-part/part-name")] == ["drums", "bass"]
            drum_part, bass_part = score.findall("./part")
            assert len(drum_part.findall("./measure/note/unpitched")) == 2
            measure = bass_part.find("./measure")
            divisions = int(measure.findtext("./attributes/divisions"))
            pitched = [note for note in measure.findall("./note") if note.find("./pitch") is not None]
            assert [(note.findtext("./pitch/step"), note.findtext("./pitch/alter", "0"),
                     note.findtext("./pitch/octave"), note.find("./chord") is not None,
                     int(note.findtext("./duration")) / divisions) for note in pitched] == [
                         ("C", "0", "1", False, 0.5), ("E", "-1", "1", True, 0.5),
                     ]

    asyncio.run(scenario())


def test_mcp_and_http_share_state_and_sse(tmp_path):
    async def scenario():
        async with backend(tmp_path) as (mcp, http):
            async with http.stream("GET", "/api/events") as stream:
                assert stream.status_code == 200 and stream.headers["content-type"].split(";")[0] == "text/event-stream"
                assert stream.headers["cache-control"] == "no-store"
                lines = stream.aiter_lines()
                assert await lines.__anext__() == "retry: 1000"
                assert await lines.__anext__() == ""
                await tool_text(mcp, "connect", {"port": "simulator", "channel": 5})
                state = http_result(await http.get("/api/state"))
                assert state["connection"] == {"connected": True, "port": "Browser simulator", "channel": 5,
                                               "simulated": True, "listening": False}
                await command(http, "play", what="@bpm 300\nkick: x.x.")

                events = []
                async for line in lines:
                    if line.startswith("data:"):
                        event = json.loads(line[5:])
                        assert isinstance(event["time"], (int, float)) and event["time"] > 0
                        events.append(event)
                        if event["type"] == "stopped":
                            break

            playing = [event for event in events if event["type"] in {"pass", "note", "stopped"}]
            assert [event["type"] for event in playing] == ["pass", "note", "note", "note", "note", "stopped"]
            first_pass = playing[0]
            assert (first_pass["number"], first_pass["duration"], first_pass["loop"]) == (1, 0.2, False)
            assert first_pass["info"]["order"] == [0]
            assert [(e["on"], e["note"], e["channel"], e["velocity"]) for e in playing[1:-1]] == [
                (True, 36, 5, 100), (False, 36, 5, 0), (True, 36, 5, 100), (False, 36, 5, 0),
            ]
            assert any(e["type"] == "connection" and e["simulated"] for e in events)
            assert any(e["type"] == "activity" and (e["source"], e["action"]) == ("claude", "connect") for e in events)
            state = http_result(await http.get("/api/state"))
            assert state["pass"] is None
            assert any((e.get("source"), e.get("action")) == ("browser", "play") for e in state["activity"])
            assert "channel 5" in await tool_text(mcp, "status")

    asyncio.run(scenario())


def test_library_is_readable_by_python_after_candidate_writes(tmp_path):
    async def scenario():
        async with backend(tmp_path, reference=True) as (mcp, _):
            await tool_text(mcp, "save_pattern", {"name": "Verse", "text": PATTERN})

        async with backend(tmp_path) as (mcp, http):
            state = http_result(await http.get("/api/state"))
            assert state["library"]["patterns"] == [
                {"name": "Verse", "text": PATTERN, "bpm": 120, "length": 4, "beats": 1, "tracks": ["kick", "bass"]},
            ]
            await command(http, "save_pattern", name="fill", text="@bpm 150\nsnare: xxxx")
            await tool_text(mcp, "save_song", {"name": "Beat", "arrangement": "verse x2, fill"})
            assert (await tool_text(mcp, "show", {"name": "FILL"})).startswith("pattern 'fill':")
            arrangement = await command(http, "arrangement", arrangement="beat")
            assert arrangement["order"] == [0, 0, 1]
            assert [(s["label"], s["bpm"], s["beats"]) for s in arrangement["sections"]] == [
                ("verse", 120, 1), ("fill", 150, 1),
            ]
            assert arrangement["seconds"] == pytest.approx(1.4)

        stored = json.loads((tmp_path / "library.json").read_text())
        assert stored["version"] == 1
        async with backend(tmp_path, reference=True) as (mcp, http):
            state = http_result(await http.get("/api/state"))
            assert state["library"]["songs"] == [{"name": "Beat", "arrangement": "verse x2, fill", "bpm": None}]
            assert PATTERN in await tool_text(mcp, "show", {"name": "VERSE"})
            assert "@bpm 150\nsnare: xxxx" in await tool_text(mcp, "show", {"name": "FILL"})

    asyncio.run(scenario())


def test_shared_library_across_interfaces_and_sse(tmp_path):
    async def scenario():
        async with backend(tmp_path) as (mcp, http):
            tools = await catalog(mcp.list_tools, "tools")
            assert {"check_pattern", "save_pattern", "save_song", "show", "export_midi", "export_musicxml"} <= set(tools)
            assert await tool_text(mcp, "open_visualiser", {"open_browser": False}) == f"visualiser at {http.base_url}"
            invalid = await mcp.call_tool("check_pattern", {"text": INVALID_PATTERN})
            assert invalid.isError and NOTATION_ERROR in invalid.content[0].text

            async with http.stream("GET", "/api/events") as stream:
                assert stream.status_code == 200 and stream.headers["cache-control"] == "no-store"
                lines = stream.aiter_lines()
                assert await lines.__anext__() == "retry: 1000"
                assert await lines.__anext__() == ""
                await command(http, "save_pattern", name="Verse", text=PATTERN)
                saved = await tool_text(mcp, "save_song", {"name": "Song", "arrangement": "verse x2", "bpm": 96})
                assert saved == "saved song 'Song'\n  verse ×2  (1 beats @ 96 BPM)\ntotal 1.2s"

                events = []
                async for line in lines:
                    if line.startswith("data:"):
                        events.append(json.loads(line[5:]))
                        if len(events) == 4:
                            break
                assert [event["type"] for event in events] == ["library", "activity", "library", "activity"]
                assert [(event["source"], event["action"]) for event in events if event["type"] == "activity"] == [
                    ("browser", "save_pattern"), ("claude", "save_song"),
                ]

            assert PATTERN in await tool_text(mcp, "show", {"name": "VERSE"})
            state = http_result(await http.get("/api/state"))
            assert state["library"]["songs"] == [{"name": "Song", "arrangement": "verse x2", "bpm": 96}]
            assert (await command(http, "arrangement", arrangement="song"))["order"] == [0, 0]

            async with http.stream("GET", "/api/events") as stream:
                lines = stream.aiter_lines()
                assert await lines.__anext__() == "retry: 1000"
                assert await lines.__anext__() == ""
                assert await tool_text(mcp, "set_alias", {"name": "Clave", "target": "A1"}) == "'clave' now plays A1"
                async for line in lines:
                    if line.startswith("data:"):
                        assert json.loads(line[5:])["type"] == "library"
                        break
                else:
                    pytest.fail("the reconnected stream did not receive the library event")
            assert http_result(await http.get("/api/state"))["kit"]["custom"] == {"clave": "A1"}

            for name, suffix, kind in (("export_midi", "mid", "midi"), ("export_musicxml", "musicxml", "musicxml")):
                assert (await tool_text(mcp, name, {"what": "verse", "filename": "example"})).startswith("wrote ")
                downloaded = await http.get(f"/api/{kind}?what=verse")
                assert downloaded.status_code == 200
                assert (tmp_path / "exports" / f"example.{suffix}").read_bytes() == downloaded.content

    asyncio.run(scenario())


def test_read_only_device_controls_and_beat_prompt(tmp_path):
    async def scenario():
        folder = tmp_path / "backups" / "2026-11-28-120000"
        folder.mkdir(parents=True)
        (folder / "manifest.json").write_text('{"format": 1, "complete": true}')
        incomplete = folder.with_name("2026-11-29-120000")
        incomplete.mkdir()
        (incomplete / "manifest.json").write_text('{"format": 1, "complete": false}')

        async with backend(tmp_path) as (mcp, http):
            assert await command(http, "backup_status") == {
                "running": False, "stage": None, "done": 0, "total": 0, "message": "", "latest": str(folder),
            }
            assert f"backups: latest complete backup: {folder}" in await tool_text(mcp, "status")
            assert await tool_text(mcp, "cancel_backup") == "no backup is running"
            prompt = await mcp.get_prompt("make_a_beat", {"style": "swing", "bpm": "96"})
            assert "a swing beat at around 96 BPM" in prompt.messages[0].content.text
            kit = await tool_text(mcp, "show_kit")
            assert "MICRO KICK" in kit

    asyncio.run(scenario())


def test_loop_switch_and_immediate_stop_release_notes(tmp_path):
    async def scenario():
        async with backend(tmp_path) as (mcp, http):
            await tool_text(mcp, "connect", {"port": "simulator"})
            for name, sound in (("Verse", "kick"), ("Fill", "snare"), ("Bridge", "hat")):
                await command(http, "save_pattern", name=name, text=f"@bpm 120\n@grid 1/4\n{sound}: x---")

            async with http.stream("GET", "/api/events") as stream:
                lines = stream.aiter_lines()
                assert await lines.__anext__() == "retry: 1000"
                assert await lines.__anext__() == ""

                async def until(matches):
                    events = []
                    async for line in lines:
                        if line.startswith("data:"):
                            event = json.loads(line[5:])
                            events.append(event)
                            if matches(event):
                                return events
                    pytest.fail("the playback event stream ended early")

                def is_note(event, note, on=True):
                    return event["type"] == "note" and event["note"] == note and event["on"] is on

                await tool_text(mcp, "play", {"what": "Verse", "loop": True})
                await until(lambda event: is_note(event, 36))
                assert (await tool_text(mcp, "play", {"what": "Fill"})).startswith("queued 'Fill'")
                switched = await until(lambda event: is_note(event, 39))
                assert any(event["type"] == "queued" for event in switched)
                release = next(i for i, event in enumerate(switched) if is_note(event, 36, False))
                next_pass = next(i for i, event in enumerate(switched) if event["type"] == "pass")
                assert release < next_pass
                assert switched[next_pass]["label"] == "Fill" and switched[next_pass]["loop"] is True
                assert http_result(await http.get("/api/state"))["pass"]["label"] == "Fill"

                assert (await command(http, "play", what="Bridge", loop=True, now=True)).startswith("playing 'Bridge'")
                replaced = await until(lambda event: is_note(event, 43))
                assert any(is_note(event, 39, False) for event in replaced)
                assert await tool_text(mcp, "stop") == "stopped"
                stopped = await until(lambda event: event["type"] == "stopped")
                assert any(is_note(event, 43, False) for event in stopped)
                assert await tool_text(mcp, "stop") == "nothing was playing"

            assert http_result(await http.get("/api/state"))["pass"] is None
            assert await tool_text(mcp, "disconnect") == "disconnected from 'Browser simulator'"

    asyncio.run(scenario())


def test_sound_design_setup_and_library(tmp_path):
    from koii_studio.synth import presets
    from koii_studio.synth.designs import DesignStore
    from koii_studio.synth.schema import DesignError, default_design, schema, validate

    async def scenario():
        store = DesignStore(tmp_path)
        name = store.save(presets.preset("kick"), "Existing Kick")
        store.link_slot(name, 601)
        sources = tmp_path / "sources"
        sources.mkdir()
        recording = {"name": "Recording", "origin": "recording", "seconds": 0.1, "channels": 1}
        (sources / "index.json").write_text(json.dumps({"old-source": recording}))

        expected = {**schema(), "presets": presets.catalogue(), "kit_styles": list(presets.KIT_STYLES)}
        async with backend(tmp_path) as (mcp, http):
            controls = await command(http, "design_schema")
            assert controls == expected
            assert list(controls["engines"]) == list(expected["engines"])
            assert list(controls["effects"]) == list(expected["effects"])
            assert json.loads(await tool_text(mcp, "sound_design_schema")) == expected
            assert json.loads(await tool_text(mcp, "sound_presets")) == {
                "presets": expected["presets"], "kit_styles": expected["kit_styles"],
            }
            assert await command(http, "design_new") == validate(default_design())
            for group in expected["presets"].values():
                for preset in group:
                    assert await command(http, "design_preset", name=preset) == validate(presets.preset(preset))

            assert await command(http, "design_for_slot", slot=601) == store.get(name)
            assert await command(http, "design_for_slot", slot=602) is None
            invalid_designs = [
                [],
                {"layers": [{"params": {"width": -1}}]},
                {"layers": [{"engine": "sample", "params": {"start": 0.8, "end": 0.2}}]},
                {"layers": [{"amp": {"bogus": 1}}]},
                {"layers": [{}], "effects": [{"type": "delay", "mix": True}]},
                {"layers": [{}], "instrument": {"root": False}},
            ]
            for invalid_design in invalid_designs:
                with pytest.raises(DesignError) as error:
                    validate(invalid_design)
                response = await http.post("/api/design_save", headers=COMMAND_HEADERS, json={
                    "design": invalid_design,
                })
                assert response.status_code == 400
                assert response.json() == {"ok": False, "error": str(error.value)}

            with pytest.raises(KeyError) as unknown_preset:
                presets.preset("no such preset")
            response = await http.post("/api/design_preset", headers=COMMAND_HEADERS, json={"name": "no such preset"})
            assert response.status_code == 500
            assert response.json() == {"ok": False, "error": f"KeyError: {unknown_preset.value}"}

            assert await command(http, "design_save", design={"name": "Saved via HTTP", "layers": [{}]}) == "saved via http"
            assert await command(http, "design_get", name="saved via HTTP") == validate({
                "name": "saved via http", "layers": [{}],
            })
            assert await command(http, "design_delete", name="saved via http") is None

            async with http.stream("GET", "/api/events") as stream:
                lines = stream.aiter_lines()
                assert await lines.__anext__() == "retry: 1000"
                assert await lines.__anext__() == ""
                design = {"layers": [{"engine": "sample", "params": {"source": "old-source"}}],
                          "stereo": "yes", "notes": "saved in the candidate", "instrument": {"root": 48}}
                assert await tool_text(mcp, "save_design", {"design": design, "name": " Existing   KICK "}) == (
                    "saved design 'existing kick'"
                )
                async for line in lines:
                    if line.startswith("data:"):
                        event = json.loads(line[5:])
                        assert (event["type"], event["stage"]) == ("designs", "changed")
                        break

            expected_design = {**validate(design), "name": name}
            assert await command(http, "design_get", name="Existing KICK") == expected_design
            assert await command(http, "design_for_slot", slot=601) == expected_design
            listing = json.loads(await tool_text(mcp, "list_designs"))
            assert listing == {
                "designs": store.list(), "sources": [{"id": "old-source", **recording}],
            }
            assert await command(http, "design_library") == listing

        assert store.get(name) == expected_design
        assert store.slots_of(name) == [601]
        async with backend(tmp_path) as (_, http):
            assert await command(http, "design_delete", name=name) is None
            assert await command(http, "design_for_slot", slot=601) is None
        assert store.list() == []

    asyncio.run(scenario())


def assert_audio_matches(actual, expected):
    import base64
    import math
    import wave

    import numpy as np

    def read_wav(encoded):
        with wave.open(io.BytesIO(base64.b64decode(encoded, validate=True))) as reader:
            format_ = reader.getframerate(), reader.getnchannels(), reader.getsampwidth(), reader.getnframes()
            return format_, np.frombuffer(reader.readframes(reader.getnframes()), dtype="<i2").astype(np.int32)

    expected_format, expected_pcm = read_wav(expected["wav"])
    actual_format, actual_pcm = read_wav(actual["wav"])
    assert actual_format == expected_format
    assert np.max(np.abs(actual_pcm - expected_pcm)) <= 1

    report, baseline = actual["analysis"], expected["analysis"]
    assert set(report) == set(baseline)
    for key in ("channels", "seconds", "spectrum_range", "spectrogram_range"):
        assert report[key] == baseline[key]
    assert abs(report["peak_db"] - baseline["peak_db"]) < 0.05
    assert abs(report["rms_db"] - baseline["rms_db"]) < 0.05
    assert abs(report["lufs"] - baseline["lufs"]) < 0.05
    assert report["brightness"] == pytest.approx(baseline["brightness"], abs=0.25)
    assert report["attack"] == pytest.approx(baseline["attack"], abs=1 / 46875)
    assert report["decay"] == pytest.approx(baseline["decay"], abs=1 / 46875)
    assert report["pitch"]["confidence"] == pytest.approx(baseline["pitch"]["confidence"], abs=0.001)
    if baseline["pitch"]["frequency"] is None:
        assert report["pitch"]["frequency"] is None
    else:
        assert report["pitch"]["name"] == baseline["pitch"]["name"]
        cents = 1200 * math.log2(report["pitch"]["frequency"] / baseline["pitch"]["frequency"])
        assert abs(cents) < 5
    for key in ("spectrum", "spectrogram"):
        actual_bands = np.asarray(report[key])
        expected_bands = np.asarray(baseline[key])
        assert actual_bands.shape == expected_bands.shape
        audible = expected_bands >= -70
        assert np.allclose(actual_bands[audible], expected_bands[audible], atol=0.2, rtol=0)




def assert_sound_preview_matches(actual, expected):
    assert actual["design"] == expected["design"]
    assert actual["device"] == expected["device"]
    assert actual["similar"] == expected["similar"] == []
    assert actual["fingerprints"] == expected["fingerprints"]
    assert_audio_matches(actual, expected)


def test_analog_and_fm_preview_matches_python(tmp_path):
    from koii_studio.events import EventBus
    from koii_studio.sound_design import SoundDesigner
    from koii_studio.synth import presets

    async def scenario():
        reference = SoundDesigner(EventBus(), tmp_path, None)
        stereo = {
            "length": 0.43,
            "stereo": True,
            "normalise": -3,
            "instrument": {"root": 48, "tempo": "bpm", "bpm": 96, "bars": 1.5},
            "layers": [
                {"engine": "analog", "pitch": 220, "pan": -0.5,
                 "params": {"wave": "pulse", "width": 0.35},
                 "pitch_env": {"amount": 1.5, "time": 110},
                 "lfos": [{"target": "pan", "shape": "triangle", "depth": 0.3}]},
                {"engine": "fm", "pitch": 220, "pan": 0.6, "delay": 25, "level": 0.4,
                 "params": {"index2": 0.45},
                 "lfos": [{"target": "amp", "shape": "saw", "depth": 0.2, "fade": 50}]},
            ],
            "effects": [{"type": "eq", "low": 1.5}, {"type": "width", "haas": 2.0}],
        }
        effects = {
            "length": 0.31,
            "layers": [
                {"engine": "analog", "pitch": 168, "params": {"wave": "square"},
                 "amp": {"hold": 15, "sustain": 0.6},
                 "filter": {"type": "bandpass", "cutoff": 1200, "end": 420},
                 "lfos": [{"target": "cutoff", "shape": "square", "depth": 0.06},
                          {"target": "pitch", "shape": "sine", "depth": 0.02}]},
            ],
            "effects": [{"type": "compressor", "threshold": -16}, {"type": "transient"},
                        {"type": "lofi", "mix": 0.4}, {"type": "delay", "time": 38}],
        }
        designs = [{"layers": [{}]}, {"length": 0.02, "layers": [{}]}, stereo, effects] + [
            presets.preset(name) for name in ("sub bass", "acid bass", "fm bass", "electric piano")
        ]
        async with backend(tmp_path) as (_, http):
            for index, design in enumerate(designs):
                expected = reference.preview(design, similar=index == 0)
                options = {} if index == 0 else {"similar": False}
                actual = await command(http, "design_preview", design=design, **options)
                assert_sound_preview_matches(actual, expected)

    asyncio.run(scenario())


@pytest.mark.parametrize("group", ["drums", "instruments", "fx"])
def test_procedural_preset_previews_match_python(tmp_path, group):
    from koii_studio.events import EventBus
    from koii_studio.sound_design import SoundDesigner
    from koii_studio.synth import presets

    async def scenario():
        reference = SoundDesigner(EventBus(), tmp_path, None)
        async with backend(tmp_path) as (_, http):
            for name in presets.catalogue()[group]:
                design = presets.preset(name)
                expected = reference.preview(design, similar=False)
                actual = await command(http, "design_preview", design=design, similar=False)
                try:
                    assert_sound_preview_matches(actual, expected)
                except AssertionError as error:
                    raise AssertionError(f"preset {name!r}: {error}") from error

    asyncio.run(scenario())


def test_seeded_stereo_preview_matches_python(tmp_path):
    from koii_studio.events import EventBus
    from koii_studio.sound_design import SoundDesigner

    design = {
        "name": "随机钢琴 🎹", "length": 0.32, "stereo": True,
        "notes": 'Escape " / \\ and CJK 中文.',
        "layers": [
            {"engine": "analog", "pitch": 110, "amp": {"attack": 0.00001},
             "filter": {"type": "lowpass", "cutoff": 1500, "end": 950},
             "params": {"wave": "pulse", "voices": 3, "detune": 13},
             "lfos": [{"shape": "random", "target": "pitch", "rate": 12, "depth": 0.015},
                      {"shape": "random", "target": "cutoff", "rate": 7, "depth": 0.1},
                      {"shape": "random", "target": "pan", "rate": 16, "fade": 92}]},
            {"engine": "noise", "delay": 15, "level": 0.06,
             "params": {"colour": "blue"},
             "lfos": [{"shape": "random", "target": "amp", "rate": 11}]},
        ],
        "effects": [{"type": "lofi", "noise": 0.05, "mix": 0.3}, {"type": "reverb", "decay": 0.4}],
    }

    async def scenario():
        reference = SoundDesigner(EventBus(), tmp_path, None).preview(design, similar=False)
        async with backend(tmp_path) as (_, http):
            first = await command(http, "design_preview", design=design, similar=False)
            second = await command(http, "design_preview", design=design, similar=False)
            assert first == second
            assert_sound_preview_matches(first, reference)

    asyncio.run(scenario())


def test_existing_recording_and_backup_preview_matches_python(tmp_path):
    import struct

    import numpy as np

    from koii_studio.events import EventBus
    from koii_studio.sound_design import SoundDesigner
    from koii_studio.synth.edit import wav_bytes
    from koii_studio.synth.sources import SourceStore

    rate = 46_875
    t = np.arange(18_750) / rate
    left = (0.6 * np.sin(2 * np.pi * 220 * t) * np.exp(-t * 2)).astype(np.float32)
    right = (0.3 * np.cos(2 * np.pi * 330 * t) * np.exp(-t * 3)).astype(np.float32)
    left[:700] = 0
    right[:700] = 0
    # A second attack exercises the onset positions returned by the source API.
    left[8000:8400] = right[8000:8400] = 0
    left[8400:8450] += 0.75
    record = SourceStore(tmp_path).add(np.stack([left, right]), "Previous recording", "recording")
    source_id = record["id"]

    backup = tmp_path / "backups" / "2026-01-05-100001"
    (backup / "sounds").mkdir(parents=True)
    (backup / "manifest.json").write_text('{"format": 1, "complete": true}')
    backup_t = np.arange(14_000) / 44_100
    payload = (0.55 * np.sin(2 * np.pi * 261.63 * backup_t) * np.exp(-backup_t)).astype(np.float32)
    (backup / "sounds" / "018 Backup Sample.wav").write_bytes(wav_bytes(payload, 44_100))
    later = backup.with_name("2026-01-06-100001")
    later.mkdir()
    (later / "manifest.json").write_text('{"format": 1, "complete": false}')

    # A float WAV from an older index entry also takes the original-rate polyphase path.
    float_t = np.arange(10_000) / 48_000
    float_audio = np.asarray(0.33 * np.sin(2 * np.pi * 312 * float_t), dtype="<f4").tobytes()
    fmt = struct.pack("<HHIIHH", 3, 1, 48_000, 192_000, 4, 32)
    chunks = b"fmt " + struct.pack("<I", len(fmt)) + fmt + b"data" + struct.pack("<I", len(float_audio)) + float_audio
    sources = tmp_path / "sources"
    (sources / "float-source.wav").write_bytes(b"RIFF" + struct.pack("<I", len(chunks) + 4) + b"WAVE" + chunks)
    index_path = sources / "index.json"
    entries = json.loads(index_path.read_text())
    entries["float-source"] = {"name": "Old float recording", "seconds": 0.208, "origin": "file", "channels": 1}
    index_path.write_text(json.dumps(entries))
    snapshot = index_path.read_bytes()

    async def scenario():
        reference = SoundDesigner(EventBus(), tmp_path, None)
        edits = [
            {"op": "trim_silence"}, {"op": "trim", "start": 0.01, "end": 0.25},
            {"op": "mono"}, {"op": "gain", "db": -3}, {"op": "reverse"},
            {"op": "fade", "in": 0.005, "out": 0.03}, {"op": "normalise", "peak": -2},
        ]
        async with backend(tmp_path) as (_, http):
            for id_, steps in [(source_id, []), (source_id, edits), ("slot:018", []), ("float-source", [])]:
                actual = await command(http, "source_get", id=id_, edits=steps)
                expected = reference.source_audio(id_, steps)
                assert actual["info"] == expected["info"]
                assert actual["onsets"] == expected["onsets"]
                assert actual["fits_device"] == expected["fits_device"]
                assert_audio_matches(actual, expected)

            for id_, mode, reverse in [(source_id, "play", "no"), ("slot:018", "play", "yes"),
                                       ("slot:018", "granular", "yes"), ("float-source", "granular", "no")]:
                name = f"Sample {id_} {mode}"
                design = await command(http, "source_design", id=id_, name=name)
                assert design == reference.sample_design(id_, name)
                layer = design["layers"][0]
                layer["params"].update(mode=mode, reverse=reverse, start=0.08, end=0.84,
                                       grain=48, density=42, spray=0.15, grain_pitch=2)
                layer["pitch"] = 247
                layer["pitch_env"] = {"amount": 1.0, "time": 120}
                actual = await command(http, "design_preview", design=design, similar=False)
                expected = reference.preview(design, similar=False)
                assert_sound_preview_matches(actual, expected)

            for id_, message in [
                ("unknown-source", "no source 'unknown-source'"),
                ("slot:zero", "'slot:zero' isn't a slot number"),
                ("slot:19", "slot 19 isn't in the latest backup"),
            ]:
                response = await http.post("/api/source_get", headers=COMMAND_HEADERS, json={"id": id_})
                assert response.status_code == 400
                assert response.json() == {"ok": False, "error": message}

        assert index_path.read_bytes() == snapshot

    asyncio.run(scenario())
