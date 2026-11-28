# Rust 后端迁移记录与发布验收

当前源码默认使用 Rust，安装流程见 [README](../README.zh-CN.md)。历史对照以 `494ce0e` 的 Python 后端为起点，删除前的实现与测试见 Git 提交 `6bc7f3f`。

## 收益、成本和瓶颈

| 目标 | 收益 | 成本和瓶颈 |
| --- | --- | --- |
| 本地分发 | 将 MCP、Web 静态资源和后端打成每个平台一个可执行文件，减少用户配置 Python、NumPy、SciPy 和 MIDI 扩展的步骤。 | 每个目标平台仍须验证打包、MIDI 系统依赖和安装后的两个启动入口。 |
| 并发与实时 MIDI | 显式类型表达事件、设备状态和命令，独立线程将 MIDI 调度与 HTTP、MCP、DSP 工作隔离。 | 时序受操作系统、USB、负载和调度方式影响。 [播放调度](../crates/koii-studio-server/src/player.rs) |
| 音频处理 | 迁移合成、分析、编辑与 WAV 重采样。 | 算法与随机数差异可能改变音高检测、循环点、音色与上传指纹。 [合成与分析](../crates/koii-studio/src/synth/mod.rs) · [WAV 转换](../crates/koii-device/src/wav.rs) |
| EP-133 设备访问 | MIDI I/O 与 SysEx 编解码、文件会话分离，可以用协议记录重放失败。 | 固件响应、分页节奏、短页、CRC、跨进程锁和取消时机都会影响真机行为。 [设备协议](../crates/koii-device/src/files.rs) |

本机抽样使用 macOS 26.6 arm64、Python 3.12.7、NumPy 2.5.5 和 SciPy 1.18.1。每项预热一次，计时 9 次并取中位数。2 秒单声道电钢琴预设的渲染为 10.4 ms，分析为 35.8 ms。1 秒单声道 440 Hz 正弦从 48 kHz 重采样到 46,875 Hz 的 Lanczos 路径为 196.6 ms。这组数据只衡量各函数在本机的耗时，可用于选取后续性能用例。

## 每批迁移的合格条件

| 对外边界 | 必须通过的检查 |
| --- | --- |
| HTTP / SSE / MCP | 冻结请求参数、默认值、响应字段、HTTP 状态、错误位置和用户可见的错误语义。比较 SSE 事件顺序、状态快照、断线重连与 MCP/浏览器共享状态。MCP 校验工具和提示词目录、输入 schema、正常响应和调用错误。仅规范化时间戳、临时路径、端口及明确属于平台的 MIDI 设备信息。 |
| 记谱、编曲和导出 | 同一组输入的结构化解析、警告、诊断行列及顺序一致。MIDI 比较解码后的 tempo、绝对 tick、通道、音符、力度、同 tick 的 note-off 优先顺序和尾部时长。MusicXML 重新读入后比较音高、起点、时值、和弦、休止、连音及拍号。 |
| 播放与时序 | 对照 MIDI 和 SSE 事件，验证播放、排队切环、立即切换、停止及断连时的 note-off。沿用现有 32 次触发的漂移门槛 `< 10 ms`。真机上在相同曲目、设备和负载下每个实现各跑 5 次。对 P95 和 P99 抖动分别比较，候选 5 次读数的中位数须在 Python 5 次读数的最大值以内。 |
| DSP / WAV | 采样率、声道数、帧数、PCM 布局和已有设计的默认值精确匹配。已有正弦和电平用例要求音高误差 `< 5 cent`、归一化峰值误差 `< 0.05 dB`。各合成引擎和重采样路径先固化确定输入，按峰值、频谱、包络、循环点和参考试听评估。上传同一份 PCM 时，设备读回字节及 CRC 必须一致。 |
| 持久化 | 使用旧作品库、音色设计、采样、Pack 和备份的数据格式。校验内容、引用、格式版本、数据目录及环境变量优先级，覆盖编辑、重启和失败重试。 |
| EP-133 文件协议 | 用假设备回放短页、错误帧、超时、竞争、半途取消和重试，比较发送帧、CRC、设备状态和本地状态。真机记录型号、固件和系统，验收 USB MIDI、只读备份、空槽上传读回、自有上传删除、Pad 修改与撤销、项目与 Pack 状态。真机写入使用有完整备份的测试项目和可用槽位。 [协议测试](../crates/koii-device/src/files.rs) · [样本写入](../crates/koii-studio-server/src/samples/tests.rs) · [Pack 测试](../crates/koii-studio-server/src/packs/tests.rs) |

历史迁移逐批对照了 Python 和 Rust。日常回归使用固定输入和预期结果。性能比较使用同机同负载和 release 构建，记录冷启动到 MCP 可用、代表性请求的 P50/P95、渲染和分析耗时及峰值 RSS。

