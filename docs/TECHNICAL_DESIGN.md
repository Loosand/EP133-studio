# mcp-koii 技术架构与重构方案

## TL;DR

Teenage Engineering EP-133 K.O. II 的现有项目 `mcp-koii` 已经具备完整的领域模型、MIDI/SysEx 设备通信与 210 个自动化测试，而在同类本地工具里引入显式类型契约、现代组件系统以及内存安全系统语言，是保持长期可维护性的关键方向。

回到今天的代码库，后端的记谱解析、DSP 声音合成与硬件文件协议已经比较稳定，缺口集中在表现层与前后端边界：7,200 行无类型的原生 DOM 胶水代码承担了四视图交互，56 个 HTTP 命令与 17 类 SSE 事件缺少编译期类型约束，且 Python 运行时依赖较重。

基于上述观察，本次重构采用「先前端、后后端」的两阶段路线：阶段一在 `web/` 中以 `React 19 + TypeScript (strict) + Vite + Tailwind CSS v4 + @ui-sdk/react + Zustand` 重写工作台，并预先定义覆盖全部命令与事件的强类型契约；阶段二在前端稳定后，以相同契约将 Python 后端分 Crate 迁移至 Rust 单二进制服务。

---

## 1. 现状拆解：1.8 万行代码的真实分布

按功能边界盘点现有仓库（总计约 18,069 行），各层代码量与职责如下：

| 层级 | 主要文件 | 代码量 | 当前实现与约束 |
| :--- | :--- | :--- | :--- |
| **MCP 与领域核心** | [server.py](../koii_studio/server.py)、[studio.py](../koii_studio/studio.py)、[notation.py](../koii_studio/notation.py)、[sequence.py](../koii_studio/sequence.py)、[score.py](../koii_studio/score.py)、[player.py](../koii_studio/player.py)、[files.py](../koii_studio/files.py)、[pads.py](../koii_studio/pads.py)、[packs.py](../koii_studio/packs.py) | ~4,900 行 | 基于 `FastMCP` 暴露约 40 个工具；以 2ms spin-wait 线程调度 MIDI；通过 `/tmp/ep-device.lock` 与 CRC-32 串行化访问 EP-133 私有 SysEx 文件系统 |
| **合成与分析 DSP** | [sound_design.py](../koii_studio/sound_design.py) 及 [koii_studio/synth/](../koii_studio/synth/) | ~2,700 行 | 6 层合成引擎、滤波与效果器链、YIN 音高检测、频谱与无缝循环点计算，采样率固定在硬件原生的 `46,875 Hz` |
| **本地 Web 托管** | [visualiser.py](../koii_studio/visualiser.py)、[events.py](../koii_studio/events.py) | ~545 行 | 标准库 `ThreadingHTTPServer` 托管静态页面，手写路由分发 56 个 `POST /api/*` 命令与 `/api/events` SSE 推送，校验 `Host` 与 `X-Koii-Studio: 1` 请求头 |
| **Browser Visualiser** | [koii_studio/static/](../koii_studio/static/)（22 个 JS 模块 + `index.html` + `style.css`） | ~7,200 行 | 零构建原生 ES Modules；仅 [app.js](../koii_studio/static/app.js) 即达 1,130 行，采用全量命令式 DOM 操作、Canvas 波形绘制与 Web Audio 模拟器 |
| **测试套件** | [tests/](../tests/)（17 个 Python 文件 + 2 个 `.mjs` 脚本） | ~2,300 行 | `pytest`（210 个用例）+ `hypothesis` 模糊测试 + `music21` 乐谱回读 + Node 往返一致性校验 + `fake_device.py` SysEx 假设备 |

顺着代码结构往回看，目前制约后续迭代的瓶颈主要有三点：

1. **前端复杂度超出无构建原生 JS 的承载范围**：四视图（Beat / Song / Sounds / Device）加上模块拖拽、多轨网格、编曲器、6 层合成器与采样剪辑全部直接操作 DOM 元素与全局状态对象，新增交互时状态同步与回归风险高。
2. **前后端边界缺少类型契约与单一权威**：56 个 `POST /api/*` 接口和 17 类 SSE 事件在 Python 侧以动态 `dict` 组装、在 JS 侧手写 `fetch` 调用，接口字段变更只能在运行时暴露；同时，Pattern 文本生成（`model.js`）与编曲解析（`arranger.js`）在 Python 与 JS 中各维护了一份。
3. **运行与分发链路依赖重**：依赖 Python 3.9–3.12（`python-rtmidi` 在更高版本缺少预编译 wheel）与 `numpy`/`scipy`；MIDI 播放线程受 Python GIL 影响需要自旋等待补偿精度；纯 Python YIN 循环在参数拖动时响应耗时偏高。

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

