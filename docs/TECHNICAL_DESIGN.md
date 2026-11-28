# mcp-koii 技术架构与双端演进方案

## TL;DR

随着 `site/` 中的在线工作台原型通过浏览器 Web MIDI 直连实体 EP-133 K.O. II，一个架构问题浮现出来：既然网页端已经能够收发硬件 MIDI 音符，本地后端是否还有保留必要，或者双端应当如何划分边界。

回到今天的代码库，旧版技术设计里规划的「先前端、后后端」两阶段主体工程已经基本完成：`web/` 已实现完整的 React 19 四视图工作台并成为默认静态前端，Rust 工作区也已经在 4 个 Crate（约 15,678 行）内实现了 56 个 HTTP POST 命令、5 个 GET 接口、17 类 SSE 事件、46 个 MCP 工具、7 种程序合成引擎与只读硬件备份验收。当前尚未解决的缺口转移到了另一处——仓库同时维护着 `web/` 与 `site/` 两套相互独立的 React 工作台前端，且后续对浏览器能力（Web MIDI 时序、SysEx 读写、WASM DSP、可选云端 MCP 中继）的引入方式需要明确边界。

基于以上事实，本次架构设计确定为「本地端隔离优先、单核双壳、分阶段探雷演进」：将本地单二进制服务设为绝对独立的基准交付，通过编译依赖隔离、前端双入口打包与独立回归门禁，保证本地端不因网页端扩展而增加复杂度或产生性能回退；在此前提下，将共享 Rust 核心与 `web/` 工作台抽象为跨端复用层，通过阶段门禁与短周期技术验证控制网页端扩展风险。

---

## 1. 当前系统现状与已完成边界

对照代码现状，各模块的真实分布与完成度如下：

| 层级 | 主要位置 | 当前规模与实现 | 现状判断 |
| :--- | :--- | :--- | :--- |
| **Rust 本地后端** | [koii-notation](../crates/koii-notation/Cargo.toml)、[koii-device](../crates/koii-device/Cargo.toml)、[koii-studio](../crates/koii-studio/Cargo.toml)、[koii-studio-server](../crates/koii-studio-server/Cargo.toml) | 56 个 HTTP POST 命令、5 个 API GET 入口、46 个 MCP 工具与 5 个提示词。构建时将 React 工作台静态资源嵌入可执行文件 | 当前默认后端。已验证只读备份与假设备写入，真机写入、设备接收端 USB 时序和跨平台分发仍待验收，详见 [迁移记录](./RUST_MIGRATION.md) |
| **本地工作台前端** | [web/src/App.tsx](../web/src/App.tsx)、[web/src/api/types.ts](../web/src/api/types.ts)、[web/src/stores/](../web/src/stores/) | React 19 + TypeScript（`strict`）+ Vite 8 + Tailwind CSS v4 + `@ui-sdk/react` + Zustand v5；包含 `beat`、`song`、`sounds`、`device` 四视图、12 个 Store 与中英双语 | 已成为默认本地 UI，M0–M5 阶段规划已结束 |
| **官网与网页工作台** | [site/package.json](../site/package.json)、[FullWebStudio.tsx](../site/src/components/studio/FullWebStudio.tsx)、[web-midi.ts](../site/src/lib/web-midi.ts)、[AiComposerSidebar.tsx](../site/src/components/studio/AiComposerSidebar.tsx) | Next.js 15 应用，托管于 Vercel；内置一份独立的 `/studio` 工作台，通过 `requestMIDIAccess({ sysex: false })` 与主线程 `setTimeout` 驱动真机 Note On/Off，并包含自带 Key（BYOK）与剪贴板提示词编曲栏 | 与 `web/` 形成双套工作台并行维护；功能子集远小于 `web/` |
| **契约与验证套件** | [后台契约测试](../tests/backend-contract.test.mjs) 与各 Rust crate 的测试 | 公开 HTTP、SSE 与 MCP 契约、共享记谱向量、冻结音频指标、v1 数据兼容和假设备回归 | 用于验证本地后端与协议变更 |

