# EP-133 Studio（中文指南）

**100% 免费开源的纯网页节奏采样工作站、游戏开发 / Vibe Coding AI MIDI 与音效生成器，以及 Teenage Engineering EP-133 K.O. II MCP 伴侣工具。**

[**立即打开免费 Web Studio (`/studio`) →**](https://ep133-studio.vercel.app/studio) · [项目官网](https://ep133-studio.vercel.app) · [English README](README.md) · [记谱规范 (NOTATION.md)](NOTATION.md) · [真机设置 (DEVICE.md)](DEVICE.md) · [声音设计 (SOUND_DESIGN.md)](SOUND_DESIGN.md)

<p>
  <a href="https://ep133-studio.vercel.app/studio">
    <img src="./screenshots/web-studio.png" alt="EP-133 Studio 纯网页全屏工作站：1:1 真机面板、多小节步进音序器与 AI 编曲副驾" width="960">
  </a>
</p>

> 打开 **[ep133-studio.vercel.app/studio](https://ep133-studio.vercel.app/studio)** 即可免安装、零配置、零硬件直接在浏览器体验 1:1 WebAudio 编曲与合成工作站；一键导出 **无缝循环 `.WAV` / 标准 `.MID` / 零依赖 WebAudio 游戏音效 JS 代码**；有实体 EP-133 时可在 Chrome 浏览器通过 **Web MIDI 一插直连真机**。如需深度硬件样本管理与编码 Agent 联动，也可本地接入全套 MCP Server（支持 **Claude Code、Cursor、Antigravity、Windsurf、Codex** 等任意 AI Agent）。

---

## 两种使用方式

### 方式一：纯网页零安装工作站（推荐新手 & 游戏开发 · [ep133-studio.vercel.app/studio](https://ep133-studio.vercel.app/studio)）

不需要买硬件，不需要装 Python，打开浏览器直接用：

- **1:1 高质感硬件模拟器（`EP-133 STUDIO`）**：可上下拖拽实时调音的 3D 旋钮（`VOLUME`、`X` 调 BPM 40–240、`Y` 调 Swing 50–75%）、金属推子（`LEVEL` 音量 / `LPF` 低通扫频）、`FX` 立体声空间延迟、`KEYS` 半音阶琴键、`RECORD` 边放边录，以及 `123 / QWE / ASD / ZXC` 电脑键盘打鼓。
- **多小节步进网格 & 本地保存**：支持 **`1 / 2 / 4` 小节切换**（16/32/64 步）、单轨静音 **`M`** / 独奏 **`S`**、画笔涂抹、**`@bpm` 文本记号双向编辑应用**，工程可直接保存在浏览器本地存储。
- **自定义 WAV/MP3 拖放替换 + 游戏开发 SFX 实验室**：
  - 支持直接把本地 `.wav` / `.mp3` 音频拖到任意打击垫上替换声音（即时发声，并会直接混入导出音频！）；
  - 右侧内置 **Chiptune 与游戏音效预设**（`Coin 金币`、`Jump 跳跃`、`Laser 激光`、`Explosion 爆炸`、`UI Click 点击`），调完波形支持一键 **`复制 WebAudio JS`**，直接粘贴进独立游戏/网页小游戏代码中发声。
- **真无缝音频与 MIDI 导出**：顶栏「导出」支持浏览器 `OfflineAudioContext` 离线渲染 **16-bit 立体声无缝循环 `.WAV`**（精准裁剪小节边界）以及 **标准 `.MID`（SMF Format 0）**。
- **AI 编曲副驾（自带预设 + BYOK + 零 Key 玩法）**：
  - 内置 **游戏开发 / Vibe Coding** 场景模板（`8-Bit Boss Battle 142`、`Cyberpunk Chase 114`、`Indie Town 96`）和 5 套鼓机律动，一点即听；
  - 支持填写自己的 OpenAI 兼容 API Key（仅存本地浏览器）实时自然语言写谱，也支持一键复制系统提示词给 ChatGPT/Claude，把生成的 `@bpm` 文本粘贴导入网格，**零费用也能让 AI 帮你编曲**。
- **Chrome Web MIDI 直连实体琴**：桌面 Chrome / Edge / Arc 点击顶栏「**连真机**」即可用原生 `Web MIDI API` 与 USB-C 连接的 EP-133 双向收发 MIDI（零本地服务）。

### 方式二：本地 MCP Server + 全功能硬件工作台

拉取代码运行本地服务后，可为编码/创作 Agent 开放 **35+ MCP 工具** 并解锁底层真机传输能力：

- **连接任意 AI Agent（MCP 协议）**：Agent 负责写节奏、校验拍数、叠加多轨 Song、生成音色，修改后在**小节边界丝滑热切换**；支持导出标准 MIDI 与 `.musicxml` 印刷乐谱。
- **46.875 kHz 多层合成器 & OS 2.5 自动切片**：支持 `Analog / FM / Pluck / Modal / Metal / Noise / Sample` 多层混合、`Vary ×6`、`Morph` 音色融合、USB-C 实时音频回采与瞬态自动切片。
- **SysEx 硬件全机安全防护**：读取全部 999 个机内槽位、安装成套 12 垫音色包（推荐 Project 6–9），**强制校验完成全机备份后才允许写入自定义样本**并逐包核对校验和。
- **新手 / 专业双模式 + 5 节互动课 + 屏幕图鉴**：顶栏一键切换新手科普或零干扰专业桌面，随时点 `?` 体验 5 节实战教学课与官方 Super Segment 屏幕互动图鉴。

---

## 本地工作台实拍预览

<details>
<summary>展开查看本地工作台截图：节拍工作台、互动教程图鉴、音色设计台、Song 编曲</summary>

#### 1. 节拍工作台（1:1 真机面板 + 步进音序器）
<img src="./screenshots/overview-new.png" alt="节拍工作台界面" width="900">

#### 2. 新手互动教程 & Super Segment 屏幕图标图鉴
<img src="./screenshots/guide-atlas.png" alt="交互式新手教程与屏幕图标互动图鉴" width="900">

#### 3. 音色工作台（Pad Map 映射 + 46.875 kHz 多层合成与切片）
<img src="./screenshots/sounds-new.png" alt="音色工作台界面" width="900">

#### 4. 编曲时间线（多段落叠加 + MIDI / MusicXML 导出）
<img src="./screenshots/song-new.png" alt="编曲时间线界面" width="900">

</details>

---

## 本地 MCP 安装与接入（仅使用纯网页版可跳过此步）

运行本地后端需要 **Python 3.9–3.12**（真机可选，无硬件可切换浏览器模拟器；编译后的 React 前端 `web/dist/` 已随仓发布）：

```bash
git clone https://github.com/Loosand/EP133-studio.git
cd EP133-studio
uv venv --python 3.12 .venv
uv pip install -r requirements.txt
```

### 方式 A：Claude Code CLI 一行命令接入
```bash
claude mcp add ep133-studio -- /你的绝对路径/EP133-studio/.venv/bin/python /你的绝对路径/EP133-studio/koii_studio_server.py
```

### 方式 B：接入 Antigravity / Cursor / Windsurf / Claude Desktop（MCP JSON）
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

### 方式 C：不开 Agent，独立启动本地工作台
```bash
.venv/bin/python -m koii_studio.visualiser
```
服务默认运行于 `http://127.0.0.1:8133`（可通过环境变量 `KOII_STUDIO_WEB_PORT` 修改端口，加 `--no-browser` 不自动弹页）。

---

## 仓库目录结构与开发命令

- `site/`：Next.js 15 官网首页（`/`）+ 纯网页全屏工作站（`/studio`），托管于 **[ep133-studio.vercel.app](https://ep133-studio.vercel.app)**。
- `web/`：本地桌面级 React 19 + TypeScript + Tailwind v4 工作台前端。
- `koii_studio/`：Python MCP 服务端、记谱解析器、46.875 kHz DSP 合成/切片引擎（`synth/`）、EP-133 USB SysEx 文件与备份协议（`files.py`, `backup.py`, `samples.py`）与 Web 服务（`visualiser.py`）。
- `crates/`：正在推进的 Rust 核心重写模块（`koii-notation`、`koii-studio`、`koii-studio-server`）。

```bash
# 构建与检查纯网页官网 + /studio
pnpm --dir site run typecheck && pnpm --dir site run build

# 运行本地前端工作台测试与构建
pnpm --dir web install && pnpm --dir web test:run && pnpm --dir web build

# 运行 Python 测试集
.venv/bin/python -m pytest
```

---

## 致谢、开源协议与免责声明

- **上游项目致谢**：本项目基于 **[benjaminr/mcp-koii](https://github.com/benjaminr/mcp-koii)**（`koii studio`，MIT License）独立演进而来。
- **SysEx 协议致谢**：逆向 EP-133 传输与备份协议参考 **[ep-series-sysex](https://github.com/kmorrill/ep-series-sysex)**（MIT 协议，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。
- **底层生态**：Web Audio API、Web MIDI API、[MIDO](https://mido.readthedocs.io/) 与 [Model Context Protocol (MCP)](https://modelcontextprotocol.io/)。

**100% 免费、学习交流与 MIT 开源（[LICENSE](LICENSE)）**：EP-133 Studio 为完全免费、非商业性质的开源项目，与 Teenage Engineering AB 无任何隶属、合作或官方背书关系。网页端内置鼓组与合成音色全部由浏览器实时数学合成，不包含任何硬件原厂采样文件。通过本地模式向实体 EP-133 写入样本时，请务必保留全机备份并关闭官方 **EP Sample Tool**。