1. **阶段一（当前阶段）**：保留经过 210 个用例验证的 Python 领域核心与 SysEx 硬件通信，集中替换 7,200 行原生 JS 前端，并把接口契约固定在 `web/src/api/types.ts`。
2. **阶段二（后续阶段）**：在前端体验与契约稳定后，以原有 Python 模块及测试向量作为基准（Golden Oracle），分 Crate 将后端迁移到 Rust；不采用 Python + Rust 混合（PyO3 FFI 会同时增加双边构建与调试成本），也不采用 Node.js 后端（Node 原生 MIDI 插件跨平台稳定性与音频重采样基础库不如 Rust）。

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

[web/src/api/types.ts](../web/src/api/types.ts) 对齐 [koii_studio/visualiser.py](../koii_studio/visualiser.py) 暴露的全部接口，形成编译期校验契约：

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

在阶段一完成全部功能验收前，默认保留 [koii_studio/static/](../koii_studio/static/) 不变，以保证现有端到端测试与日常使用随时可用：

- **开发期热更新**：后端运行在 `127.0.0.1:8133`，`web/vite.config.ts` 启动 `127.0.0.1:5173` 并将 `/api/*`（含 `/api/events` SSE）代理至 `8133`。
- **单进程静态预览**：[koii_studio/visualiser.py](../koii_studio/visualiser.py) 已扩展支持常见静态资源 MIME 与子目录读取；设置环境变量 `KOII_STUDIO_NEW_UI=1` 且存在 `web/dist` 构建产物时，后端直接托管新版 SPA。

### 3.6 阶段一里程碑规划（M0–M5）

| 里程碑 | 范围与核心交付物 | 验收标准 | 当前状态 |
| :--- | :--- | :--- | :--- |
| **M0 脚手架与契约** | `web/` 工程初始化、TE 设计 Token、`Button` 原语、56 命令 + 17 事件 `api/` 契约、纯领域与 `BrowserSynth` 迁移、`visualiser.py` `NEW_UI` 开关 | `tsc -b`、Biome、Vitest、`vite build`、250 组 Pattern/Arrangement 跨语言对拍与全部 `pytest` 通过 | **已完成** |
| **M1 壳层与实时通道** | Topbar（4 视图路由同步、Transport、Now Playing、连接菜单）、`LiveStrip` 实时频谱、`LogDrawer`、单屏自适应与可折叠布局框架、全局快捷键 | 窗口 `>= 1100×600` 无整页滚动，SSE 断线重连与 USB Audio 电平实时显示正常 | 待开展 |
| **M2 Beat 视图** | 1:1 EP-133 硬件模拟器（超级段码屏、Group A–D、4×3 压感亮灯矩阵、Keys 音阶条）、Grid/Text/Notation 三模 Pattern 编辑器、Pattern 列表与 `.mid`/`.musicxml` 导出 | 与真机双向 MIDI 亮灯、Live Edit 切环、Undo/Redo、五线谱渲染与校验报错跳转完整可用 | 待开展 |
| **M3 Song 视图** | Song 选择与保存、拖拽式 `ArrangerGrid`（多轨叠层、列排序、重复次数、按时长比例列宽、播放高亮）与编曲文本双向实时同步 | 复杂编曲拖拽与文本互转零误差，播放中当前小节同步高亮 | 待开展 |
| **M4 Sounds 视图** | `design_schema` 驱动的 6 层合成器面板 + 3 张分析 Canvas + Vary/Morph；`AudioWorklet` 录音/Bounce/非破坏编辑/切片；6 风格 12 音色 Kit 生成与批量上传 | 录音、编辑链、切片、Kit 生成与真机上传进度及 CRC 校验全链路可用 | 待开展 |
| **M5 Device 视图与切换** | 48 Pad 网格读写与 Undo、Project 1–9 切换、Pack 安装/卸载、999 槽位样本浏览/WAV 下载/全机备份；切为默认静态产物并清理旧版 JS | 全量前端单测 + `pytest` + 真机端到端验收全部通过 | 待开展 |

