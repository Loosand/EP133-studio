# EP-133 Studio Web-First（纯浏览器主力版）技术架构文档

- 文档日期：2026-11-29
- 适用仓库：[mcp-koii / EP133-studio](https://github.com/Loosand/EP133-studio)
- 演进说明：本文在前期的「本地隔离优先」双壳设计基础上，将**纯网页版升级为产品主力端**，淘汰 `apps/site` 独立工作台，并明确 Rust → WASM + Sans-IO 协议 + `StudioTransport` 统一架构与 M1–M4 基础架构落地路线。

---

## 1. 背景与三阶段产品定位

EP-133 Studio 面向 Teenage Engineering EP-133 K.O. II（及同协议 EP-1320 / EP-40 家族），基于 **MIT 开源许可**发布（与官方无隶属关系），从零基础入门学习、硬件协同体验与纯浏览器工程化角度出发，按以下三阶段演进：

1. **阶段一（根基：完整的纯浏览器设备伴侣）**
   - 覆盖桌面端设备伴侣的核心日常工作流并进一步整合：浏览 999 采样槽位、从本地音频或浏览器标签页/麦克风采样录制为 46,875 Hz 16-bit WAV、拖拽分配到 Pad、整机/单项目备份与**恢复**（含 `.pak` / `.ppak` 兼容）、步进编曲、MIDI / MusicXML 导出及 BeepBox / MIDI 导入。
2. **阶段二（核心壁垒：交互式教学 + AI Agent 与真机联动）**
   - 将系统化教程直接嵌进 1:1 交互式硬件工作台：实机按键/选组/选 Pad 双向同步、步骤自动校验、内置网页端 AI 教练（BYOK）直接调用与 MCP 同构的工具集协助排拍、配通道与解释乐理（定位为交互式教练与设备助手，而非“AI 一键代写歌曲”）。
3. **阶段三（远期留白：轻量分享与社区，暂不背重运维与版权包袱）**
   - 先把前两阶段做实、完成闭环验证；远期如有分享需求，优先采用**零后端 URL Hash 曲谱分享**（纯文本记谱编码进 `#hash`，不含音频和出厂采样），不在早期搭建托管音频的社区与账号系统，规避 TE 出厂样本再分发版权风险。

---

## 2. 代码库现状盘点与核心架构选型

### 2.1 当前代码模块与演进状态

| 模块路径 | 当前职责与已落地实现 | 演进去向 |
| :--- | :--- | :--- |
| `crates/koii-notation` | 记谱解析、展开、Score 生成、MIDI / MusicXML 导出 | 零 OS 依赖，已全量支持编译至 WASM |
| `crates/koii-studio` | `synth/`（合成 + FFT 分析 + 重采样）、`kit`、`variation`、`design` 与 `library`；已完成 `fs` feature 门控 | 纯计算与内存曲库已支持编入 WASM |
| `crates/koii-device` | EP-133 私有 SysEx 协议、WAV 编解码、增量备份；已完成 `native` feature 门控与 Sans-IO `protocol.rs` / `wav.rs` 拆分 | `protocol.rs` 与 `wav.rs` 已复用至 WASM 与原生后端 |
| `crates/koii-wasm` | **已建立**并接入 Cargo Workspace，负责导出记谱、合成、协议状态机与 WAV 编码至 Web Worker | 持续完善与 `BrowserTransport` 联调 |
| `apps/server` | 本地单二进制后端（Axum HTTP/SSE、`midir` 调度、46 个 stdio MCP 工具，含硬件组/Pad 与 MIDI Clock BPM 实时同步） | 收敛为**进阶本地副壳**（专供 Claude Code / Cursor 等外部 stdio MCP） |
| `apps/studio` | React 19 + TS + Tailwind v4 + Zustand v5 完整四视图工作台；已抽象 `StudioTransport`（`http-transport` / `browser-transport`）并落地响应式真机采样库与硬件双向同步 | **全平台唯一工作台前端**（持续推进 M3 浏览器设备与采样闭环） |
| `packages/*` | **已新增** `@ep133/core`、`@ep133/hardware`、`@ep133/ui` 与 `storybook` 组件工作区 | 统一官网、工作台与教程的共享 UI / 硬件面板基础 |
| `apps/site` | 已升级至 Next.js 16；当前仍附带一份简化 `/studio` 独立工作台 | **M3 验收后淘汰 `/studio`**，收敛为纯官网、介绍与文档入口 |

### 2.2 为什么选择「Web-First 单核双壳」而非全量纯 TS 重写？

对比“纯 TypeScript 重写全部 9,000 行 Rust Core”、“仅 DSP 用 WASM、协议另写 TS”与“Rust Core 编译 WASM + 唯一 TS 前端”：

1. **单一事实源，避免二进制协议与 DSP 双端分叉**：7 种合成引擎、FFT/频谱分析、`46,875 Hz` 重采样、7-bit SysEx 打包、CRC-32 校验以及后续的整机/单项目恢复和 `.pak` 编解码均为强字节序/强数值计算逻辑。Rust 只有一份实现，网页版与本地 MCP 版永远行为一致。
2. **WASM 性能冗余充足**：内置电钢琴合成与分析在原生 Rust 中位数 28.6 ms（来自早期本地 HTTP 预览基线），浏览器 Worker + WASM 的 40–60 ms 为估算，待 M2 在相同输入下实测端到端耗时。
3. **浏览器仅保留极薄 Web 宿主适配层**：Web MIDI 收发、硬件时间戳预调度、OPFS 128 MB 增量缓存与标签页/麦克风 `AudioWorklet` 采样属于纯 I/O 胶水，用 TypeScript 写更自然，核心算力和协议状态机全部留在 WASM Worker。
4. **进退自如**：这套结构天然兼容未来按需套壳 **Tauri 桌面版**（无损系统内录 + Safari 用户支持 + 内置 stdio MCP），零沉没成本。

---

## 3. 纯网页能力边界与浏览器宿主策略

| 能力 | 浏览器实现方式 | 硬约束与兜底策略 |
| :--- | :--- | :--- |
| **999 槽位管理 / 上传 / 删改 / 分配 Pad** | `navigator.requestMIDIAccess({ sysex: true })` + `koii-device::protocol` Sans-IO 状态机 | 不兼容 Safari（界面顶部显式提示切换 Chrome / Edge / Arc 或使用本地版）；同源标签页用 Web Locks 独占设备会话，`BroadcastChannel` 通知占用状态。提醒用户关闭 TE 官方 Sample Tool 等其他设备客户端 |
| **整机 / 单项目备份与恢复（含 `.pak`/`.ppak`）** | 浏览器 **OPFS** 存储 128 MB 增量槽位缓存与项目快照；**File System Access API** 导出/读取本地 `.pak`/`.ppak` 文件 | 浏览器清除站点数据会清掉 OPFS，必须在备份完成与修改前明确引导用户“下载 `.pak` 存档到本地磁盘” |
| **本地音频 & 电脑声音采样成 WAV** | 本地拖拽音频解码 + 麦克风/USB 音频接口录制 + `getDisplayMedia({ audio: true })` 内录浏览器标签页音频 → `AudioWorklet` / `koii-device::wav` 重采样为 46,875 Hz 16-bit PCM | macOS 下浏览器无法静默捕获任意桌面非浏览器 App 的系统混音，界面说明引导“使用标签页音频内录（YouTube / B 站 / BeepBox）或音频线/USB Audio 回采” |
| **低抖动 MIDI 编曲播放** | Worker 生成音符批次，页面持有 MIDI 端口并在自己的时钟上调用 `MIDIOutput.send(bytes, timestamp)`。支持清理 MIDI 队列时使用 80 ms 预调度，有此限制的平台到期发送 | 前台与后台分别测量漏发、抖动和急停后的残留音符。页面冻结按暂停与恢复验收 |
| **网页内置 AI 教练 / 编排** | 前端 BYOK直连模型 + Tool Calling，工具语义与现有 MCP 46 工具同构 | 无需 Cloud MCP Relay，零后台服务器费用 |
| **外部本地 Agent（Claude Code / Cursor）** | 无法在浏览器内暴露 `stdio` | 由本地 `koii-studio-server` 承担；网页端完全不为此引入有状态云端中继 |

---

## 4. 目标架构与核心接口设计

```mermaid
flowchart TD
  subgraph UI["唯一前端工作台 apps/studio (React 19 + TS)"]
    VIEWS["Beat / Song / Sounds / Device / 交互教程 / 网页AI教练"]
    STORE["Zustand Stores"]
    PORT["StudioTransport 契约接口"]
    VIEWS --> STORE --> PORT
  end

  subgraph WEB["纯网页运行时 BrowserTransport (主力 · 零安装)"]
    WORKER["Web Worker + koii-wasm"]
    WEBMIDI["页面持有 Web MIDI 端口并提交带时间戳的输出"]
    STORAGE_WEB["OPFS 缓存 + Web Locks + .pak 导入导出"]
    CAPTURE["AudioCapture (麦克风 / 标签页内录 / 文件拖入)"]
    PORT -- "mode = browser" --> WORKER
    WORKER <--> WEBMIDI
    WORKER --> STORAGE_WEB
    WORKER --> CAPTURE
  end

  subgraph LOCAL["本地运行 shell HttpTransport (进阶 · 外部 stdio MCP)"]
    HTTP["/api/* HTTP + EventSource SSE"]
    SRV["apps/server (axum + rmcp + midir + std::fs)"]
    PORT -- "mode = http" --> HTTP --> SRV
  end

  subgraph CORE["100% 共享 Rust Core (~9,000 LOC)"]
    N["koii-notation"]
    S["koii-studio (--no-default-features: 纯计算 + 内存曲库)"]
    D["koii-device::protocol & wav (--no-default-features: Sans-IO + WAV)"]
  end

  WORKER --> N & S & D
  SRV --> N & S & D
```

### 4.1 Rust Core 跨端隔离规则

1. **`koii-notation`**：保持零 OS 依赖，无条件通过 `cargo check --target wasm32-unknown-unknown`。
2. **`koii-studio`**：
   - 新增 Cargo feature `default = ["fs"]`、`fs = ["dep:chrono", "dep:getrandom", "dep:tempfile"]`。
   - `design_store`、`json_file`、`source_index` 与 `Library` 的文件系统打开/加锁持久化方法全部以 `#[cfg(feature = "fs")]` 门控。
   - `design`、`kit`、`synth`（全部 7 引擎 DSP + FFT + 分析）、`variation`、`LibraryData` 保持无条件编译。宿主提供保存时间和曲库 JSON 的持久化。无显式 seed 的 variation 由宿主提供随机字节。
3. **`koii-device`**：
   - 新增 Cargo feature `default = ["native"]`、`native = ["dep:chrono", "dep:midir", "dep:tempfile"]`。
   - 将所有与 OS / `midir` / `std::fs` / `Instant` 无关的 EP-133 协议常量、7-bit `pack7`/`unpack7`、请求帧构建、响应解码、元数据校验、音频校验、CRC 校验与 `Sound` / `Node` 类型下沉到 `crates/koii-device/src/protocol.rs`。
   - `wav.rs` 和 `protocol.rs` 在 `wasm32-unknown-unknown` 编译。请求匹配、超时后的诊断阶段和目录分页由共享协议处理，宿主驱动时钟和 I/O。M1 的原生会话复用这些逻辑，上传的多步状态在 M2 与 Web MIDI 写入一起验证。

### 4.2 前端传输契约：`StudioTransport`

`apps/studio/src/api/transport.ts` 抽象所有网络与 SSE 边界，UI 组件与 Zustand Store 禁止直接硬编码 `fetch("/api/...")`：

```ts
export interface StudioTransport {
  readonly mode: "http" | "browser";
  command<K extends CommandName>(
    name: K,
    body?: CommandMap[K]["req"],
  ): Promise<CommandMap[K]["res"]>;
  getState(): Promise<FullState>;
  listenEvents(
    onEvent: (event: StudioEvent) => void,
    onStatus: (online: boolean) => void,
  ): () => void;
  exportScore(format: ScoreFormat, what: string): Promise<BinaryAsset>;
  fetchSampleWav(slot: number, options?: SampleReadOptions): Promise<BinaryAsset>;
}
```

`BinaryAsset` 包含字节、文件名和 MIME 类型，`SampleReadOptions` 支持 `preview` 和 `AbortSignal`。事件订阅的 `online` 表示运行时事件流可用，设备连接状态取自 `FullState` 与设备事件。

- **本地壳（`HttpTransport`）**：保持现有 `/api/*` 与 `/api/events` SSE 行为，零 WASM/WebMIDI 包体膨胀。
- **网页壳（`BrowserTransport`）**：通过 `postMessage` 与 Web Worker 内的 `koii-wasm` 通信，把设备目录、OPFS 缓存、Web MIDI 播放进度与硬件pad通知统一映射成相同的 `CommandMap` 与 `StudioEvent` 事件流。

---

## 5. 分阶段实施路线图与验收门禁（M1–M4）

| 里程碑 | 状态 | 核心工作内容 | Go / No-Go 验收标准 |
| :--- | :---: | :--- | :--- |
| **M1：核心解耦与边界固化** | 已完成 | 1. 先用 Chrome 和 EP-133 验证 SysEx 权限、握手与目录分页<br>2. 拆出无文件系统依赖的共享 core 和原生会话复用的 Sans-IO 逻辑<br>3. 通过 `StudioTransport` 统一工作台的命令、事件和二进制读取 | `cargo test --workspace --locked` 和三 crate 的 `wasm32` 无默认 feature 检查通过。运行 `pnpm typecheck`、`pnpm test:studio`，构建工作台和 server 后运行 `node --test tests/backend-contract.test.mjs` |
| **M2：WASM 封装与 Web MIDI SysEx 验证** | 已完成 | 1. 新建 `crates/koii-wasm`（`wasm-bindgen` 导出记谱、7 引擎合成、协议状态机与 WAV 编码）<br>2. 在独立 Web MIDI 验证页跑通 Chrome SysEx 目录、已占用槽元数据、空槽 WAV 上传、CRC-32 回读与 Lookahead 播放 | 在桌面端 Chrome + EP-133 硬件上通过目录读取和连续 10/10 次空槽上传回读。已记录前后台播放、急停与冻结后重新连接的实测结果。 |
| **M3：纯网页 Device 完整体验 & 消灭双前端** | 进行中 | 1. 在 `apps/studio` 落地完整 `BrowserTransport`（Web Worker + OPFS 增量缓存 + Web Locks）<br>2. 加入麦克风 / 标签页采样，在独立网页版验收连接、采样、分 Pad、播放和导出，并接入完整四视图工作台后淘汰旧 `/studio` 入口<br>3. 为整机和单项目恢复单独验收 `.pak` / `.ppak` 兼容性、槽位冲突和中断恢复 | 独立网页工作台通过使用流程验收。恢复功能开放前，归档需与官方工具双向导入，恢复项目可加载并播放，坏归档和中断写入有可验证的处置流程 |
| **M4：本地端 Release 与官网收尾** | 待推进 | 1. 为本地 `koii-studio-server`（及可选 Tauri 桌面版）发布可下载预编译包<br>2. 统一官网与 README 文案口径（去掉夸大或高版权风险演示） | 普通用户无需手动装 Rust/Node 即可双击使用本地 MCP 版 |

> [!NOTE]
> **上层新功能已从基础架构里程碑拆分独立推进**（保持与第一层核心工作台解耦）：
> - **独立交互式教学与模拟器演示引擎**：见 [INTERACTIVE_TUTORIAL_DESIGN.md](./INTERACTIVE_TUTORIAL_DESIGN.md)（按 T1–T4 独立演进）。
> - **独立 AI 协同副驾驶（BYOK 编曲 / Remix / 设备助手）**：与教学层完全分离，后续独立立项，不耦合基础架构。
> - **纯前端 `#hash` 曲谱分享**：独立轻量特性，按需单独排期。

### M3 网页设备预览

安装 Rust `wasm32-unknown-unknown` 目标与 `wasm-bindgen-cli` 后，可从仓库根目录启动浏览器独立模式：

```bash
pnpm --dir apps/studio dev:browser
```

在 Chrome 打开 `http://127.0.0.1:5175/`。连接 EP-133 后会读取采样槽、音频格式和 CRC-32。`build:browser` 生成独立静态产物 `apps/studio/dist-browser`，可用 `preview:browser` 在同一端口预览。

在「备份与上传」生成并保存完整 ZIP。ZIP 包含 Studio `manifest.json`、采样 WAV 和项目 TAR。网页会按设备公布的 PCM 长度和 CRC-32 复用 OPFS 缓存，项目数据每次从设备读取。也可以选择已有完整备份目录作为缓存来源，或解压 ZIP 后校验其中的备份目录。ZIP 完成保存并与当前设备复核后才开放空槽上传。设备断开或页面冻结会结束会话，重连后需要重新校验备份。

当前阶段验证状态摘要：

- **已落地能力**：已完成 Web MIDI SysEx 连接、Web Locks 多标签页互斥、OPFS 增量缓存与断点续传、损坏缓存自动重读、完整 ZIP 备份与 CRC-32 核对、空槽上传后回读校验；`BrowserSampler`（麦克风 / 标签页 `AudioWorklet` 采集 + 46,875 Hz WASM 编码）与 `BrowserPads`（A–D 组读取、拖拽/分配采样槽与单 Pad 试听）已接入，共享 Worker 与脚本也已从实验目录迁入 `apps/studio/src/api/ep133/` 与 `apps/studio/scripts/`。
- **M3 剩余收口**：将完整四视图工作台（Beat / Song / Sounds / Device）全面接入 `BrowserTransport`、实现整机/单项目 `.pak`/`.ppak` 恢复，并淘汰 `apps/site` 独立 `/studio`；同时继续排查大批量分页读取时偶发的 USB 断连或固件内部错误（如 `err 82`）。