顺着上述模块分布可以看到，早期方案关注的「原生 JS 胶水代码过重」与「前后端缺少契约」已经解决。新出现的结构性问题是：**`web/` 与 `site/` 正在各自演进一套前端工作台，而本地端与网页端在硬件访问、AI 协同形态以及运维边界上存在本质差异。**

如果不明确边界，可能出现两种不良后果：
1. 继续向 `site/` 独立补充完整编辑、SysEx 与合成器能力，导致每项交互与领域逻辑都要同步维护两遍。
2. 为了强行拉齐网页端限制（如浏览器后台节流、缺少系统文件锁），反向妥协本地单二进制版的架构纯净度、打包体积或运行时安全护栏。

---

## 2. 本地端隔离红线（核心约束）

本地单二进制版（`koii-studio-server`）面向「本地 AI Agent 通过 stdio MCP 直接协同真机硬件」的核心工作流。无论网页端未来演进到何种程度，以下 4 条隔离规则必须通过编译器依赖与 CI 构建约束强制执行：

1. **Rust 单向依赖隔离**
   - 共享 Crate（`koii-notation`、`koii-studio`、`koii-device`）只包含纯领域计算与平台无关抽象，禁止引入 `wasm-bindgen`、`web-sys` 或任何浏览器宿主语义。
   - 本地服务 Crate（[crates/koii-studio-server/](../crates/koii-studio-server/Cargo.toml)）只依赖共享核心与原生系统库（`midir`、`std::fs`、`/tmp/ep-device.lock`、`rmcp`、`axum`），与未来可能新增的 WASM 绑定 Crate 或云端中继零依赖。从仓库中移除全部网页端相关目录后，`cargo build --release -p koii-studio-server` 必须仍可无条件通过。
2. **前端双入口独立打包**
   - `web/` 拆出核心工作台后，本地与网页必须使用相互独立的入口与构建命令：`build:local` 与 `build:web`。
   - 嵌入 `koii-studio-server` 的 `build:local` 产物只包含 HTTP/SSE 传输层与纯净的硬件工作台组件，**完全不包含** WASM 胶水代码、Web MIDI 适配器、OPFS 存储代码、BYOK AI 侧边栏与云端中继客户端；运行时保持零外网请求、零额外包体膨胀。
3. **能力与安全护栏不降级**
   - 本地版继续保留单调时钟 MIDI 播放线程、`/tmp/ep-device.lock` 跨进程设备互斥锁、写入前磁盘增量备份校验与 46 个本地 stdio MCP 工具。
   - 浏览器端遇到的宿主约束（无法加跨进程文件锁、Safari 不支持 Web MIDI、切后台标签页被节流、SysEx 连续分页受浏览器驱动影响），一律在网页壳内部自行降级或给出提示，禁止倒逼核心层或本地版降低行为标准。
4. **本地门禁独立守护**
   - [后端契约测试](../tests/backend-contract.test.mjs)、`cargo test --workspace --locked` 以及 [冷启动和 release 二进制体积基准](./RUST_MIGRATION.md) 用于验证本地契约与性能。

---

## 3. 双端能力与性能边界评估（本地版 vs 网页版）

从实际工程约束与仓库已有基准出发，本地版与网页版在 5 个核心维度上的真实差异如下：

