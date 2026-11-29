<p align="center">
  <a href="https://ep133-studio.vercel.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./docs/assets/logo-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset="./docs/assets/logo.svg" />
      <img alt="EP-133 Studio" src="./docs/assets/logo.svg" width="260" />
    </picture>
  </a>
</p>
<p align="center">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-231f20?style=flat-square" /></a>
  <a href="https://ep133-studio.vercel.app"><img alt="Online Preview" src="https://img.shields.io/badge/preview-ep133--studio.vercel.app-f15a22?style=flat-square" /></a>
  <a href="README.zh-CN.md"><img alt="简体中文" src="https://img.shields.io/badge/docs-%E7%AE%80%E4%BD%93%E4%B8%AD%E6%96%87-5394b5?style=flat-square" /></a>
</p>

# EP-133 Studio

An open-source MCP server, 1:1 hardware workbench, and 46.875 kHz sound designer connecting any AI Agent directly to your Teenage Engineering EP-133 K.O. II.

Connect **Claude Code**, **Cursor**, **Antigravity**, **Windsurf**, **Codex**, or **Claude Desktop** over USB-C MIDI and Audio. Your Agent writes beats and arrangements in compact [step notation](docs/en/NOTATION.md), designs or auto-chops [layered instruments](docs/en/SOUND_DESIGN.md), and hot-swaps edits cleanly on bar boundaries without stopping the groove.

Prefer hardware setup details or a quick browser tryout first? Read [DEVICE.md](docs/en/DEVICE.md), switch on the built-in browser simulator when traveling light, or explore the experimental preview at [ep133-studio.vercel.app](https://ep133-studio.vercel.app).

<p align="center">
  <img src="./screenshots/en/overview.png" alt="EP-133 Studio Beat Workbench: 1:1 EP-133 unit and multi-track Step Grid" width="920">
</p>

## Getting started

To build from source, use stable Rust, Node.js 22.12 or later, and pnpm. On Debian or Ubuntu, install `libasound2-dev` and `pkg-config` before building. Connect your EP-133 K.O. II over USB-C for hardware access.

Give this prompt to your AI Agent (**Claude Code**, **Cursor**, **Antigravity**, **Windsurf**, **Codex**, etc.):

```text
Clone https://github.com/Loosand/EP133-studio, follow the README to build the React workbench and Rust release, register the koii-studio-server executable as the "ep133-studio" MCP server, connect to my EP-133 over USB MIDI, and open the workbench.
```

<details>
<summary>Manual setup & standalone mode</summary>

```bash
git clone https://github.com/Loosand/EP133-studio.git
cd EP133-studio
pnpm install --frozen-lockfile
pnpm build:studio
cargo build --release --locked -p koii-studio-server
```

Register with **Claude Code**:

```bash
claude mcp add ep133-studio -- /ABSOLUTE/PATH/TO/EP133-studio/target/release/koii-studio-server
```

Or add to **Antigravity / Cursor / Windsurf / Claude Desktop**:

```json
{
  "mcpServers": {
    "ep133-studio": {
      "command": "/ABSOLUTE/PATH/TO/EP133-studio/target/release/koii-studio-server"
    }
  }
}
```

Or launch the local hardware workbench standalone without an AI client:

```bash
./target/release/koii-studio-server --web
```

On Windows, use `koii-studio-server.exe`. For an existing MCP registration, replace the executable path and clear the old arguments.

</details>

## Workbench

EP-133 Studio mirrors your physical unit—software hits flash orange (`#f15a22`), physical pad taps flash blue (`#5394b5`), and you can toggle **Guide Mode** (`EN / 简体中文`) for 5 playable lessons and the Super Segment screen atlas, or **Pro Mode** for a zero-clutter bench (see the [workbench guide](docs/en/GUIDE.md)).

<p align="center">
  <img src="./screenshots/en/guide-atlas.png" alt="Interactive Beginner Lessons and Super Segment Screen Atlas" width="920">
</p>

<p align="center">
  <img src="./screenshots/en/sounds.png" alt="Pad Map, 46.875 kHz Sound Designer, Vary x6, and Morph" width="920">
</p>

<p align="center">
  <img src="./screenshots/en/song.png" alt="Multi-Lane Song Timeline and MIDI / MusicXML Export" width="920">
</p>

## Notation

Patterns use compact step text—one character per 16th note, bar boundaries marked with `|`, and line/column diagnostics returned straight to your Agent (see [NOTATION.md](docs/en/NOTATION.md)):

```text
@bpm 93
@swing 68

kick:  X.......|..o.X...|X.......|....x...
snare: ....X...|....X..o|....X...|....X...
hat:   x.x.x.x.|x.x.x.x.|x.x.x.x.|x.x.x.xX
```

## Architecture

| Component | Purpose |
|-----------|---------|
| **[apps/studio](apps/studio)** | Local & Web-First React 19 + TypeScript + Tailwind v4 hardware workbench (`Beat`, `Song`, `Sounds`, `Device`) |
| **[apps/server](apps/server)** | Rust MCP (`stdio`) and HTTP/SSE server (`koii-studio-server`) |
| **[apps/site](apps/site)** | Next.js project homepage and experimental browser preview ([ep133-studio.vercel.app](https://ep133-studio.vercel.app)) |
| **[packages](packages)** | Shared frontend workspace packages (`core`, `hardware`, `ui`) |
| **[crates](crates)** | Rust core crates: notation and sequencer, 46.875 kHz DSP and sample editing, USB SysEx protocol/backup, and WASM bindings |

## Development

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test:studio
pnpm build:studio
cargo test --workspace --locked
cargo build --locked -p koii-studio-server
node --test tests/backend-contract.test.mjs
```

## License

Free, open-source, educational project under the [MIT License](LICENSE). Evolved from [benjaminr/mcp-koii](https://github.com/benjaminr/mcp-koii), with USB SysEx protocol credits to [kmorrill/ep-series-sysex](https://github.com/kmorrill/ep-series-sysex) (see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)).

Not affiliated with or endorsed by Teenage Engineering AB. Mandatory full-device backups are enforced before custom SysEx writes; close EP Sample Tool while running EP-133 Studio.
