# mcp-koii 技术架构与重构方案

## 概览

本地工作台使用 React 和 TypeScript。Rust 的 `koii-studio-server` 在同一个进程中提供 MCP stdio、HTTP/SSE、记谱、音色设计与 EP-133 设备访问。源码安装见 [README](../README.zh-CN.md)，兼容性对照与发布验收见 [迁移记录](RUST_MIGRATION.md)。

---

## 1. 当前模块

| 层级 | 主要位置 | 实现 | 当前状态 |
| :--- | :--- | :--- | :--- |
| **Rust 本地后端** | [koii-notation](../crates/koii-notation/Cargo.toml)、[koii-device](../crates/koii-device/Cargo.toml)、[koii-studio](../crates/koii-studio/Cargo.toml)、[koii-studio-server](../crates/koii-studio-server/Cargo.toml) | 56 个 HTTP POST 命令、5 个 API GET 入口、46 个 MCP 工具与 5 个提示词。构建时将 React 与 [旧版工作台](../web/legacy) 静态资源嵌入可执行文件 | 当前默认后端。已验证只读备份与假设备写入，真机写入、设备接收端 USB 时序和跨平台分发仍待验收，详见 [迁移记录](./RUST_MIGRATION.md) |
| **本地工作台** | [web/src](../web/src/) | React 19、TypeScript、Vite 和 Zustand，包含 Beat、Song、Sounds、Device 四个视图 | 默认 UI |
| **契约与验证套件** | [后端契约测试](../tests/backend-contract.test.mjs) 与各 Rust crate 的测试 | 公开 HTTP、SSE 与 MCP 契约、共享记谱向量、冻结音频指标、v1 数据兼容和假设备回归 | 用于验证本地后端与协议变更 |

---

## 2. 架构选型与边界取舍

在动手改写前，先明确系统运行形态与技术栈边界，避免引入与实际需求不匹配的复杂度。

### 2.1 运行形态约束

`koii studio` 的默认运行模式是 MCP Server（stdio）在同进程内启动本地 HTTP/SSE 服务（默认 `127.0.0.1:8133`），浏览器通过页面实时观测 AI 工具调用、本地编辑器修改以及 EP-133 硬件按键回传。整个应用面向本地单用户，不涉及公网多租户、SEO 或服务端首屏渲染（SSR）。

### 2.2 前端为什么选 Vite + React 19，而不选 Next.js

如果引入 Next.js 服务端（Node.js 运行时），本地启动 `koii-studio` 会变成「MCP 进程 + Web 服务端进程」双进程架构，与单命令启动和未来单二进制打包的目标相左；而若仅使用 Next.js `output: "export"` 静态导出，App Router 的路由与构建复杂度在本项目单页四视图工作台中并无收益。

因此阶段一前端直接选用：
- **React 19 + TypeScript（`strict` + `noUncheckedIndexedAccess`）+ Vite 8**
- **Tailwind CSS v4 + `@ui-sdk/core` / `@ui-sdk/react`（`0.1.0-beta.19`）**
- **Zustand v5**（状态管理）
- **Biome + Vitest + `@testing-library/react`**（规范检查与单元测试）

### 2.3 为什么分「先前端、后后端」两阶段

直接同时重写前端与后端会丢失基准参照，一旦出现表现差异，很难定位是 UI 逻辑还是领域/协议实现引入的问题。分两阶段推进可以保持每个节点都有可运行的对比基线：

1. **阶段一**使用 React 工作台替换旧版原生 JS 前端，并将接口类型集中在 `web/src/api/types.ts`。
2. **阶段二**以旧后端和共享测试向量为基准，将记谱、作品库、音频、设备协议和本地服务迁移到 Rust。

### 2.4 与硬件视觉规范的职责分工

UI 像素级硬件复刻的色板、机身比例、超级段码屏分区、丝印矩阵与 `@ui-sdk/react` 样式映射统一记录在 [DESIGN_SYSTEM.md](./ep133-reference/DESIGN_SYSTEM.md) 及 [docs/ep133-reference/](./ep133-reference/README.md)；本文档聚焦代码分层、数据流、契约边界、里程碑与验证体系。