---

## 4. 阶段二：Rust 后端重构蓝图（预留与演进）

在阶段一将接口契约与前端交互稳定之后，阶段二可以将 Python 后端整体替换为单一 Rust 二进制，消除 Python 版本限制、`python-rtmidi` 编译门槛、GIL 对实时 MIDI 调度的干扰以及纯 Python DSP 的计算开销。

### 4.1 Workspace Crate 划分

参考同目录 Rust 工程的模块化边界，规划如下单向依赖结构：

```text
crates/
├── koii-notation/   # Pattern 解析、校验、编曲展开、Timeline、MIDI / MusicXML 导出（纯逻辑，零 IO）
├── koii-device/     # EP-133 Pad 映射、SysEx 7-bit 编解码、文件锁、Pad/Sample/Backup/Pack 协议
├── koii-synth/      # 6 层合成引擎、DSP 滤波与效果器、YIN/STFT 分析、剪辑切片、预设
├── koii-studio/     # Studio 状态机、高精度 MIDI 播放调度线程、JSON 库持久化、EventBus
├── koii-web/        # axum HTTP/SSE 路由、OpenAPI/TS 类型导出、rust-embed 托管 web/dist
└── koii-cli/        # 单二进制入口：MCP stdio Server（默认同启 Web）与独立 visualiser 模式
```

### 4.2 Python 模块向 Rust Crate 的依赖映射

| 原 Python 模块与依赖 | Rust 目标 Crate / 方案 | 说明 |
| :--- | :--- | :--- |
| `mcp[cli]` (`FastMCP`) | `rmcp` | 官方 Rust MCP SDK，支持 stdio 与异步工具宏 |
| `http.server` + 静态文件 | `axum` + `tokio` + `rust-embed` | 原生 SSE 流响应，并将 `web/dist` 编译进单二进制 |
| `mido` + `python-rtmidi` | `midir` + `midly` | `midir` 直连 CoreMIDI/ALSA/WinMM 发送实时音符与 SysEx；`midly` 负责 `.mid` 文件生成 |
| `fcntl` + `zlib` CRC | std `File::lock` + `crc32fast` | 保持与 `/tmp/ep-device.lock` 相同的跨进程互斥语义与 CRC-32 校验 |
| `scipy.signal.resample_poly` / `numpy.fft` / `wave` | `rubato` + `realfft` + `hound` | 多相重采样（`48k/44.1k -> 46,875 Hz`）、SIMD 加速 FFT 与整数/浮点 WAV 编解码 |
| `score.py` (MusicXML) | `quick-xml` | 生成标准 MusicXML 4.0，继续由原 `music21` 测试集做交叉验证 |
| 手写 JSON 契约 | `ts-rs` 或 `utoipa` | 由 Rust `struct`/`enum` 直接生成 `web/src/api/types.ts` |

### 4.3 契约保护约束与桌面端演进

为了确保阶段二替换后端时 `web/` 目录做到零业务改动，阶段一必须遵守三条约束：

1. **后端接口语义冻结**：阶段二 `koii-web` 原样实现阶段一确立的 `CommandMap` 56 个命令路径、`/api/state`、`{"ok": true, "result": ...}` / `{"ok": false, "error": ..., "issues": ...}` 包裹格式及 17 类 `StudioEvent` 结构。
2. **协议与计算零泄漏**：所有记谱规则、MIDI 定时、音频分析与 SysEx 状态机均由后端执行，前端不自行维护与后端冲突的协议逻辑。
3. **未来原生桌面端扩展**：由于 `koii-notation`、`koii-device`、`koii-synth` 与 `koii-studio` 均不依赖 Web 运行时，若日后需要独立桌面端，可直接接入原生渲染层（如 CPU 光栅化桌面 UI），无需套用 WebView。

---

## 5. 测试、对拍与真机验收体系

后端替换的逐批验收标准、Python 参考与候选程序的运行方式见 [Python 后端迁移到 Rust 的验收标准](RUST_MIGRATION.md)。