macOS 8 核主机在高负载时通过虚拟 CoreMIDI 端口对照了 Python 和 Rust release。两端各跑 5 次，每次 32 个音符，间隔 50 ms。Rust 有 4 次最大漂移不超过 3.81 ms，第 5 次为 67.85 ms。两端最大漂移均超过 10 ms。Rust 发送端 SSE 在慢次也记录到 67.78 ms。该项验收仍失败，MIDI 文件的绝对 tick 对照继续通过。

在没有并行构建的同机复测中，虚拟 CoreMIDI 上的 Rust release 连续 5 次均低于 10 ms，最慢一次为 6.71 ms。Python 有 3 次低于 10 ms，最慢一次为 18.82 ms。Rust 的 P95、P99 抖动中位数分别为 4.13、4.38 ms，Python 五次的最大值分别为 15.31、16.77 ms。该组测量仍使用虚拟接收端，真机 USB 时序验收待完成。

连接同一台 EP-133 的实际 USB MIDI 输出后，Python 与 Rust release 交错各跑 5 次，每次 32 次触发，并检查到所有 note-off。用 CoreMIDI 发送返回后记录的 SSE 时间戳计算，Rust 5 次均低于 10 ms，最慢一次为 7.58 ms。Rust 的 P95、P99 抖动中位数为 3.36、4.66 ms，Python 五次的最大值为 16.86、18.97 ms。EP-133 的 USB 输入端口未回传这些音符，设备实际收到或发声的时刻仍需独立测量。

同一次 macOS arm64 测试以独立 Web 服务的 `/api/state` 首次响应衡量冷启动，5 次中位数为 Python 783 ms、Rust release 35 ms。在请求中关闭备份相似度，渲染和分析内置电钢琴预设，预热 1 次后各跑 11 次。HTTP 响应耗时中位数为 94.5 和 28.6 ms，P95 为 103.7 和 37.2 ms。预览后的常驻内存分别为 118.8 和 37.4 MiB。带 React 工作台和旧版页面的 release 文件约 11.3 MiB。

启用 Web 的 MCP stdio 分别冷启动 5 次，从创建进程计到返回完整工具目录。所测中位数为 Python 1,404 ms、Rust release 12 ms。仅执行初始化和读取工具目录时，进程峰值 RSS 中位数分别为 133.7 和 10.7 MiB。