---

## 3. 阶段一：现代化前端技术架构（`web/`）

### 3.1 目录结构与单向依赖

```mermaid
flowchart LR
  API["api/ (types · client · sse)"] --> STORES["stores/ (Zustand)"]
  DOMAIN["domain/ (model · arranger · device · roles)"] --> STORES
  DOMAIN --> FEATURES["features/ (beat · song · sounds · device)"]
  AUDIO["audio/ (BrowserSynth · LiveStrip · Recorder)"] --> FEATURES
  STORES --> SHELL["components/shell/ (Topbar · LiveStrip · LogDrawer)"]
  STORES --> FEATURES
  UI["components/ui/ (@ui-sdk/react + TE Tokens)"] --> SHELL
  UI --> FEATURES
```

各目录职责保持严格边界：

- `web/src/api/`：唯一允许出现 `/api/*` 请求路径与 SSE 解析的层，向上暴露强类型 `command(name, body)`、`getState()` 与 `listenEvents()`。
- `web/src/domain/`：零 React 依赖的纯 TypeScript 领域逻辑，负责 Pattern 编辑模型、Arrangement 解析、Pad↔MIDI 映射与角色猜测，可在 Node/Vitest 下独立运行与跨语言对拍。
- `web/src/audio/`：封装浏览器 `AudioContext` 与 `AudioWorklet`（`BrowserSynth`、`LiveStrip`、`PreviewOutput`、`Recorder`），不直接持有 UI 组件状态。
- `web/src/components/ui/`：基于 `@ui-sdk/react` 各子路径入口封装的工业风基础控件，集中处理键盘可达性、ARIA 与 `data-slot` / `data-pressed` 状态样式。
- `web/src/stores/` 与 `web/src/features/`：按业务域拆分视图组件，不直接拼接 HTTP URL 或手写原始 `fetch`。

### 3.2 强类型 API 与 SSE 契约层

[web/src/api/types.ts](../web/src/api/types.ts) 对齐 [Rust HTTP 服务](../crates/koii-studio-server/src/web.rs) 的公开接口：

- **56 个 `POST /api/*` 命令（`CommandMap`）**：涵盖基础校验/播放/库操作（`check`、`arrangement`、`play`、`stop`、`audition`、`save_pattern`、`save_song`、`delete`、`set_alias`、`remove_alias`、`connect`、`disconnect`）、设备样本/Pad/Pack 操作（`samples`、`play_sample`、`backup`、`cancel_backup`、`backup_status`、`suggest_slot`、`upload_sample`、`delete_upload`、`pads`、`pad_set`、`pad_undo`、`project`、`project_open`、`packs`、`pack_install`、`pack_remove`）以及声音设计/采样器/鼓组生成（`design_*`、`kit*`、`source_*`、`slices_upload`、`bounce_*`、`sound_settings`）。
- **4 个只读/文件下载端点**：`/api/state`（`FullState`）、`/api/midi`、`/api/musicxml`、`/api/sample.wav`。
- **17 类 SSE 事件（`StudioEvent` 联合类型）**：`connection`、`library`、`activity`、`pass`、`stopped`、`queued`、`note`、`device_note`、`samples`、`upload`、`backup`、`design`、`designs`、`kit`、`pad`、`project`、`pack`。
- **本地安全约束保持不变**：`client.ts` 所有 `POST` 请求携带 `X-Koii-Studio: 1`，后端继续校验本地 `Host` 头以防止跨站请求与 DNS 重绑定。

### 3.3 状态分层与 60fps 高频渲染隔离

在实时演奏和音频分析场景下，如果将每次 MIDI 音符事件或 `requestAnimationFrame` 进度写入 React 顶层状态，会导致整棵组件树频繁重渲染。因此状态按更新频率分为两层：