| 验证层级 | 工具与范围 | 执行时机与门禁 |
| :--- | :--- | :--- |
| **前端静态与单测** | `tsc -b` + `biome check src` + `vitest run` + `@testing-library/react` | 每次前端提交；覆盖 `model`/`arranger`/`roles`/`device` 纯函数、`api/client` 与 `@ui-sdk` 组件键盘/ARIA 交互 |
| **跨语言往返对拍** | 250 组随机 Pattern 文本往返（对照 `compile_pattern` 编译事件）+ 11 组边界 Arrangement 解析对拍 | M0 已接入并持续保留至阶段二，确保 TS 编辑器模型与后端解析器语义一致 |
| **Python 回归与假设备** | `.venv/bin/python -m pytest`（210 个用例，含 `hypothesis` 模糊测试、`music21` 乐谱回读、`FakeEP133` SysEx 读写与 `test_visualiser`） | 阶段一每次后端微调及阶段二全量对照验收（Golden Oracle） |
| **EP-133 真机实测** | USB MIDI 播放/Pad 按键回传、USB Audio 实时电平与录音 Bounce、SysEx 样本读取/试听/备份/安全上传、Pad 参数修改与 Undo | M2、M4、M5 收口节点以及阶段二 Rust 后端替换 `koii-device` 后必须实机逐项核验 |

---

## 6. 相关开源项目参考与引入评估

围绕 EP-133 硬件协议、Web 音频交互和 Rust DSP，下面整理了可直接复用或对照参考的开源仓库与基础库，避免重复逆向与造轮子。

### 6.1 EP-133 K.O. II 硬件协议与社区工具