| 评估维度 | 本地版（`koii-studio-server`） | 网页版（`site/` 现状 / WASM 目标态） | 边界判断 |
| :--- | :--- | :--- | :--- |
| **AI Agent 协同（MCP）** | 原生 stdio `rmcp` 暴露 46 个工具，随 Claude Code / Cursor / Antigravity 自动拉起；直接读写本地音频路径并受本地 `Host` 与请求头保护 | 浏览器无法监听本地端口。若要开放 MCP 给外部 Agent，必须引入「云端 Remote MCP Relay（Streamable HTTP + WebSocket 长连接）」，额外带来 30–150 ms 往返延迟；生命周期绑定标签页，且无法直接读取本地磁盘音频路径 | 技术上可行且交互延迟可接受，但会引入有状态云端运维与远程写硬件鉴权面 |
| **实时 MIDI 播放时序** | 独立调度线程 + 单调时钟直连 `midir`；按 [RUST_MIGRATION.md](./RUST_MIGRATION.md) 实测，无并行构建负载下虚拟 CoreMIDI P99 抖动中位数 4.38 ms，最大漂移 6.71 ms（真机 USB 验收待完成） | 现状 [use-demo-sequencer.ts](../site/src/lib/use-demo-sequencer.ts) 使用主线程 `setTimeout`，切后台会严重降频。改用 Web Worker + Web MIDI Hardware Timestamp（`MIDIOutput.send(bytes, timestamp)` 提前 50–100 ms 预调度）后，Chromium 下抖动可压至 1–5 ms 量级 | Chromium 下可用，但受限明显：Safari 明确不支持 Web MIDI；预调度急停依赖 `MIDIOutput.clear()`，系统驱动一致性较弱 |
| **SysEx 读写与备份** | 原生 `midir` 分页收发 + `/tmp/ep-device.lock` 跨进程锁；同一台 EP-133 388 个样本增量备份实测约 125 秒（瓶颈在固件分页响应与 USB-MIDI 1.0 带宽） | 现状 [web-midi.ts](../site/src/lib/web-midi.ts) 关闭了 `sysex`。开启 `sysex: true` 后传输带宽接近原生，可用浏览器 OPFS 承接 128 MB 设备缓存；但**无法做跨进程设备锁**，且清理浏览器网站数据会丢失本地备份 | 传输速率不是瓶颈，风险集中在多工具并发冲突（如与官方 Sample Tool 同时打开）与存储易失性 |
| **DSP 合成与音频分析** | `koii-studio` 原生 Rust 渲染并分析内置电钢琴预设耗时中位数 28.6 ms（原 Python 为 94.5 ms） | 现状 [StudioSoundsPanel.tsx](../site/src/components/studio/StudioSoundsPanel.tsx) 为 4 引擎简化 Web Audio 演示；将 `koii-notation` 与 `koii-studio` 编译至 `wasm32-unknown-unknown` 并在 Worker 执行，吞吐约达原生 50%–80%（同场景估算 40–60 ms） | 性能充足，无需用 TypeScript 重写复杂 DSP 逻辑 |
| **内置 AI 交互定位** | 本地版默认不内置 LLM 聊天栏，保持纯粹硬件工作台形态，专注服务外部 MCP Agent | 网页版面向无本地 Agent 的访客，适合默认挂载可选的 BYOK / 剪贴板提示词编曲侧栏 | 通过前端插件槽按构建配置区分开关，避免核心代码分叉 |

汇总上述对比，**网页版在算力与纯音乐制作体验上并不会因为性能不足而「不可用」，真正的硬分界在于 MCP 宿主生命周期、跨进程设备锁、Safari 兼容性以及有状态中继带来的额外复杂度。**

---

## 4. 目标架构：单核双壳（Single Core, Dual Runtime）

为了让双端在不各自维护一套业务代码的前提下同步演进，同时守住第 2 节的本地隔离红线，仓库采用「单核双壳」结构：

```mermaid
flowchart TD
  subgraph UI["唯一前端工作台 (web/)"]
    CORE_UI["Beat / Song / Sounds / Device 视图与 Zustand Stores"]
    PORT["StudioTransport 契约接口 (56 命令 + 17 事件)"]
    SLOT["可选扩展槽 (capabilities / rightPanel)"]
    CORE_UI --> PORT
    CORE_UI --> SLOT
  end

  subgraph LOCAL_SHELL["本地入口 build:local (零网页依赖)"]
    HTTP_TR["HTTP / SSE Transport"]
    SERVER["koii-studio-server (midir + std::fs + 文件锁 + stdio MCP)"]
    HTTP_TR --> SERVER
  end

  subgraph WEB_SHELL["网页入口 build:web (独立装配)"]
    WASM_TR["Worker Transport + Lookahead Web MIDI + OPFS"]
    WASM_MOD["koii-wasm (编译至 wasm32)"]
    AI_UI["BYOK / 剪贴板 AI 侧边栏"]
    RELAY["可选云端 MCP Relay (DO WebSocket)"]
    WASM_TR --> WASM_MOD
    WASM_TR -.-> RELAY
  end

  subgraph SITE["纯展示官网 (site/)"]
    LANDING["首页 / 文档 / 轻量 Demo -> 跳转 web/ 静态产物"]
  end

  subgraph RUST_CORE["100% 共享 Rust 核心 (纯逻辑 + 平台无关 Trait)"]
    C_NOT["koii-notation"]
    C_STU["koii-studio (抽象 Storage)"]
    C_DEV["koii-device (Sans-IO 协议状态机)"]
  end

  PORT -- "本地构建" --> HTTP_TR
  PORT -- "网页构建" --> WASM_TR
  SLOT -- "build:web 挂载" --> AI_UI

  SERVER --> C_NOT
  SERVER --> C_STU
  SERVER --> C_DEV
  WASM_MOD --> C_NOT
  WASM_MOD --> C_STU
  WASM_MOD --> C_DEV
```