1. **低频业务状态（Zustand Store）**：连接状态、Pattern/Song 库、Pad/Sample 列表、设计库、活动日志、当前视图与布局配置。通过 `studioStore`、`editorStore`、`designerStore` 分别订阅。
2. **高频实时通路（非 React 渲染订阅 + Canvas/CSS 变量）**：
   - `note` / `device_note` 亮灯与力度衰减、EP-133 屏幕 `BAR.BEAT.STEP` 走时、Group 电平柱由事件总线直接驱动特定 Pad/Canvas 节点或轻量外部 store 订阅更新，不触发主编辑器与列表重渲染。
   - `LiveStrip` 频谱仪、合成器 Waveform/Spectrum/Spectrogram 以及采样器选区拖拽全部运行在独立 Canvas 绘制循环内。

### 3.4 `@ui-sdk/react` 接入规范

全局样式入口 [web/src/styles/index.css](../web/src/styles/index.css) 遵守如下约定：

- 文件首行声明 `@layer ui-sdk;`，其后引入 `@import "tailwindcss";`，并在 `@theme` 中定义来自 [DESIGN_SYSTEM.md](./ep133-reference/DESIGN_SYSTEM.md) 的 Teenage Engineering 色彩与字体 Token。
- 所有 `@ui-sdk/react` 组件统一从各自子路径导入（如 `@ui-sdk/react/button`、`@ui-sdk/react/tabs`、`@ui-sdk/react/select`、`@ui-sdk/react/slider`、`@ui-sdk/react/menu`、`@ui-sdk/react/dialog`），不从包根路径导入。
- 组件样式通过 `data-slot` 及行为状态属性（`data-pressed`、`data-open`、`data-pending`、`data-disabled`）绑定，禁用无语义的 `role="..."` 手写控件。

### 3.5 新旧 UI 并存与开发切换机制

React 工作台默认从 `web/dist` 提供服务。没有构建产物时会加载 [web/legacy](../web/legacy)，也可以设置 `KOII_STUDIO_LEGACY_UI=1` 手动启用旧版。

- **开发期热更新**：后端运行在 `127.0.0.1:8133`，`web/vite.config.ts` 启动 `127.0.0.1:5173` 并将 `/api/*`（含 `/api/events` SSE）代理至 `8133`。
- **单进程静态预览**使用 `koii-studio-server --web`。release 构建会嵌入 React 与旧版工作台资源。

### 3.6 阶段一历史里程碑（M0–M5）

| 里程碑 | 范围与核心交付物 | 验收标准 | 当前状态 |
| :--- | :--- | :--- | :--- |
| **M0 脚手架与契约** | `web/` 工程初始化、TE 设计 Token、`Button` 原语、56 命令 + 17 事件 `api/` 契约、纯领域与 `BrowserSynth` 迁移 | `tsc -b`、Biome、Vitest、`vite build`、Pattern/Arrangement 历史对照 | **已完成** |
| **M1 壳层与实时通道** | Topbar（4 视图路由同步、Transport、Now Playing、连接菜单）、`LiveStrip` 实时频谱、`LogDrawer`、单屏自适应与可折叠布局框架、全局快捷键 | 窗口 `>= 1100×600` 无整页滚动，SSE 断线重连与 USB Audio 电平实时显示正常 | 待开展 |
| **M2 Beat 视图** | 1:1 EP-133 硬件模拟器（超级段码屏、Group A–D、4×3 压感亮灯矩阵、Keys 音阶条）、Grid/Text/Notation 三模 Pattern 编辑器、Pattern 列表与 `.mid`/`.musicxml` 导出 | 与真机双向 MIDI 亮灯、Live Edit 切环、Undo/Redo、五线谱渲染与校验报错跳转完整可用 | 待开展 |
| **M3 Song 视图** | Song 选择与保存、拖拽式 `ArrangerGrid`（多轨叠层、列排序、重复次数、按时长比例列宽、播放高亮）与编曲文本双向实时同步 | 复杂编曲拖拽与文本互转零误差，播放中当前小节同步高亮 | 待开展 |
| **M4 Sounds 视图** | `design_schema` 驱动的 6 层合成器面板 + 3 张分析 Canvas + Vary/Morph；`AudioWorklet` 录音/Bounce/非破坏编辑/切片；6 风格 12 音色 Kit 生成与批量上传 | 录音、编辑链、切片、Kit 生成与真机上传进度及 CRC 校验全链路可用 | 待开展 |
| **M5 Device 视图与切换** | 48 Pad 网格读写与 Undo、Project 1–9 切换、Pack 安装/卸载、999 槽位样本浏览/WAV 下载/全机备份；切为默认静态产物 | 前端回归、后端契约与真机验收 | 待开展 |