Python 与 Rust 共用 `/tmp/ep-device.lock`。在 macOS 上，Python 持锁时，另一个 Rust 服务进程的样本读取约 15 秒后超时并返回占用者。Python 释放锁后，Rust 完成同一读取。 [Rust 标准库文档](https://doc.rust-lang.org/std/fs/struct.File.html#method.try_lock)

## 迁移顺序

1. 将记谱、编曲、MIDI 和 MusicXML 迁移至纯计算模块，并为记谱和编曲保留共享测试向量。
2. 接入本地 HTTP/SSE、MCP stdio、模拟器与作品库。检查两个启动入口、浏览器重连、并发操作的可见状态和旧数据的双向读取。用临时数据目录启动新旧进程，依次执行写入场景。
3. 迁移 DSP 和播放调度。对照音频指标和操作序列，测量普通播放与渲染并发时的时序。
4. 迁移 SysEx 写入和真机功能，先验证只读、假设备及故障处理。真机写入和 USB 接收端时序继续作为发行验收项。

## 已有自动检查

第一批 Rust 实现在 [koii-notation](../crates/koii-notation/src/lib.rs)，包括记谱解析、编曲展开、拍位与时间轴、浏览器乐谱结构、MIDI 和 MusicXML 导出。

第二批已实现 [Rust 作品库](../crates/koii-studio/src/library.rs)，兼容 `library.json` v1、旧数据目录、Pattern、Song 和自定义别名。Rust 写入先锁定并重新读取磁盘快照，再原子替换文件。Python 与 Rust 共用同一数据目录时，切换前先退出当前后端。HTTP 和 MCP 入口随后复用同一个库实例。

[Rust 候选服务](../crates/koii-studio-server/src/main.rs)已接入工作台的记谱校验、编曲、作品保存、别名和文件导出。HTTP 与 MCP 共用作品库和播放状态。独立播放线程按单调时钟调度，支持浏览器模拟器、原生 MIDI、循环边界换段、立即切换、停止和断连。黑盒测试验证 SSE 的通道、note-off、pass 和 stopped 顺序。

[koii-device](../crates/koii-device/src/lib.rs)已实现 EP-133 样本和项目的只读 SysEx 传输、样本试听、PCM/WAV 转换，以及带取消和 CRC 复用的增量备份。Rust 候选服务暴露样本列表、试听、WAV 下载和备份入口。同一台 EP-133 的 388 条样本目录项与 Python 一致，槽位 207 下载的 4,032 字节 WAV 逐字节一致。测试还使用假设备覆盖分页、校验失败、备份完成和取消。

2026 年 11 月 28 日在这台 EP-133 上复测只读备份。已有备份的 372 个文件全部通过 CRC 检查。Rust release 在隔离目录用约 125 秒完成增量备份，写出 388 个样本和 9 个项目。跟基准 CRC 相同的 363 个样本和 6 个项目文件逐字节一致。真机设备状态在这组检查中只读。

[Rust 音色设计入口](../crates/koii-studio/src/design.rs)提供参数范围、默认值、33 个预设和兼容 Python 的校验信息。Web 可以打开、保存、删除设计，MCP 可以查询参数和预设、保存与列出设计。两端共用 `designs.json`，原有的槽位关联和录音索引随设计库读回。跨进程测试由 Python 创建、Rust 保存、Python 读回，并检查 SSE 的设计库变更事件。

Rust 候选服务的 `design_preview` 支持七种程序合成引擎（Analog、FM、Pluck、Modal、Metal、Additive 和 Noise），包括多声部、随机 LFO、噪声、混响和 Lo-fi。Rust 按 Python 序列化设计并生成相同的随机序列，重复渲染返回一致的输出。33 个内置预设、四个基础边界用例和一个带 Unicode 名称的立体声随机设计均按 Python 对照。WAV 的采样率、声道、位深和帧数一致，PCM 最多相差一个最低有效位，可检测音高误差小于 5 音分，峰值误差小于 0.05 dB。频谱、包络、根音和循环点也纳入对照。

`source_get` 和 `source_design` 已读取 Python 的录音索引、WAV 文件及最新完整备份的 `slot:` 音源。采样引擎支持裁剪区间、反向、普通播放和颗粒播放。WAV 读取保留原有声道，按原采样编辑的多相滤波换算到 46,875 Hz。非破坏性预览支持裁剪、去静音、淡入淡出、反向、归一化、增益和转单声道，并返回原接口的分析与起音点。差分用例覆盖旧双声道录音、44.1 kHz 备份及 48 kHz 浮点 WAV。

候选服务现已覆盖 Python 的 56 个 HTTP POST 命令、5 个 API GET 入口、46 个 MCP 工具和 5 个提示词。MCP 契约测试比对完整目录、工具说明、输入和输出 schema、提示词参数，以及代表性调用的文本和结构化响应。音源导入、变调、拉伸、切片、编辑存档和 Bounce 使用同一组 WAV 及 Python 生成的旧数据进行跨后端对照。音色工具对照固定种子的变体、混合、72 个鼓组音色、272 个出厂音色，以及备份相似度排名和缓存复用。

模拟 EP-133 覆盖上传分页、PCM 读回及 CRC、覆盖保护、失败重试、Pad 修改和撤销、项目切换、Kit 进度与设计关联、Pack 安装与卸载。Pack 写 Pad 时在设备会话内校验当前项目，卸载时保留用户改过的 Pad、样本和库里的作品。真机写入和时序仍须按上面的标准验收。 [设备协议和写入](../crates/koii-device/src/files.rs) · [模拟设备](../crates/koii-studio-server/src/samples/tests.rs) · [Pack 和 Kit 回归](../crates/koii-studio-server/src/packs/tests.rs)

编译 release 前先构建 `web/dist`。同一个 macOS 可执行文件可在仓库之外启动 MCP stdio 与独立 Web，并提供嵌入的 React 工作台。正式分发前仍待验证真机写入、设备接收端 USB 时序及其它分发平台。

Ubuntu 22.04.5 arm64 上也已原生构建 release。将二进制复制到仓库之外后，MCP stdio 能初始化、列出全部工具和提示词并保存 Pattern；独立 Web 能提供嵌入资源、读回同一 Pattern、导出 MIDI 并渲染 WAV。Linux 二进制使用系统 ALSA 库 `libasound.so.2`。本轮 Linux 实跑使用本地临时虚拟机，USB 设备验收仍在 macOS 真机上进行。Linux x86_64 和 Windows 的安装与启动待验证。

```bash
pnpm --dir web install --frozen-lockfile
pnpm --dir web test:run
pnpm --dir web build
cargo test --workspace --locked
cargo build --locked -p koii-studio-server
node --test tests/backend-contract.test.mjs

cargo build --release --locked -p koii-studio-server
KOII_STUDIO_TEST_SERVER=target/release/koii-studio-server node --test tests/backend-contract.test.mjs
```

契约测试在临时目录使用动态端口和模拟器。旧作品库 v1、MIDI 文件和 33 个预设的音频指标使用移除前保存的 [固定基准](../tests/fixtures/backend_contract.json)。

纯计算模块可以直接读取 [notation_contract.json](../tests/fixtures/notation_contract.json)。每条 `events` 记录依次是约分后的拍数、事件类型、MIDI 音符、力度、目标通道。拍数用分数字符串表示。显式通道从 1 开始，`null` 代表使用连接的默认通道。错误位置按 Unicode 字符计数并从 1 开始。

公开 MCP 目录基准见 [mcp-catalog.json](../crates/koii-studio-server/assets/mcp-catalog.json)。公开契约变更需单独评审。
