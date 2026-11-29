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
  <a href="README.md"><img alt="English" src="https://img.shields.io/badge/docs-English-5394b5?style=flat-square" /></a>
</p>

# EP-133 Studio

开源、模型无关的 Teenage Engineering EP-133 K.O. II MCP 服务器、1:1 真机硬件工作台与 46.875 kHz 音色设计引擎，让任意 AI Agent 直接协同你的实体设备创作。

支持通过 USB-C MIDI 与音频接口接入 **Claude Code**、**Cursor**、**Antigravity**、**Windsurf**、**Codex** 或 **Claude Desktop**。你的 Agent 用简洁的[文本音符记号](docs/zh-CN/NOTATION.md)写鼓点与编曲、捏制或自动切片[多层音色](docs/zh-CN/SOUND_DESIGN.md)，并在**小节边界丝滑热切换**，律动从不中断。

外出行走不方便带琴时，可切换为内置「浏览器模拟器」离线试听；也可打开实验性在线预览页 [ep133-studio.vercel.app](https://ep133-studio.vercel.app) 先看界面，完整硬件读写详见 [DEVICE.md](docs/zh-CN/DEVICE.md)。

<p align="center">
  <img src="./screenshots/zh-CN/overview.png" alt="EP-133 Studio 本地真机工作台：1:1 物理面板与多轨步进音序器" width="920">
</p>

## 快速开始

从源码构建需要稳定版 Rust、Node.js 22.12 或更高版本，以及 pnpm。Debian 或 Ubuntu 需要先安装 `libasound2-dev` 和 `pkg-config`。使用真机功能时，通过 USB-C 连接 EP-133 K.O. II。

**直接把下面这段提示词交给你的 AI Agent**（**Claude Code** / **Cursor** / **Antigravity** / **Windsurf** / **Codex** 等）：

```text
帮我克隆 https://github.com/Loosand/EP133-studio，按 README 编译 React 工作台和 Rust release，把 koii-studio-server 可执行文件注册为名为 "ep133-studio" 的 MCP 服务，然后连接我的 EP-133 并打开本地工作台。
```

<details>
<summary>手动配置 / 独立启动命令</summary>

```bash
git clone https://github.com/Loosand/EP133-studio.git
cd EP133-studio
pnpm install --frozen-lockfile
pnpm build:studio
cargo build --release --locked -p koii-studio-server
```

接入 **Claude Code**：

```bash
claude mcp add ep133-studio -- /你的绝对路径/EP133-studio/target/release/koii-studio-server
```

或接入 **Antigravity / Cursor / Windsurf / Claude Desktop**：

```json
{
  "mcpServers": {
    "ep133-studio": {
      "command": "/你的绝对路径/EP133-studio/target/release/koii-studio-server"
    }
  }
}
```

也可以不连 AI Agent，独立启动本地硬件工作台：

```bash
./target/release/koii-studio-server --web
```

Windows 使用 `koii-studio-server.exe`。已有 MCP 配置可直接换成新的可执行文件路径，并清空旧参数。

</details>

## 工作台视图

界面与实体机实时双向映射——Agent 与软件发声亮信号橙（`#f15a22`），实体拍垫回传亮青蓝（`#5394b5`）。顶栏支持一键切换 **新手模式**（5 节可试听实战课 + Super Segment 屏幕图鉴）与 **专业模式**（零噪音极简桌面），完整界面说明见[工作台导览](docs/zh-CN/GUIDE.md)。

<p align="center">
  <img src="./screenshots/zh-CN/guide-atlas.png" alt="互动新手实战课与 Super Segment 屏幕图标图鉴" width="920">
</p>

<p align="center">
  <img src="./screenshots/zh-CN/sounds.png" alt="打击垫映射、46.875 kHz 多层合成器与音色变异融合" width="920">
</p>

<p align="center">
  <img src="./screenshots/zh-CN/song.png" alt="Song 多轨时间线编曲与 MIDI / MusicXML 导出" width="920">
</p>

## 记谱与协议

采用紧凑文本音符记号（一字符代表一个 16 分音符，`|` 分隔小节），任何拍数或语法问题会精准定位行列反馈给 Agent 自我修正（完整规范见 [NOTATION.md](docs/zh-CN/NOTATION.md)）：

```text
@bpm 93
@swing 68

kick:  X.......|..o.X...|X.......|....x...
snare: ....X...|....X..o|....X...|....X...
hat:   x.x.x.x.|x.x.x.x.|x.x.x.x.|x.x.x.xX
```

## 项目结构

| 模块 | 说明 |
|------|------|
| **[apps/studio](apps/studio)** | 本地桌面级 & 纯浏览器双模 React 19 + TypeScript + Tailwind v4 真机工作台前端（`Beat` / `Song` / `Sounds` / `Device`） |
| **[apps/server](apps/server)** | Rust MCP（`stdio`）与本地 HTTP/SSE 服务（`koii-studio-server`） |
| **[apps/site](apps/site)** | 项目官网与轻量实验性浏览器预览页（[ep133-studio.vercel.app](https://ep133-studio.vercel.app)） |
| **[packages](packages)** | 共享前端工作区包（`core`、`hardware`、`ui`） |
| **[crates](crates)** | Rust 核心库：记谱引擎和音序器、46.875 kHz 合成与采样编辑、USB SysEx 协议/备份及 WASM 绑定 |

## 本地开发与测试

```bash
pnpm install --frozen-lockfile
pnpm typecheck
pnpm test:studio
pnpm build:studio
cargo test --workspace --locked
cargo build --locked -p koii-studio-server
node --test tests/backend-contract.test.mjs
```

## 开源协议与致谢

完全免费、开源、用于学习与创意实验，基于 [MIT License](LICENSE) 发布。本项目基于上游开源仓库 [benjaminr/mcp-koii](https://github.com/benjaminr/mcp-koii) 演进，USB SysEx 传输协议参考 [kmorrill/ep-series-sysex](https://github.com/kmorrill/ep-series-sysex)（详见 [THIRD_PARTY_NOTICES.md](docs/zh-CN/THIRD_PARTY_NOTICES.md)）。

与 Teenage Engineering AB 无任何隶属、合作或官方背书关系。通过 USB SysEx 写入自定义样本前会自动强制执行全机备份与校验和核对；使用期间请关闭官方 EP Sample Tool。