---

## 4. Rust 工作区

- [koii-notation](../crates/koii-notation/) 提供记谱解析、编曲、调度时间线与 MIDI/MusicXML 导出。
- [koii-device](../crates/koii-device/) 实现 SysEx 文件会话、备份和设备 WAV 转换。
- [koii-studio](../crates/koii-studio/) 管理作品库、音色设计、合成分析和采样编辑。
- [koii-studio-server](../crates/koii-studio-server/) 提供 MCP、HTTP/SSE、实时 MIDI 与设备工作流。

---

## 5. 测试、对拍与真机验收体系

后端的兼容性基准和发布验收见 [Rust 后端迁移记录](RUST_MIGRATION.md)。

| 验证层级 | 工具与范围 | 执行时机与门禁 |
| :--- | :--- | :--- |
| **前端静态与单测** | `tsc -b` + `biome check src` + `vitest run` + `@testing-library/react` | 每次前端提交；覆盖 `model`/`arranger`/`roles`/`device` 纯函数、`api/client` 与 `@ui-sdk` 组件键盘/ARIA 交互 |
| **Rust 工作区与共享向量** | `cargo test --workspace --locked` | 校验记谱、编曲、DSP、作品库及假设备读写 |
| **公开后端契约** | `cargo build --locked -p koii-studio-server` 后执行 `node --test tests/backend-contract.test.mjs` | 校验 46 个 MCP 工具和 5 个提示词目录、SSE 播放事件、MIDI/MusicXML 导出、预设 WAV 指标和 v1 数据兼容 |
| **EP-133 真机实测** | USB MIDI、Pad 回传、USB Audio Bounce、增量备份、空槽上传与 CRC-32 回读、Pad 修改与撤销 | 发行验收 |

---

## 6. 相关开源项目参考与引入评估

围绕 EP-133 硬件协议、Web 音频交互和 Rust DSP，下面整理了可直接复用或对照参考的开源仓库与基础库，避免重复逆向与造轮子。

### 6.1 EP-133 K.O. II 硬件协议与社区工具