实现该架构只需要在现有代码上做 4 处解耦改造，不需要推翻重写任何已经验证过的业务逻辑：

1. **`koii-device`：协议状态机 Sans-IO 化**
   - [crates/koii-device/src/files.rs](../crates/koii-device/src/files.rs) 已经抽出了 `pub trait DeviceWire`。当前唯一阻碍直接编译进 WASM 的点，是 `receive(&mut self, timeout: Duration)` 采用了同步阻塞等待（浏览器 Worker 不能同步阻塞等待 Web MIDI 回调），以及文件锁定直接耦合在同模块内。
   - 改造方式是将 SysEx 分页收发、7-bit 编解码、CRC-32 校验与覆盖保护抽成输入字节帧、输出待发送帧的状态机（或异步 `DeviceWire`），使原生 `midir` 与浏览器 Web MIDI 共享全部设备协议代码。
2. **`koii-studio`：持久化抽象 `Storage` Trait**
   - `koii-notation` 已零 OS 依赖；`koii-studio` 中的 7 种合成引擎、变体混合、Kit 生成与音频分析同样为纯 Rust 计算。
   - 仅 [library.rs](../crates/koii-studio/src/library.rs)、[design_store.rs](../crates/koii-studio/src/design_store.rs)、[source_index.rs](../crates/koii-studio/src/source_index.rs) 与 [json_file.rs](../crates/koii-studio/src/json_file.rs) 直接调用文件系统。将读写收敛到最小 `Storage` trait 后，本地端保留 `std::fs` 原子替换实现，网页端接入 OPFS / IndexedDB。
3. **`web/`：传输层抽象与 AI 插件槽隔离**
   - 将 [web/src/api/client.ts](../web/src/api/client.ts) 与 [web/src/api/sse.ts](../web/src/api/sse.ts) 的调用封装在 `StudioTransport` 接口后面，使全部 UI 与 Zustand Store 不再直接感知 `/api/*` 或 WASM Worker。
   - 在 `App.tsx` 壳层增加 `capabilities` 与 `rightPanel` 挂载点：`build:local` 入口完全不引入 AI 侧边栏，保证界面纯粹与产物零污染；`build:web` 按需挂载并支持收起。
   - 可选混合探测能力：`build:web` 在浏览器端打开时可按用户授权探测本机 `127.0.0.1:8133`，检测到本地服务时提示切换，但该逻辑完全属于网页端，不反向影响 `build:local`。
4. **`site/`：退回纯官网与引导入口**
   - [site/](../site/package.json) 不再继续维护简化版 `/studio` 工作台，仅保留产品介绍、SEO 文档与极简体验入口，完整在线工作台统一托管 `web/` 的 `build:web` 静态构建产物。

---

## 5. 云端中继成本估算与安全护栏（可选 Stage 3）

如果在未来决定为网页版补充「云端 Remote MCP Relay」，必须采用 **Cloudflare Workers + Durable Objects（强制开启 WebSocket Hibernation API）**，不能用无状态 Serverless 轮询。开启休眠后，网页用户挂机等待期间不会持续计费 GB-s 内存时长，只在 MCP JSON 消息经过时唤醒计费。

