# EP-133 Studio（中文指南）

**让任意 AI Agent 直接协同你的 Teenage Engineering EP-133 K.O. II 实体硬件做节奏、编曲与捏音色。**

[English README](README.md) · [在线网页试玩（实验版）](https://ep133-studio.vercel.app) · [记谱规范 (NOTATION.md)](NOTATION.md) · [真机设置 (DEVICE.md)](DEVICE.md) · [声音设计 (SOUND_DESIGN.md)](SOUND_DESIGN.md)

<p>
  <img src="./screenshots/zh-CN/overview.png" alt="EP-133 Studio 本地真机工作台：1:1 EP-133 K.O. II 物理面板、45px 单行顶部工具栏与步进音序器" width="900">
</p>

**EP-133 Studio** 是一个免费开源的 **EP-133 K.O. II MCP 服务器**、**1:1 真机硬件编排工作台** 与 **46.875 kHz 音色设计引擎**（基于上游开源项目 [`benjaminr/mcp-koii`](https://github.com/benjaminr/mcp-koii) 演进）。不绑定任何单一厂商云端：无论是 **Claude Code**、**Cursor**、**Antigravity**、**Windsurf**、**Codex** 还是 **Claude Desktop**，都能通过 USB-C MIDI 与音频接口直接联动你的实体 EP-133。

```text
@bpm 92
@swing 58

kick:  x... ..x. x... ....
snare: .... x... .... x..o
hat:   x.x. x.x. x.x. x.xX
```

> **关于在线网页预览版（实验性尝试）**：如果你暂时没带实体设备或想先快速体验，可以先打开 [ep133-studio.vercel.app](https://ep133-studio.vercel.app) 进行浏览器轻量试听。完整的 **AI Agent MCP 协同、USB SysEx 999 槽位读写、OS 2.5 自动瞬态切片、全机校验备份与 USB-C 实时频谱回采** 需通过本仓库在本地连接实体 EP-133 运行。

---

## 核心特性与硬件协同能力

- **连接任意 AI Agent（35+ MCP 工具）**：你的 Agent 负责写 `@bpm` 文本节奏、语法精准纠错（精确到行列号）、叠加多轨 Song 编曲、捏制或切片音色，并在**当前循环小节结束时丝滑无缝切换新节奏**，演出与练习从不中断。
- **1:1 真机硬件面板（双向实时联动）**：实体 EP-133 上拍击任意打击垫会在界面亮起硬件青蓝（`#5394b5`），Agent 与软件打出的音符则亮信号橙（`#f15a22`）；面板全部旋钮（`VOLUME`、`X`、`Y`）、金属推子（`Fader`）、`SHIFT` 组合键、`KEYS` 半音阶、`TIMING` 量化与 `RECORD` 步进录入均一一对应，也支持电脑键盘打鼓（`123 / QWE / ASD / ZXC`）。
- **46.875 kHz 多层合成器 & OS 2.5 自动切片**：支持 `Analog / FM / Pluck / Modal / Metal / Noise / Sample` 多层混合、参数锁定 `Vary ×6`、`Morph` 音色渐变，以及 USB-C 实时录音与瞬态自动切片（`chop_source`）。
- **SysEx 硬件写入安全防线**：查看机内全部 999 个音色槽位、管理 Project 1–9 打击垫映射、安装 12 垫整套鼓组包，并**强制校验完成全机备份后才允许写入自定义样本**，逐包核对校验和防止变砖误删。
- **新手 / 专业双模式（`简体中文 / EN`）**：中文模式统一保持专业简洁，保留 `BPM / Swing / ADSR / Group A–D / MIDI` 等标准术语。**新手模式**提供悬停真机按键百科、5 节互动实战课与 **Super Segment 官方屏幕互动图鉴**（`?` 抽屉）；熟悉后可一键切至 **专业模式** 获得零干扰 45px 极简桌面。

---

## 本地工作台实拍预览

| 视图 | 用途 | 核心亮点 |
|------|------|---------|
| **节拍 (`#beat`)** | 编鼓与真机即兴 | 1:1 EP-133 真机面板、步进网格 / SVG 五线谱 / 文本记号联动、轨道↔打击垫双向高亮 |
| **编曲 (`#song`)** | 段落叠奏与导出 | 纵向声部叠加、横向时间线排布（`intro x2, verse+bass x4`）、一键导出 `.mid` / `.musicxml` |
| **音色 (`#sounds`)** | 合成、切片与工程包 | 46.875 kHz 6 层合成链、`Vary ×6`、`Morph`、USB 录音切片、Project 1–9 打击垫映射 |
| **设备 (`#device`)** | 硬件状态与安全备份 | MIDI 端口时钟、实时 IN/OUT 监视器、999 机内样本列表、全机安全备份与自定义别名 |

<details>
<summary>展开查看更多实机截图：新手教程与 66 图标互动图鉴、音色设计台、Song 编曲时间线</summary>

#### 1. 新手互动教程 & Super Segment 66 图标互动图鉴
<img src="./screenshots/zh-CN/guide-atlas.png" alt="交互式新手教程与屏幕图标互动图鉴" width="900">

#### 2. 打击垫映射 & 46.875 kHz 音色设计台
<img src="./screenshots/zh-CN/sounds.png" alt="音色工作台界面" width="900">

#### 3. Song 编曲时间线 & MIDI / MusicXML 导出
<img src="./screenshots/zh-CN/song.png" alt="编曲时间线界面" width="900">

</details>

---

## 安装与接入你的 AI Agent

需要 **Python 3.9–3.12** 与通过 USB-C 连接的 Teenage Engineering EP-133 K.O. II（外出没带实体琴时，可在连接菜单切换为「浏览器模拟器」用内置 WebAudio 合成器试听）。新版 React 工作台前端（`web/dist/`）已编译随库发布。

```bash
git clone https://github.com/Loosand/EP133-studio.git
cd EP133-studio
uv venv --python 3.12 .venv
uv pip install -r requirements.txt
```

### 方式一：Claude Code CLI 一行命令接入
```bash
claude mcp add ep133-studio -- /你的绝对路径/EP133-studio/.venv/bin/python /你的绝对路径/EP133-studio/koii_studio_server.py
```

### 方式二：接入 Antigravity / Cursor / Windsurf / Claude Desktop（MCP JSON）
在你的 AI Agent MCP 配置文件中添加：
```json
{
  "mcpServers": {
    "ep133-studio": {
      "command": "/你的绝对路径/EP133-studio/.venv/bin/python",
      "args": ["/你的绝对路径/EP133-studio/koii_studio_server.py"]
    }
  }
}
```

### 方式三：不开 Agent，独立启动本地真机工作台
```bash
.venv/bin/python -m koii_studio.visualiser
```
服务默认在 `http://127.0.0.1:8133` 自动打开（可用环境变量 `KOII_STUDIO_WEB_PORT` 指定端口，或加 `--no-browser` 关闭自动弹页）。

---

## 仓库目录结构与开发

- `koii_studio/`：Python MCP 服务端（`server.py`）、记谱解析器、音序器、46.875 kHz 声学合成与切片引擎（`synth/`）、USB SysEx 文件与安全备份协议（`files.py`, `backup.py`, `samples.py`）以及本地 Web 服务后端（`visualiser.py`）。
- `web/`：新版 React 19 + TypeScript + Tailwind v4 本地桌面工作台前端（`pnpm test:run`, `pnpm build`）。
- `crates/`：正在推进的 Rust 核心重写模块（`koii-notation`、`koii-studio`、`koii-studio-server`）。
- `site/`：实验性浏览器轻量试玩预览页（[ep133-studio.vercel.app](https://ep133-studio.vercel.app)）。

```bash
# 运行 Python 测试
.venv/bin/python -m pytest

# 运行本地前端工作台测试与构建
pnpm --dir web install && pnpm --dir web test:run && pnpm --dir web build

# 运行 Rust Workspace 测试
cargo test --workspace
```

---

## 致谢与安全提示

- **上游项目致谢**：本项目基于 **[benjaminr/mcp-koii](https://github.com/benjaminr/mcp-koii)**（`koii studio`，MIT 协议）演进。
- **SysEx 协议致谢**：逆向 EP-133 传输与备份协议参考 **[ep-series-sysex](https://github.com/kmorrill/ep-series-sysex)**（MIT 协议，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。
- **底层驱动**：[MIDO](https://mido.readthedocs.io/) 与 [Model Context Protocol (MCP)](https://modelcontextprotocol.io/)。

**100% 免费、学习交流与 MIT 开源（[LICENSE](LICENSE)）**：除常规 MIDI 音符外，本工具通过非官方公开 USB SysEx 协议读写 EP-133 机内样本与工程槽位（上传前会强制校验全机备份并核对写入校验和）。请妥善保留设备备份，并在使用本工具时关闭官方 **EP Sample Tool**。本项目与 Teenage Engineering AB 无任何隶属、合作或背书关系。
