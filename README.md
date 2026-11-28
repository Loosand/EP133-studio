# EP-133 Studio

**Connect any AI Agent directly to your Teenage Engineering EP-133 K.O. II.**

[Live Website & 1:1 Interactive Demo](https://ep133-studio.vercel.app) · [简体中文说明](README.zh-CN.md) · [Notation](NOTATION.md) · [Device Setup](DEVICE.md) · [Sound Design](SOUND_DESIGN.md)

<p>
  <a href="https://ep133-studio.vercel.app">
    <img src="./screenshots/overview-new.png" alt="EP-133 Studio Beat Workbench: 1:1 EP-133 K.O. II hardware simulator, clean single-row top bar, and step sequencer" width="900">
  </a>
</p>

An open-source **EP-133 K.O. II MCP server**, **1:1 hardware simulator**, **46.875 kHz layered sound designer**, and **bilingual workbench** evolved from upstream [`benjaminr/mcp-koii`](https://github.com/benjaminr/mcp-koii). Works seamlessly with **Claude Code**, **Cursor**, **Antigravity**, **Windsurf**, **Codex**, **Claude Desktop**, or any MCP-compatible AI Agent—or standalone in your browser with built-in WebAudio synthesis.

```text
@bpm 92
@swing 58

kick:  x... ..x. x... ....
snare: .... x... .... x..o
hat:   x.x. x.x. x.x. x.xX
```

---

## What's New

- **Agent-Agnostic MCP Workflow**: Built to collaborate with *any* AI Agent over MCP (`koii_studio_server.py`)—your Agent authors patterns, layers multi-part arrangements, synthesizes/chops sounds, and loops changes seamlessly on bar boundaries while the Beat keeps playing.
- **1:1 EP-133 Hardware Surface (All Keys Active + QWERTY Pads)**: Switch Groups `A–D`, drag `VOLUME` / `X` / `Y` / `Fader`, latch `SHIFT` to glow secondary labels, toggle chromatic `KEYS` notes across the 12 pads, cycle `TIMING` grids (`1/8`–`1/32`), arm `RECORD` step-writes, and trigger pads directly from your computer keyboard (`123 / QWE / ASD / ZXC`).
- **Guide Mode & Pro Mode (`EN / 简体中文`)**: Auto-detects Chinese or English UI while preserving authentic hardware terms (`BPM`, `Swing`, `ADSR`, `Group A–D`, `MIDI`). Stay in **Guide Mode** for on-demand key explanations, `?` glossary popovers, and a collapsible quick-start strip—or flip to **Pro Mode** for a zero-clutter production bench.
- **5 Playable Beginner Lessons & 66-Icon Super Segment Atlas**: Press `?` anywhere to launch interactive hands-on lessons (one-click load playable 4/4 & Boom Bap demos), the 5-level `Project → Group → Pattern → Scene → Song` map, clickable official Super Segment display icon atlas, and searchable combo/FX/system cheatsheet.
- **Clean 45px Single-Row Header**: Idle USB-C live spectrum collapses into the topbar `USB` toggle, velocity `1–9` brushes and `MIDI / MusicXML` exports pack cleanly into menus, and card subtitles tuck away until editing layout.

---

## Views at a Glance

| View | Purpose | Highlights |
|------|---------|------------|
| **Beat** (`#beat`) | Rhythm & hardware jam | 1:1 EP-133 unit, Pattern Grid / SVG Music Score / Text Notation, bidirectional track↔pad highlight |
| **Song** (`#song`) | Arrangement & export | Vertical sections layering multiple patterns cleanly, synced text arrangement (`intro x2, verse+bass x4`), `.mid` & `.musicxml` export |
| **Sounds** (`#sounds`) | Synthesis, sampling & kits | 46.875 kHz 6-layer synth + FX chain, `Vary ×6`, `Morph`, USB audio bounce, OS 2.5 onset/even chopping, 12-pad Kits & Project 1–9 Pad Map |
| **Device** (`#device`) | Hardware ops & safety | MIDI port & clock state, live IN/OUT MIDI monitor, all 999 internal samples, mandatory checksum-verified backups, custom aliases |

<details>
<summary>More screenshots: Lessons & 66-Icon Screen Atlas, Sound Designer, and Song Arranger</summary>

#### 1. Interactive Lessons & Official 66-Icon Super Segment Atlas
<img src="./screenshots/guide-atlas.png" alt="Interactive Beginner Lessons and EP-133 Super Segment Screen Atlas" width="900">

#### 2. Pad Map & 46.875 kHz Sound Designer
<img src="./screenshots/sounds-new.png" alt="KOII Studio Sounds View: Pad Map and Sound Designer" width="900">

#### 3. Song Timeline & MIDI / MusicXML Export
<img src="./screenshots/song-new.png" alt="KOII Studio Song View: Timeline Arranger and MIDI / MusicXML Export" width="900">

</details>

---

## Install & Connect Any AI Agent

Requires **Python 3.9–3.12** and an optional EP-133 K.O. II over USB-C (without hardware, switch connection to **Browser simulator** for instant WebAudio drums & synth playback). The compiled React studio (`web/dist/`) ships ready to run.

```bash
git clone https://github.com/Loosand/EP133-studio.git
cd EP133-studio
uv venv --python 3.12 .venv
uv pip install -r requirements.txt
```

### Option A: Claude Code CLI
```bash
claude mcp add ep133-studio -- /ABSOLUTE/PATH/TO/EP133-studio/.venv/bin/python /ABSOLUTE/PATH/TO/EP133-studio/koii_studio_server.py
```

### Option B: Cursor / Antigravity / Windsurf / Claude Desktop (MCP JSON)
Add to your Agent's MCP server configuration:
```json
{
  "mcpServers": {
    "ep133-studio": {
      "command": "/ABSOLUTE/PATH/TO/EP133-studio/.venv/bin/python",
      "args": ["/ABSOLUTE/PATH/TO/EP133-studio/koii_studio_server.py"]
    }
  }
}
```

### Option C: Standalone Browser Mode (No AI Agent Required)
```bash
.venv/bin/python -m koii_studio.visualiser
```
Opens automatically at `http://127.0.0.1:8133` (or the next free port; override with `KOII_STUDIO_WEB_PORT`, disable with `KOII_STUDIO_WEB=off`).

---

## Typical Agent Workflow

Ask your Agent things like *"Connect to my EP-133, write a dusty 90 BPM boom-bap drum beat, add a bassline, and open the visualiser"*:

1. `connect()` finds your EP-133 USB MIDI port automatically, and `open_visualiser()` launches the live web studio.
2. Your Agent authors patterns in compact notation, validates via `check_pattern()`, and calls `play(..., loop=True)`.
3. Iterate conversationally while the beat plays—every updated `play` swaps seamlessly **at the end of the current loop**.
4. `save_pattern()` / `save_song()` persist your library to `~/.koii-studio/library.json`, and `export_midi()` / `export_musicxml()` export for your DAW or notation app.

---

## Notation Quick Reference

Full spec: **[NOTATION.md](NOTATION.md)**

| Syntax | Meaning |
|--------|---------|
| `kick: x...x...` | One line per sound; **one character = one step** (default 1/16) |
| `x` `X` `o` `1`–`9` | Hit (`100`), accent (`127`), ghost (`50`), velocity levels `1–9` |
| `.` `-` | Rest / hold previous note |
| `@bpm` `@swing` `@grid` | Tempo (`40–240`), Swing (`50–75`), step subdivision |
| `@map bass = ch2` + `bass notes: C1 Eb1 G0` | Pitched basslines & melodies on a dedicated MIDI channel |
| `verse x4, chorus+bass x2` | Section repeats (`xN`) and pattern layering (`+`) |

---

## Available MCP Tools (35+)

| Area | Tools |
|------|-------|
| **Connection** | `list_midi_ports`, `connect`, `disconnect`, `status`, `open_visualiser` |
| **Composition & Playback** | `check_pattern`, `play`, `stop`, `audition`, `save_pattern`, `save_song`, `show`, `list_library`, `delete` |
| **Export** | `export_midi`, `export_musicxml` |
| **Sound Design & Kits** | `sound_presets`, `sound_design_schema`, `design_sound`, `vary_sound`, `morph_sounds`, `save_design`, `list_designs`, `upload_design`, `change_sound_settings`, `make_kit`, `kit_status`, `chop_source` |
| **Device Samples, Pads & Packs** | `list_device_sounds`, `play_sample`, `backup_device`, `cancel_backup`, `upload_sample`, `delete_upload`, `open_project`, `get_pads`, `set_pad`, `undo_pad_change`, `list_packs`, `install_pack`, `remove_pack`, `pack_status` |
| **Kit Aliases** | `show_kit`, `set_alias`, `remove_alias`, `list_factory_sounds` |

---

## Repository Structure & Development

- `koii_studio/`: Python MCP server (`server.py`), notation parser, sequencer/player, sound design DSP (`synth/`), USB SysEx file & backup protocol (`files.py`, `backup.py`, `samples.py`), and HTTP/SSE visualiser backend (`visualiser.py`).
- `web/`: React 19 + TypeScript + Tailwind v4 + `@ui-sdk/react` studio workbench (`pnpm test:run`, `pnpm build`).
- `site/`: Next.js 15 promotional website & playable 1:1 WebAudio EP-133 workbench deployed at **[ep133-studio.vercel.app](https://ep133-studio.vercel.app)**.

```bash
# Python tests
.venv/bin/python -m pytest

# Web workbench tests & production build
pnpm --dir web install && pnpm --dir web test:run && pnpm --dir web build

# Website local build
pnpm --dir site install && pnpm --dir site build
```

---

## Acknowledgements & Disclaimer

- Built upon the upstream open-source foundation by [benjaminr/mcp-koii](https://github.com/benjaminr/mcp-koii) (`koii studio`, MIT License).
- Reverse-engineered EP-133 SysEx sample/pad protocol by [ep-series-sysex](https://github.com/kmorrill/ep-series-sysex) (MIT; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)).
- Inspired by [Teenage Engineering](https://teenage.engineering/) EP-133 K.O. II hardware & official guides, built on [MIDO](https://mido.readthedocs.io/) and the [Model Context Protocol](https://modelcontextprotocol.io/).

**Use at your own risk**: Besides MIDI notes, EP-133 Studio accesses EP-133 sample & pad storage via an undocumented USB protocol. It enforces full backups before uploads and verifies slot checksums, yet firmware differences could still affect device state. Close TE's EP Sample Tool while running EP-133 Studio. Licensed under the **[MIT License](LICENSE)**—not affiliated with or endorsed by Teenage Engineering AB.