### 成本量级估算（Workers Paid 基础套餐起步价 \$5/月）

- **纯静态网页模式（仅 WASM + Web MIDI + BYOK，不开 Relay）**：DSP 与编曲全在用户浏览器计算，大模型直连用户自带 Key，后端计算成本为 **\$0**。
- **开启 Cloud MCP Relay（1,000 DAU × 每人每日 50 次工具调用）**：月度约 150 万条中继消息，处于基础套餐包含额度内，月账单约 **\$5**。
- **开启 Cloud MCP Relay（10,000 DAU × 每人每日 100 次工具调用）**：月度约 3,000 万条中继消息，预估月账单约 **\$5–\$15**。

### 强制防刷与硬件安全护栏

若实施 Relay 阶段，以下护栏须与功能同步上线，防止账单失控或远程误操作用户设备：
- **严禁音频二进制过中继**：中继单帧严格限制在 ≤ 64 KB 且只允许 JSON 控制指令；自定义采样、WAV 下载与录制均留在用户浏览器内完成。
- **连接配对与滥用限流**：接入 Cloudflare Turnstile 或短效配对码鉴权，限制单 IP 并发 Durable Object 实例数，空闲连接超过 15 分钟自动休眠释放或断开。
- **账单阈值与降级开关**：配置账号级消费告警与总控降级开关；触发阈值时中继返回明确降级提示，网页端继续保持纯静态可用，并引导需要 MCP 的用户改用免费的本地单二进制版。
- **远端高危写入保护**：涉及覆盖真机样本槽或修改 Pad 的远端 MCP 调用，浏览器端必须弹出明确确认提示并校验目标槽位保护，避免未授权远端脚本写入硬件存储。

---

## 6. 分阶段演进与防烂尾止损机制（Stage 0–3）

网页端尝试完整替代本地能力时，技术上存在三个高风险瓶颈：
- **瓶颈 A（浏览器 SysEx 连续传输稳定性）**：部分操作系统驱动或 USB Hub 在浏览器高速收发数百个 SysEx 分页包（全机备份、WAV 上传）时可能出现丢包或超时。
- **瓶颈 B（浏览器后台省电冻结）**：Chromium 随版本更新持续收紧后台标签页定时器与 Worker 调度配额，长时挂机充当 MCP 服务端可能被系统冻结。
- **瓶颈 C（Remote MCP 客户端碎片化）**：各家 AI 客户端对远程 Streamable HTTP、OAuth 流程与断线重连的实现差异较大，长期跟踪兼容的维护成本可能超出预期。

为防止在全能网页版上陷入高沉没成本、做了一半却卡在浏览器底层限制的境地，演进过程按「每一步都可独立收割价值、高风险项先用最小 Spike 探路」划分为 4 个阶段：

| 阶段 | 核心交付 | Go / No-Go 验收标准 | 止损与兜底策略（卡住时怎么收场） |
| :--- | :--- | :--- | :--- |
| **Stage 0：本地版发布验收** | 验证真机写入、设备接收端 USB 时序与跨平台分发 | 逐项完成 [迁移记录](./RUST_MIGRATION.md) 中的待验收事项 | 本地 MCP 和独立 Web 共用同一个可执行文件 |
| **Stage 1：单核合并 + 纯计算 WASM 网页版**（零风险） | 1. 完成 `koii-studio` 的 `Storage` 抽象并编译 `koii-wasm`（只含记谱与 7 引擎合成分析）<br>2. `web/` 抽象 `StudioTransport` 并拆出 `build:local` / `build:web`<br>3. `web/` 网页版配备 Lookahead Web MIDI（仅 Note 收发），`site/` 退回纯官网 | `build:local` 本地回归零变化；网页版拥有完整 4 视图、7 引擎合成、导出与稳定 Chromium Web MIDI 演奏；彻底消除两套前端代码 | **即便 Stage 2 与 Stage 3 全部放弃，这一步也已消除双套前端维护负担，并得到一个零运维、\$0 成本且能力显著增强的纯静态在线工作台** |
| **Stage 2：浏览器 SysEx 最小 Spike**（限期 1–2 天） | 改造 `koii-device` 为 Sans-IO 状态机后，用极简测试页跑通 Web MIDI `sysex: true` 目录读取、样本上传与 OPFS 增量缓存 | 在 macOS / Windows 主流 USB 连接下连续 10 次目录读取 + 样本上传 + CRC 校验 10/10 成功且无浏览器卡死 | **若 Spike 出现难解的跨系统丢包或阻塞，立刻止损：** 网页版不开放 SysEx 写入与全机备份，在「设备管理 / 上传样本」按钮处直接引导下载本地版 |
| **Stage 3：Remote MCP Relay 最小 Spike**（限期 2–3 天） | 搭建最小 Cloudflare Durable Object 中继，仅接通 3 个核心工具（`check_pattern`、`play`、`stop`）与主流客户端实测 | 端到端延迟 < 200 ms、休眠唤醒正常、断连状态提示清晰、护栏生效 | **若客户端兼容过于碎片化或后台保活不可靠，立刻止损：** 砍掉云端中继，网页版永久保持纯静态 \$0 运维模式，外部 Agent MCP 协同归本地版专属 |