| 项目 | 许可与定位 | 对本项目的参考价值 | 策略 |
| :--- | :--- | :--- | :--- |
| [kmorrill/ep-series-sysex](https://github.com/kmorrill/ep-series-sysex) | MIT · EP 系列 SysEx 文件协议与 `.pak` 格式逆向文档 | 本项目 [files.py](../koii_studio/files.py) 已遵循其分页写入、文件锁与 debug frame 安全规则；阶段二重写 Rust `koii-device` 时仍以它作为协议对照基准 | **核心对照** |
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
| [`vexflow/vexflow`](https://github.com/0xfe/vexflow) | TypeScript 五线谱与打击乐谱 SVG/Canvas 排版引擎 | **按需参考**：现有 [notation.js](../koii_studio/static/notation.js)（321 行）已能贴合 TE 极简图纸风绘制五线谱；若未来需要复杂多声部连音排版再评估替换 |

### 6.3 阶段二 Rust 音频、MIDI 与 MCP 参考库

| Crate / 仓库 | 定位 | 在阶段二中的位置 |
| :--- | :--- | :--- |
| [modelcontextprotocol/rust-sdk](https://github.com/modelcontextprotocol/rust-sdk)（`rmcp`） | MCP 官方 Rust SDK（stdio 与 `#[tool]` 宏） | `koii-cli` 对接 Claude Desktop / Claude Code 的协议入口 |
| [Boddlnagg/midir](https://github.com/Boddlnagg/midir) | 跨平台实时 MIDI 收发（CoreMIDI / ALSA / WinMM） | `koii-studio` 与 `koii-device` 发送实时音符与 SysEx 消息 |
| [kardeiz/midly](https://github.com/kardeiz/midly) | 零分配标准 `.mid` 文件读写 | `koii-notation` 替代 Python `mido.MidiFile` 导出 DAW MIDI 文件 |
| [SamiPerttu/fundsp](https://github.com/SamiPerttu/fundsp) | 纯 Rust 音频合成与滤波器图（Biquad / PolyBLEP / 混响延迟） | `koii-synth` 实现 DSP 链路与振荡器时的算法对照或直接依赖 |
| [HEnquist/rubato](https://github.com/HEnquist/rubato) / [ejmahler/RustFFT](https://github.com/ejmahler/RustFFT) / [ruuda/hound](https://github.com/ruuda/hound) | 高质量多相重采样、SIMD FFT 与 WAV 编解码 | `koii-synth` 替代 `scipy.signal.resample_poly`、`numpy.fft` 与 `wave` |

---

## 7. 音乐与音频基础概念速查表（面向非音乐背景开发者）

编写和调试前端界面时，经常会遇到音乐制作和硬件采样器的专有名词。下表把本项目里最核心的概念拆成「通俗含义 + EP-133 上的对应物 + 代码位置」：

| 概念 | 通俗含义 | 在 EP-133 硬件上怎么体现 | 本项目代码对应位置 |
| :--- | :--- | :--- | :--- |
| **BPM / Bar / Beat / Step** | 速度（每分钟几拍）、小节（默认 4 拍）、拍、步进格子（如 16 分音符 = 每拍 4 格） | 屏幕显示 `1.1.1` 即「第 1 小节 · 第 1 拍 · 第 1 步」；`TEMPO` 键调 BPM | [model.ts](../web/src/domain/model.ts)、[notation.py](../koii_studio/notation.py) |
| **Swing（摇摆感）** | 把偶数个十六分音符稍微往后挪，让鼓点听起来不那么机械（50% 为完全机械均分，54%–62% 常用于 Boom Bap） | `TEMPO` 模式下旋转 `Y` 旋钮调节 | [sequence.py](../koii_studio/sequence.py) |
| **Pattern / Scene / Song** | Pattern 是一段循环乐句（1–99 小节）；Scene 是把 A/B/C/D 四个组的 Pattern 叠在一起；Song 是把多个 Scene 按顺序串成整首歌 | `GROUP A–D` 各放一个乐器组；`SHIFT+MAIN`（Commit）冻结成一个 Scene | [arranger.ts](../web/src/domain/arranger.ts)、[arranger.js](../koii_studio/static/arranger.js) |
| **MIDI Note / Channel / Velocity** | MIDI 音符编号（`0–127`，`C4 = 60`）、通道（`1–16`，用来区分不同乐器）和力度（`1–127`，控制敲击轻重） | 48 个 Pad 对应音符 `36–83`（每组 12 个）；设了独立 Channel 的 Pad 才能弹旋律/贝斯 | [device.ts](../web/src/domain/device.ts)、[DEVICE.md](../DEVICE.md) |
| **OneShot / Key / Legato** | 触发模式：`OneShot` 按一下播完整段（鼓点常用）；`Key` 按住播、松手停（和弦/贝斯常用）；`Legato` 连奏不断音 | `SHIFT+SOUND` 进入 Sound Edit 第 1 页设置 | [pads.py](../koii_studio/pads.py)、[schema.py](../koii_studio/synth/schema.py) |
| **采样率 `46,875 Hz` / PCM / WAV** | 数字音频每秒采样的次数。EP-133 内部固定使用冷门的 `46,875 Hz` 16-bit PCM，电脑常见音频是 `44.1k` 或 `48k`，上传前必须重采样 | USB 传输时所有声音转成 `46,875 Hz`；低于原生采样率可省 128 MB 空间并产生复古 Lo-Fi 颗粒感 | [edit.py](../koii_studio/synth/edit.py)、[files.py](../koii_studio/files.py) |
| **SysEx 与 CRC-32** | MIDI 协议里的「系统专有消息」，用来传输厂商私有数据；`CRC-32` 是校验码，确保传进设备的音频字节没有损坏 | 读写样本库、修改 Pad、备份工程都走 SysEx；每次上传后会回读校验 CRC-32 | [files.py](../koii_studio/files.py)、[samples.py](../koii_studio/samples.py) |
| **ADSR 包络 / LFO / Filter** | `ADSR` 控制声音从响起到消失的音量曲线（起音/保持/衰减/持续/释音）；`LFO` 是低频自动摇摆器（让音高或滤波周期性抖动）；`Filter` 切掉高频（LPF 变闷）或低频（HPF 变薄） | `FADER` 绑定 `LPF`/`HPF`/`ATK`/`REL`；Sounds 视图里的 6 层合成器用相同原理生成音色 | [dsp.py](../koii_studio/synth/dsp.py)、[schema.py](../koii_studio/synth/schema.py) |
| **Onset / Chop / Bounce** | `Onset` 是自动检测音频里每一次敲击的起点；`Chop` 按击打点或等分把长采样切成多片；`Bounce` 是把编好的循环录成一条完整音频 | `SHIFT+SAMPLE` 切片；在浏览器里播放一段 Pattern 并同步录成对齐节拍的 Loop | [sampler.js](../koii_studio/static/sampler.js)、[sound_design.py](../koii_studio/sound_design.py) |
| **Punch-in FX / Sidechain** | `Punch-in FX` 是演出时按住 `FX`+Pad 实时加上的压感特效；`Sidechain`（侧链闪避）是底鼓一响就把贝斯/音乐自动压低，做出「呼吸泵感」 | 右侧 `FX` 键 + 12 个 Pad；`SHIFT+FX` → `+` 进入 Sidechain 设置 | [effects.md](./ep133-reference/guides/effects.md) |
