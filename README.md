# EP-133 Studio

**100% free, open-source pure-browser sampler workstation, Game Dev / Vibe Coding AI MIDI & SFX generator, and Teenage Engineering EP-133 K.O. II MCP companion.**

[**Launch Free Web Studio (`/studio`) →**](https://ep133-studio.vercel.app/studio) · [Website](https://ep133-studio.vercel.app) · [简体中文指南](README.zh-CN.md) · [Notation](NOTATION.md) · [Device Setup](DEVICE.md) · [Sound Design](SOUND_DESIGN.md)

<p>
  <a href="https://ep133-studio.vercel.app/studio">
    <img src="./screenshots/web-studio.png" alt="EP-133 Studio pure-web workstation: 1:1 hardware simulator, multi-bar Step Grid, and AI Composer copilot" width="960">
  </a>
</p>

> Open **[ep133-studio.vercel.app/studio](https://ep133-studio.vercel.app/studio)** to play a full 1:1 WebAudio beat & synth studio immediately in your browser (**zero download, zero Python, zero account**), export seamless `.wav` loops / standard `.mid` / WebAudio JS SFX for your games, or plug in a real EP-133 K.O. II over Chrome Web MIDI. For deep hardware automation & DSP synthesis, connect the local MCP server to **any AI Agent** (**Claude Code, Cursor, Antigravity, Windsurf, Codex, Claude Desktop**).

---

## Two Ways to Use EP-133 Studio

### Mode 1 · Zero-Install Pure Web Studio ([ep133-studio.vercel.app/studio](https://ep133-studio.vercel.app/studio))

Built for beatmakers without hardware, indie game devs / Vibe Coders, and hardware owners who want instant browser control:

- **1:1 Tactile WebAudio Simulator (`EP-133 STUDIO`)**: Interactive 3D rotary knobs (`VOLUME`, `X` BPM `40–240`, `Y` Swing `50–75%`), live `LEVEL` / `LPF` vertical fader sweep, `FX` stereo slapback delay, `KEYS` chromatic mode, `RECORD` live step-recording, and `123 / QWE / ASD / ZXC` QWERTY pad jamming.
- **Multi-Bar Sequencer & Local Library**: Toggle **1 / 2 / 4 bars** (`16 / 32 / 64` steps), per-track **Mute (`M`) / Solo (`S`)**, click-or-drag velocity brushes (`↻ x X o ·`), **two-way editable `@bpm` text notation**, and persistent browser `localStorage` project saves.
- **Custom WAV/MP3 Samples + Game Dev SFX Lab**: Drag and drop your own `.wav` / `.mp3` files onto any pad (auditioned live and baked into exports!), or sculpt retro **Chiptune & SFX** (`Coin`, `Jump`, `Laser`, `Explosion`, `UI Click`) with **1-click `Copy WebAudio JS`** zero-dependency code snippets for HTML5/Three.js/Godot web games.
- **Seamless `.WAV` & Standard `.MID` Export**: Offline `OfflineAudioContext` stereo rendering (`44.1 kHz`, 16-bit PCM) trimmed cleanly to loop boundaries for games/DAWs, plus SMF Format 0 `.mid` export and copyable notation.
- **AI Composer Copilot**:
  - **Free Zero-Config Templates**: Instant **Game Dev / Vibe Coding** loops (`8-Bit Boss Battle 142`, `Cyberpunk Chase 114`, `Indie Town 96`) and drum grooves (`Boom Bap 90`, `Four-on-Floor 118`, `Lo-Fi Rhodes 84`, `Ghost Break 96`, `Trap 808 140`).
  - **Live BYOK Chat & Free Paste Import**: Plug in your own OpenAI-compatible API key (stored strictly in your browser), or copy the built-in system prompt to ChatGPT/Claude for free and paste `@bpm` notation straight into the grid.
- **Chrome Web MIDI Hardware Sync**: Authorize USB MIDI directly in desktop Chrome / Edge / Arc—sequence a physical EP-133 from the browser and flash blue `#5394b5` LEDs when tapping physical hardware pads.

### Mode 2 · Local MCP Server & Deep Hardware Workbench

Run locally to unlock **35+ MCP tools** for coding & creative AI agents plus low-level hardware features:

- **Agent-Agnostic MCP Workflow**: Any MCP-speaking Agent authors strict notation, checks syntax with line/column diagnostics (`check_pattern`), swaps edits **seamlessly on bar boundaries** (`play(..., loop=True)`), layers song arrangements (`save_song`), and exports MusicXML scores.
- **46.875 kHz Layered Synth & OS 2.5 Auto-Chopper**: Multi-layer synth DSP (`Analog`, `FM`, `Pluck`, `Modal`, `Metal`, `Noise`, `Sample`), `Vary ×6` with locks, `Morph`, USB-C live audio bounce, and automatic transient slicing.
- **Mandatory Checksum-Verified SysEx Safety**: Inspect all 999 internal device slots, install standalone 12-pad kits / Project packs (`Project 1–9`), and enforce full device backups before writing custom samples.
- **Bilingual Guide & Pro Modes (`EN / 简体中文`) + 5 Playable Lessons**: Hover any control for manual tooltips, press `?` for 5 hands-on playable lessons and the interactive **Super Segment Screen Atlas**, or switch to **Pro Mode** for a zero-clutter workspace.

---

## Visual Tour

<details>
<summary>Open local workbench screenshots: Beat Studio, Lessons & Screen Atlas, Sound Designer, and Song Arranger</summary>

#### 1. Local Beat Workbench (1:1 EP-133 Unit + Step Grid)
<img src="./screenshots/overview-new.png" alt="EP-133 Studio Local Beat Workbench" width="900">

#### 2. Interactive Lessons & Official Super Segment Icon Atlas
<img src="./screenshots/guide-atlas.png" alt="Interactive Beginner Lessons and Super Segment Screen Atlas" width="900">

#### 3. Pad Map & 46.875 kHz Sound Designer
<img src="./screenshots/sounds-new.png" alt="Sounds View: Pad Map and Sound Designer" width="900">

#### 4. Song Timeline & MIDI / MusicXML Export
<img src="./screenshots/song-new.png" alt="Song View: Timeline Arranger and MIDI / MusicXML Export" width="900">

</details>

---

## Local MCP Quick Start (Optional — Web Studio Needs Zero Setup)

Requires **Python 3.9–3.12** (EP-133 hardware optional; compiled React frontend in `web/dist/` ships ready to run).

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

### Option B: Antigravity / Cursor / Windsurf / Claude Desktop (MCP JSON)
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

### Option C: Standalone Local Workbench (No AI Client)
```bash
.venv/bin/python -m koii_studio.visualiser
```
Opens automatically at `http://127.0.0.1:8133` (override port with `KOII_STUDIO_WEB_PORT`, disable browser tab with `--no-browser`).

---

## Notation Quick Reference

```text
@bpm 114
@swing 54
@grid 1/16

kick:     X...|....|X...|..o.
snare:    ....|X...|....|X..o
hat:      x.x.|x.x.|x.x.|x.xX
chipBass: X.x.|..x.|x...|..X.
```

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

## Monorepo Architecture & Development

- `site/`: Next.js 15 landing page (`/`) + pure-browser workstation (`/studio`) deployed at **[ep133-studio.vercel.app](https://ep133-studio.vercel.app)**.
- `web/`: React 19 + TypeScript + Tailwind v4 local workbench UI.
- `koii_studio/`: Python MCP server (`server.py`), notation parser, sequencer, DSP synth (`synth/`), USB SysEx protocol (`files.py`, `backup.py`, `samples.py`), and HTTP/SSE backend (`visualiser.py`).
- `crates/`: Rust rewrite crates (`koii-notation`, `koii-studio`, `koii-studio-server`) in active development.

```bash
# Website typecheck & build
pnpm --dir site run typecheck && pnpm --dir site run build

# Local workbench tests & build
pnpm --dir web install && pnpm --dir web test:run && pnpm --dir web build

# Python test suite
.venv/bin/python -m pytest
```

---

## Acknowledgements, License & Disclaimer

- Evolved from the upstream open-source project **[benjaminr/mcp-koii](https://github.com/benjaminr/mcp-koii)** (`koii studio`, MIT License).
- Reverse-engineered EP-133 SysEx file/pad protocol by **[ep-series-sysex](https://github.com/kmorrill/ep-series-sysex)** (MIT; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)).
- Built on Web Audio API, Web MIDI API, [MIDO](https://mido.readthedocs.io/), and the [Model Context Protocol](https://modelcontextprotocol.io/).

**100% Free, Educational & Open Source ([MIT License](LICENSE))**: EP-133 Studio is a free, non-commercial community project and is not affiliated with or endorsed by Teenage Engineering AB. All built-in browser sounds are procedurally synthesized in real time with zero factory sample files bundled. When connecting physical hardware over USB SysEx, keep full device backups and close Teenage Engineering's EP Sample Tool before writing slots.