| 项目 | 许可与定位 | 对本项目的参考价值 | 策略 |
| :--- | :--- | :--- | :--- |
| [kmorrill/ep-series-sysex](https://github.com/kmorrill/ep-series-sysex) | MIT · EP 系列 SysEx 文件协议与 `.pak` 格式逆向文档 | [koii-device 文件协议](../crates/koii-device/src/files.rs) 的对照来源 | **核心对照** |
| [phones24/ep133-export-to-daw](https://github.com/phones24/ep133-export-to-daw) | 开源 WebMIDI PWA 工具（导出至 Ableton / DAWproject / REAPER / MIDI / XM） | 可参考其对 EP-133 备份目录结构的解析，以及浏览器直连 WebMIDI 的设备握手细节 | **参考借鉴** |
| [garrettjwilke/ep_133_sample_tool](https://github.com/garrettjwilke/ep_133_sample_tool) | 离线桌面版 Sample Tool（含仅项目备份与界面缩放优化） | 可参考其「仅备份工程配置」的轻量备份思路与高分辨率缩放布局处理 | **参考借鉴** |
| [seajaysec/ep-unity](https://github.com/seajaysec/ep-unity) | 浏览器 WebMIDI 工具（样本/备份管理与跨机型工具） | 展示纯前端 WebMIDI 管理设备存储的交互边界（仅在阶段二或独立 Web 工具场景参考，不替代现有 MCP+本地后端路线） | **按需参考** |

### 6.2 Web 前端音频、波形、乐谱与拖拽库

| 库 / 项目 | 解决什么问题 | 引入判断与时机 |
| :--- | :--- | :--- |
| [`@ui-sdk/core`](https://github.com/vercel-labs/ui) + `@ui-sdk/react` | 无头组件行为、键盘导航、焦点管理与 ARIA 状态属性 | **已引入（M0）**：作为全部按钮、标签页、下拉菜单、滑块与对话框的交互基础 |
| [`@dnd-kit/core`](https://github.com/clauderic/dnd-kit) + `@dnd-kit/sortable` | 跨浏览器一致的拖拽排序与放置区命中检测 | **推荐在 M3 引入**：用于 Song 编曲器小节重排、Pattern 拖入轨道以及布局编辑器模块拖拽，替代脆弱的原生 HTML5 DnD |
| [`katspaugh/wavesurfer.js`](https://github.com/katspaugh/wavesurfer.js) | 音频波形渲染、缩放、播放头跟随与 Regions 选区标记 | **推荐在 M4 评估引入**：用于 Sampler 波形选区裁剪（Trim）与切片点（Chop）拖拽交互，可节省大量 Canvas 手写选区逻辑 |
| [`Tonejs/Tone.js`](https://github.com/Tonejs/Tone.js) | Web Audio 调度器与预置合成器/效果器 | **按需参考**：M0–M2 继续使用轻量的 140 行 [browser-synth.ts](../web/src/audio/browser-synth.ts)；仅在需要大幅增强无硬件模拟器音色时评估 |
| [`vexflow/vexflow`](https://github.com/0xfe/vexflow) | TypeScript 五线谱与打击乐谱 SVG/Canvas 排版引擎 | **按需参考**：现有 [notation.js](../web/legacy/notation.js)（321 行）已能贴合 TE 极简图纸风绘制五线谱；若未来需要复杂多声部连音排版再评估替换 |

### 6.3 Rust 音频、MIDI 与 MCP 参考库

| Crate / 仓库 | 定位 | 在阶段二中的位置 |
| :--- | :--- | :--- |
| [modelcontextprotocol/rust-sdk](https://github.com/modelcontextprotocol/rust-sdk)（`rmcp`） | MCP 官方 Rust SDK（stdio 与 `#[tool]` 宏） | `koii-studio-server` 对接 Claude Desktop / Claude Code 的协议入口 |
| [Boddlnagg/midir](https://github.com/Boddlnagg/midir) | 跨平台实时 MIDI 收发（CoreMIDI / ALSA / WinMM） | `koii-studio` 与 `koii-device` 发送实时音符与 SysEx 消息 |
| [kardeiz/midly](https://github.com/kardeiz/midly) | 零分配标准 `.mid` 文件读写 | `koii-notation` 替代 Python `mido.MidiFile` 导出 DAW MIDI 文件 |
| [SamiPerttu/fundsp](https://github.com/SamiPerttu/fundsp) | 纯 Rust 音频合成与滤波器图（Biquad / PolyBLEP / 混响延迟） | `koii-studio` 实现 DSP 链路与振荡器时的算法对照或直接依赖 |
| [HEnquist/rubato](https://github.com/HEnquist/rubato) / [ejmahler/RustFFT](https://github.com/ejmahler/RustFFT) / [ruuda/hound](https://github.com/ruuda/hound) | 高质量多相重采样、SIMD FFT 与 WAV 编解码 | `koii-studio` 替代 `scipy.signal.resample_poly`、`numpy.fft` 与 `wave` |

---

## 7. 音乐与音频基础概念速查表（面向非音乐背景开发者）

编写和调试前端界面时，经常会遇到音乐制作和硬件采样器的专有名词。下表把本项目里最核心的概念拆成「通俗含义 + EP-133 上的对应物 + 代码位置」：

| 概念 | 通俗含义 | 在 EP-133 硬件上怎么体现 | 本项目代码对应位置 |
| :--- | :--- | :--- | :--- |
| **BPM / Bar / Beat / Step** | 速度（每分钟几拍）、小节（默认 4 拍）、拍、步进格子（如 16 分音符 = 每拍 4 格） | 屏幕显示 `1.1.1` 即「第 1 小节 · 第 1 拍 · 第 1 步」；`TEMPO` 键调 BPM | [model.ts](../web/src/domain/model.ts)、[notation.rs](../crates/koii-notation/src/notation.rs) |
| **Swing（摇摆感）** | 把偶数个十六分音符稍微往后挪，让鼓点听起来不那么机械（50% 为完全机械均分，54%–62% 常用于 Boom Bap） | `TEMPO` 模式下旋转 `Y` 旋钮调节 | [sequence.rs](../crates/koii-notation/src/sequence.rs) |
| **Pattern / Scene / Song** | Pattern 是一段循环乐句（1–99 小节）；Scene 是把 A/B/C/D 四个组的 Pattern 叠在一起；Song 是把多个 Scene 按顺序串成整首歌 | `GROUP A–D` 各放一个乐器组；`SHIFT+MAIN`（Commit）冻结成一个 Scene | [arranger.ts](../web/src/domain/arranger.ts)、[arranger.js](../web/legacy/arranger.js) |
| **MIDI Note / Channel / Velocity** | MIDI 音符编号（`0–127`，`C4 = 60`）、通道（`1–16`，用来区分不同乐器）和力度（`1–127`，控制敲击轻重） | 48 个 Pad 对应音符 `36–83`（每组 12 个）；设了独立 Channel 的 Pad 才能弹旋律/贝斯 | [device.ts](../web/src/domain/device.ts)、[DEVICE.md](../DEVICE.md) |
| **OneShot / Key / Legato** | 触发模式：`OneShot` 按一下播完整段（鼓点常用）；`Key` 按住播、松手停（和弦/贝斯常用）；`Legato` 连奏不断音 | `SHIFT+SOUND` 进入 Sound Edit 第 1 页设置 | [pads.rs](../crates/koii-studio-server/src/pads.rs)、[sound-schema.json](../crates/koii-studio/assets/sound-schema.json) |
| **采样率 `46,875 Hz` / PCM / WAV** | 数字音频每秒采样的次数。EP-133 内部固定使用冷门的 `46,875 Hz` 16-bit PCM，电脑常见音频是 `44.1k` 或 `48k`，上传前必须重采样 | USB 传输时所有声音转成 `46,875 Hz`；低于原生采样率可省 128 MB 空间并产生复古 Lo-Fi 颗粒感 | [edits.rs](../crates/koii-studio/src/synth/edits.rs)、[files.rs](../crates/koii-device/src/files.rs) |
| **SysEx 与 CRC-32** | MIDI 协议里的「系统专有消息」，用来传输厂商私有数据；`CRC-32` 是校验码，确保传进设备的音频字节没有损坏 | 读写样本库、修改 Pad、备份工程都走 SysEx；每次上传后会回读校验 CRC-32 | [files.rs](../crates/koii-device/src/files.rs)、[samples.rs](../crates/koii-studio-server/src/samples.rs) |
| **ADSR 包络 / LFO / Filter** | `ADSR` 控制声音从响起到消失的音量曲线（起音/保持/衰减/持续/释音）；`LFO` 是低频自动摇摆器（让音高或滤波周期性抖动）；`Filter` 切掉高频（LPF 变闷）或低频（HPF 变薄） | `FADER` 绑定 `LPF`/`HPF`/`ATK`/`REL`；Sounds 视图里的 6 层合成器用相同原理生成音色 | [dsp.rs](../crates/koii-studio/src/synth/dsp.rs)、[sound-schema.json](../crates/koii-studio/assets/sound-schema.json) |
| **Onset / Chop / Bounce** | `Onset` 是自动检测音频里每一次敲击的起点；`Chop` 按击打点或等分把长采样切成多片；`Bounce` 是把编好的循环录成一条完整音频 | `SHIFT+SAMPLE` 切片；在浏览器里播放一段 Pattern 并同步录成对齐节拍的 Loop | [sampler.js](../web/legacy/sampler.js)、[mod.rs](../crates/koii-studio/src/synth/mod.rs) |
| **Punch-in FX / Sidechain** | `Punch-in FX` 是演出时按住 `FX`+Pad 实时加上的压感特效；`Sidechain`（侧链闪避）是底鼓一响就把贝斯/音乐自动压低，做出「呼吸泵感」 | 右侧 `FX` 键 + 12 个 Pad；`SHIFT+FX` → `+` 进入 Sidechain 设置 | [effects.md](./ep133-reference/guides/effects.md) |
