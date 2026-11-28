# EP-133 Studio（中文指南）

**让任意 AI Agent 直接协同你的 Teenage Engineering EP-133 K.O. II 做节奏、编曲与捏音色。**

[线上官网 & 1:1 在线仿真工作台](https://ep133-studio.vercel.app) · [English README](README.md) · [记谱规范 (NOTATION.md)](NOTATION.md) · [真机设置 (DEVICE.md)](DEVICE.md) · [声音设计 (SOUND_DESIGN.md)](SOUND_DESIGN.md)

<p>
  <a href="https://ep133-studio.vercel.app">
    <img src="./screenshots/overview-new.png" alt="EP-133 Studio 节拍工作台：1:1 EP-133 K.O. II 真机模拟器、单行顶部工具栏与步进音序器" width="900">
  </a>
</p>

这是一个基于上游 [`benjaminr/mcp-koii`](https://github.com/benjaminr/mcp-koii) 演进的开源独立项目（MIT 协议），集成 **EP-133 K.O. II MCP 服务器**、**1:1 硬件交互模拟器**、**46.875 kHz 多层音色工作台** 与 **中英双语编排界面**。不绑定任何单一厂商云端：无论是 **Claude Code**、**Cursor**、**Antigravity**、**Windsurf**、**Codex**、**Claude Desktop** 还是任何支持 MCP 的 AI Agent，都能直接驱动你的 EP-133；无硬件时也可直接在浏览器内置合成器上玩。

```text
@bpm 92
@swing 58

kick:  x... ..x. x... ....
snare: .... x... .... x..o
hat:   x.x. x.x. x.x. x.xX
```

---

## 核心特色与最新亮点

- **连接任意 AI Agent（MCP 协议）**：你的 Agent 负责写节奏、编排段落、捏音色、做切片，所有改动都会在**当前循环小节结束时丝滑无缝接棒**，音乐从不中断；错行/拍数错误也会精确返回行列号让 Agent 自动修正。
- **1:1 复刻 EP-133 真机面板（全按键活化 + 电脑键盘打鼓）**：不仅能点按 A–D 分组与 12 个压感打击垫、拖动 `VOLUME` / `X` / `Y` / 物理推子 `Fader`，还支持锁定 `SHIFT` 点亮次级功能、切 `KEYS` 音阶键盘、`TIMING` 切拍号、`RECORD` 步进写入，以及开关 **QWERTY 键盘打鼓（`123 / QWE / ASD / ZXC`）**。
- **新手 / 专业双模式（保留专业术语 + 中文直观提示）**：中文模式统一去除了冗余的中英叠字，同时保留 `BPM`、`Swing`、`Group A–D`、`MIDI` 等行业标准名词。**新手模式**提供按需浮现的真机按键百科、`?` 术语解释气泡与折叠式导览；熟悉后可一键切至 **专业模式** 获得零干扰桌面。
- **5 节零基础互动实战课 + Super Segment 66 图标互动图鉴**：随时点击 `?` 打开教程抽屉——含一键加载试听示例的 5 节课程、`Project → Group → Pattern → Scene → Song` 五层架构交互图解、鼠标一指即亮的官方屏幕图标图鉴，以及可搜索的 6 大效果器/系统代码速查表。
- **45px 极简单行顶栏**：闲置时自动收起 USB 音频频谱条为顶栏 `USB` 开关，精细力度 `1–9` 与 `MIDI / MusicXML` 导出收纳进紧凑菜单，界面清爽克制。

---

## 界面实拍预览

### 1. 节拍工作台（1:1 真机面板 + 步进音序器）
<img src="./screenshots/overview-new.png" alt="节拍工作台界面" width="900">

### 2. 新手互动教程 & Super Segment 屏幕图标图鉴
<img src="./screenshots/guide-atlas.png" alt="交互式新手教程与屏幕图标互动图鉴" width="900">

### 3. 音色工作台（Pad Map 映射 + 46.875 kHz 多层合成与切片）
<img src="./screenshots/sounds-new.png" alt="音色工作台界面" width="900">

### 4. 编曲时间线（多段落叠加 + MIDI / MusicXML 导出）
<img src="./screenshots/song-new.png" alt="编曲时间线界面" width="900">

---

## 1 分钟快速安装与接入

运行需要 **Python 3.9–3.12**（编译好的新版 React 前端已随仓附带；通过 USB-C 连接 EP-133 即可同步，没带琴可切「浏览器模拟器」离线发声）：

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
在你的 AI Agent MCP 配置文件中加入：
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

### 方式三：不启动 Agent，独立使用网页工作台
```bash
.venv/bin/python -m koii_studio.visualiser
```
服务默认启动在 `http://127.0.0.1:8133`（被占用时顺延，可通过 `KOII_STUDIO_WEB_PORT` 指定端口，或 `KOII_STUDIO_WEB=off` 关闭）。

---

## 仓库目录结构与开发

- `koii_studio/`：Python MCP 服务端、文本记谱解析器、音序播放器、46.875 kHz 声学合成/切片引擎（`synth/`）、EP-133 私有 USB SysEx 文件与备份协议（`files.py`, `backup.py`, `samples.py`）与 WebSocket/SSE 后端（`visualiser.py`）。
- `web/`：新版 React 19 + TypeScript + Tailwind v4 + `@ui-sdk/react` 前端工作台。
- `site/`：使用 Next.js 15 构建并部署在 Vercel（[ep133-studio.vercel.app](https://ep133-studio.vercel.app)）的推广官网，内置 1:1 EP-133 WebAudio 仿真面板与 4 视图前端工作台。

```bash
# 运行 Python 测试
.venv/bin/python -m pytest

# 运行前端测试与构建
pnpm --dir web install && pnpm --dir web test:run && pnpm --dir web build

# 构建官网
pnpm --dir site install && pnpm --dir site build
```

---

## 致谢与安全提示

- 上游项目基础：[benjaminr/mcp-koii](https://github.com/benjaminr/mcp-koii)。
- 逆向 EP-133 SysEx 传输协议参考：[ep-series-sysex](https://github.com/kmorrill/ep-series-sysex)（MIT 协议，详见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。
- 致敬 [Teenage Engineering](https://teenage.engineering/) EP-133 K.O. II，底层 MIDI 由 [MIDO](https://mido.readthedocs.io/) 驱动。

**安全使用提醒**：除常规 MIDI 音符控制外，本工具会通过非官方公开协议读写 EP-133 机内样本与工程槽位（上传前会强制校验全机备份并核对写入校验和）。为避免系统更新或意外中断造成数据风险，请妥善保留备份，并在使用本工具时关闭官方 **EP Sample Tool**。本项目基于 **[MIT 协议](LICENSE)** 开源，与 Teenage Engineering AB 无任何关联或背书关系。