---

## 7. 验证体系与参考资料

### 7.1 跨端验证与本地门禁矩阵

所有端到端与回归检查沿用 [RUST_MIGRATION.md](./RUST_MIGRATION.md) 确立的契约基线，并针对双壳分离增加隔离校验：

| 验证层级 | 范围与执行命令 | 守门目标 |
| :--- | :--- | :--- |
| **前端静态与单测** | `pnpm --dir web typecheck && pnpm --dir web lint && pnpm --dir web test:run` | 守住 `StudioTransport`、领域纯函数、Zustand Store 与 UI 交互；`build:local` 产物构建后需检查不得包含 WASM 或在线 AI 依赖 |
| **Rust 工作区与隔离校验** | `cargo test --workspace --locked` | 验证 `koii-notation`、`koii-device`、`koii-studio` 与 `koii-studio-server` 逻辑与隔离编译，确保本地服务器 Crate 零网页端依赖 |
| **公开后端契约** | `cargo build --locked -p koii-studio-server` 后执行 `node --test tests/backend-contract.test.mjs` | 校验 46 个 MCP 工具和 5 个提示词目录、SSE 播放事件、MIDI/MusicXML 导出、预设 WAV 指标和 v1 数据兼容 |
| **真机实机验收** | USB MIDI 实时演奏、Pad 双向亮灯、增量备份、安全空槽上传与 CRC-32 回读 | Stage 0 发布验收与 Stage 2 Spike 均需在真实 EP-133 硬件上完成逐项实测 |

### 7.2 硬件协议与上游参考

| 参考资源 | 位置 / 定位 | 在当前架构中的作用 |
| :--- | :--- | :--- |
| [EP-133 UI 视觉与交互规范](./ep133-reference/DESIGN_SYSTEM.md) | 硬件机身比例、超级段码屏分区、色板与 `@ui-sdk/react` 样式约定 | `web/` 统一前端的视觉与键盘可达性基准 |
| [Rust 后端迁移记录与发布验收](./RUST_MIGRATION.md) | 冷启动、渲染耗时和 MIDI 抖动实测与真机验收清单 | Stage 0 发布验收与本地门禁的量化依据 |
| [kmorrill/ep-series-sysex](https://github.com/kmorrill/ep-series-sysex) | MIT · EP 系列 SysEx 分页、7-bit 编码与 `.pak` 格式逆向规范 | [crates/koii-device/src/files.rs](../crates/koii-device/src/files.rs) 的协议对照源 |
| [phones24/ep133-export-to-daw](https://github.com/phones24/ep133-export-to-daw) / [seajaysec/ep-unity](https://github.com/seajaysec/ep-unity) | 浏览器 Web MIDI 管理 EP-133 样本与备份的社区实现 | Stage 2 做浏览器 SysEx Spike 时的握手与边界参考 |
| [garrettjwilke/ep_133_sample_tool](https://github.com/garrettjwilke/ep_133_sample_tool) | 离线桌面端 Sample Tool 实现 | 轻量工程备份与设备交互细节参考 |
