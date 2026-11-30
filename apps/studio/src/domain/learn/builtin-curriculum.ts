import type { GuideCatalogEntry } from "@/domain/learn/types";

export const BUILTIN_GUIDE_CATALOG: GuideCatalogEntry[] = [
  {
    id: "1",
    title: "Hardware I/O & Connectivity",
    zhTitle: "硬件接口与连接方式",
    source: "",
    parent: "",
    kind: "builtin",
    path: "builtin/en/1.md",
    zhPath: "builtin/zh/1.md",
  },
  {
    id: "2",
    title: "Volume & Gain Staging",
    zhTitle: "总音量与电平控制",
    source: "",
    parent: "",
    kind: "builtin",
    path: "builtin/en/2.md",
    zhPath: "builtin/zh/2.md",
  },
  {
    id: "3",
    title: "Architecture & Quick Start",
    zhTitle: "工程结构与快速上手",
    source: "",
    parent: "",
    kind: "builtin",
    path: "builtin/en/3.md",
    zhPath: "builtin/zh/3.md",
  },
  {
    id: "4",
    title: "Panel Zones, Keys & Modifiers",
    zhTitle: "面板分区、修饰键与手势",
    source: "",
    parent: "",
    kind: "builtin",
    path: "builtin/en/4.md",
    zhPath: "builtin/zh/4.md",
  },
  {
    id: "7",
    title: "Beatmaking Workshop",
    zhTitle: "实战做鼓工作坊",
    source: "",
    parent: "",
    kind: "builtin",
    path: "builtin/en/7.md",
    zhPath: "builtin/zh/7.md",
  },
  {
    id: "7.1",
    title: "Your First Four-Part Beat",
    zhTitle: "从零写出第一段四声部节拍",
    source: "",
    parent: "7",
    kind: "builtin",
    path: "builtin/en/7.1.md",
    zhPath: "builtin/zh/7.1.md",
  },
  {
    id: "7.2",
    title: "Quantize, Swing, Note Repeat & Scenes",
    zhTitle: "量化网格、摇摆、滚奏与段落切换",
    source: "",
    parent: "7",
    kind: "builtin",
    path: "builtin/en/7.2.md",
    zhPath: "builtin/zh/7.2.md",
  },
  {
    id: "8",
    title: "Sound, Main & Tempo",
    zhTitle: "选音色、工程切换与速度控制",
    source: "",
    parent: "",
    kind: "builtin",
    path: "builtin/en/8.md",
    zhPath: "builtin/zh/8.md",
  },
  {
    id: "9",
    title: "Record, Step Mode, Keys & Erase",
    zhTitle: "录音、步进编程、音阶键与擦除",
    source: "",
    parent: "",
    kind: "builtin",
    path: "builtin/en/9.md",
    zhPath: "builtin/zh/9.md",
  },
  {
    id: "10",
    title: "Sampling & Chopping",
    zhTitle: "采样录制与切片重组",
    source: "",
    parent: "",
    kind: "builtin",
    path: "builtin/en/10.md",
    zhPath: "builtin/zh/10.md",
  },
  {
    id: "11",
    title: "Master FX, Punch-In & Fader Motion",
    zhTitle: "总线效果、Punch-In 与推子自动化",
    source: "",
    parent: "",
    kind: "builtin",
    path: "builtin/en/11.md",
    zhPath: "builtin/zh/11.md",
  },
  {
    id: "12",
    title: "Velocity, Groove & Scene Arrangement",
    zhTitle: "力度动态、律动与 Scene 编排",
    source: "",
    parent: "",
    kind: "builtin",
    path: "builtin/en/12.md",
    zhPath: "builtin/zh/12.md",
  },
  {
    id: "14",
    title: "Quick Reference Tables",
    zhTitle: "常用速查表",
    source: "",
    parent: "",
    kind: "builtin",
    path: "builtin/en/14.md",
    zhPath: "builtin/zh/14.md",
  },
  {
    id: "14.1",
    title: "Essential Key Combos",
    zhTitle: "高频组合键速查",
    source: "",
    parent: "14",
    kind: "builtin",
    path: "builtin/en/14.1.md",
    zhPath: "builtin/zh/14.1.md",
  },
  {
    id: "14.2",
    title: "MIDI Note & Pad Map",
    zhTitle: "MIDI 音符与打击垫对照表",
    source: "",
    parent: "14",
    kind: "builtin",
    path: "builtin/en/14.2.md",
    zhPath: "builtin/zh/14.2.md",
  },
];

const BUILTIN_MARKDOWN_BY_PATH: Record<string, string> = {
  "builtin/zh/1.md": `# 硬件接口与连接方式

EP-133 顶部集成了音频输入输出、时钟同步、MIDI 与 USB-C 五个物理接口，点击下方或左侧任意接口即可查看对应作用。

## 音频输出与输入（OUTPUT / INPUT）

- \`OUTPUT\`：3.5mm 立体声线性输出与耳机接口，接监听音箱、耳机或声卡录音通道。
- \`INPUT\`：3.5mm 立体声线性输入口，可在 \`SAMPLE\` 模式下直接录制手机、黑胶唱机、合成器或桌面音频。

## 同步、MIDI 与 USB-C（SYNC / MIDI / USB）

- \`SYNC\`：3.5mm 模拟脉冲时钟输入输出，可与口袋合成器、模块化设备或节奏机同步拍速。
- \`MIDI\`：TRS Type-A 标准 MIDI IN / OUT，可外接 MIDI 键盘弹奏旋律，或驱动外部音源。
- \`USB\`：通过 USB-C 供电并传输双向 MIDI 与高音质采样数据；连上电脑后点击顶部「连接真机」即可双向联动。
`,

  "builtin/en/1.md": `# Hardware I/O & Connectivity

The top edge of the EP-133 houses audio, analog sync, TRS MIDI, and USB-C ports.

## Audio OUTPUT and INPUT

- \`OUTPUT\`: 3.5 mm stereo line/headphone output for monitors, headphones, or recording interfaces.
- \`INPUT\`: 3.5 mm stereo line input used during \`SAMPLE\` capture from synths, phones, turntables, or computers.

## SYNC, MIDI, and USB-C

- \`SYNC\`: 3.5 mm analog clock in/out for locking tempo with Pocket Operators or modular gear.
- \`MIDI\`: TRS Type-A MIDI IN / OUT for external keyboards or controlling outboard hardware synths.
- \`USB\`: USB-C power, class-compliant MIDI, and sample transfer. Connect to control this Studio tab live.
`,

  "builtin/zh/2.md": `# 总音量与电平控制

转动 \`VOLUME\` 旋钮可以调节机内扬声器与 \`OUTPUT\` 耳机/线性输出的整体听音电平；建议演出或采样监听时保持适中输出，避免监听或录音输入削波失真。
`,

  "builtin/en/2.md": `# Volume & Gain Staging

Turn \`VOLUME\` to set the analog gain feeding the built-in speaker and the \`OUTPUT\` stereo jack. Leave headroom before downstream speakers or recording inputs to keep transients clean.
`,

  "builtin/zh/3.md": `# 工程结构与快速上手

理解 EP-133 的三层层级，就能立刻在脱离电脑的情况下写出完整编曲。

## 工程、场景与分组层级

- **Project（1–9）**：机身最多保存 9 个独立工程。出厂 \`1–5\` 通常放了演示曲目，\`6–9\` 为空白槽位，非常适合练习；按住 \`MAIN\` 再按 \`1\`–\`9\` 切换。
- **Group（\`A\` / \`B\` / \`C\` / \`D\`）**：每个工程分成 4 个互相独立的乐器组，常见分法是 \`A\` 鼓组、\`B\` 贝斯、\`C\` 和弦/旋律、\`D\` 人声或采样切片。
- **Pad（\`.\` \`0\` \`ENTER\` \`1\`–\`9\`）**：每组有 12 个带力度感应的打击垫，可以各自装载机内或自录采样，并写进当前 Pattern。

## 一分钟写入第一段节奏

1. 按住 \`MAIN\` 并点按 \`6\` 切换到空工程。
2. 按 \`SOUND\` 选择 \`A\` 组音色，再按 \`MAIN\` 回到主界面。
3. 先按住 \`RECORD\` 不放再按 \`PLAY\` 启动实时录音，敲击 \`.\` 和 \`1\` 录下基础律动。
`,

  "builtin/en/3.md": `# Architecture & Quick Start

EP-133 organizes every song into three clear layers so you can build full grooves without menu diving.

## Projects, Scenes, Groups, and Pads

- **Project (1–9)**: Up to 9 independent projects live on the unit. Slots \`1\`–\`5\` hold factory demos while \`6\`–\`9\` start empty; hold \`MAIN\` and press \`1\`–\`9\` to switch.
- **Groups (\`A\` / \`B\` / \`C\` / \`D\`)**: Four parallel instrument banks per project—typically Drums on \`A\`, Bass on \`B\`, Keys/Chords on \`C\`, and Samples on \`D\`.
- **12 Pads (\`.\` \`0\` \`ENTER\` \`1\`–\`9\`)**: Velocity- and pressure-sensitive pads that trigger samples and store pattern automation.

## One-Minute Quick Start

1. Hold \`MAIN\` and press \`6\` to open an empty project slot.
2. Press \`SOUND\` to pick sounds in Group \`A\`, then press \`MAIN\` to return.
3. Hold \`RECORD\` and tap \`PLAY\` for live overdubbing, then tap \`.\` and \`1\` on the beat.
`,

  "builtin/zh/4.md": `# 面板分区、修饰键与手势

EP-133 机身几乎没有隐藏二级菜单，大部分高阶动作都靠左手的分组/功能键配合 \`SHIFT\` 完成。

## 四大组别与 12 个打击垫

- 左侧 \`A\`、\`B\`、\`C\`、\`D\` 切换四个声部分组；右下 12 枚打击垫（\`.\`、\`0\`、\`ENTER\` 及 \`1\`–\`9\`）兼具音色触发、数值输入与参数切换功能。
- 点按 \`−\` 或 \`+\` 可在浏览界面增减数值，在 \`MAIN\` 主界面下则是前后步进翻格。

## SHIFT 修饰键与双字印刷

- 按住 \`SHIFT\` 时，所有按键都会切换为橙色底栏印刷的第二功能（例如 \`SHIFT\` + \`SOUND\` 进入 \`EDIT\`，\`SHIFT\` + \`MAIN\` 执行 \`COMMIT\`）。
- 连续点按 \`SHIFT\` + \`TEMPO\`（\`LOOP\`）可控制段落是否循环。

## FADER 推子与 X / Y 旋钮

- 按住 \`FADER\` 再按某枚功能垫（如滤波、音高或音量），再推拉 \`FADER\` 即可把推子分配到对应参数。
- 转动橙色旋钮 \`X\` 和灰色旋钮 \`Y\` 可分别控制当前模式下的左右两个核心参数（如滤波截止、BPM、Swing 比例或音符切片起止点）。

## TIMING 量化与 SAMPLE 采样

- 按 \`TIMING\` 可进入量化与 Note Repeat（连击滚奏）设置；按住 \`SHIFT\` + \`TIMING\` 可对选中内容做对齐修正（\`CORRECT\`）。
- 按 \`SAMPLE\` 进入现场采样等待状态；\`SHIFT\` + \`SAMPLE\` 进入 \`CHOP\` 切片模式。
`,

  "builtin/en/4.md": `# Panel Zones, Keys & Modifiers

Almost every EP-133 workflow lives right on the faceplate by pairing mode keys with \`SHIFT\`.

## Four Groups & Twelve Pads

- Use \`A\`, \`B\`, \`C\`, and \`D\` to focus any instrument group. The 12 numbered pads (\`.\`, \`0\`, \`ENTER\`, \`1\`–\`9\`) trigger sounds, pick scales, and enter numbers.
- Press \`−\` or \`+\` to adjust parameter values, browse factory sounds, or step forward and back across bars in \`MAIN\`.

## SHIFT & Printed Secondary Labels

- Hold \`SHIFT\` to access every key's orange secondary function: \`SHIFT\` + \`SOUND\` opens \`EDIT\`, \`SHIFT\` + \`MAIN\` runs \`COMMIT\`, and \`SHIFT\` + \`TEMPO\` toggles \`LOOP\`.

## FADER, X, and Y Performance Controls

- Hold \`FADER\` and tap a target parameter or pad, then slide \`FADER\` to write smooth automation or mix levels per group.
- Turn orange knob \`X\` and grey knob \`Y\` to adjust the pair of active screen parameters—BPM/meter in \`TEMPO\`, start/end trim in \`SAMPLE\`, or cutoff/resonance in \`SOUND\`.

## TIMING & SAMPLE Keys

- Tap \`TIMING\` for quantize grids and Note Repeat; hold \`SHIFT\` + \`TIMING\` to run \`CORRECT\` timing alignment.
- Tap \`SAMPLE\` to arm audio capture, or hold \`SHIFT\` + \`SAMPLE\` for \`CHOP\`.
`,

  "builtin/zh/7.md": `# 实战做鼓工作坊

本单元带你从空白工程出发，用两套连续实战把 EP-133 的核心制作工作流走通：先搭好四声部律动，再通过量化、Swing、滚奏与 Scene 提交形成完整段落。

- 第一课推荐新手先完成：[7.1 从零写出第一段四声部节拍](./7.1.md)
- 掌握基础后再进阶演练：[7.2 量化网格、摇摆、滚奏与段落切换](./7.2.md)
`,

  "builtin/en/7.md": `# Beatmaking Workshop

Follow two guided hands-on lessons in order: first assemble a four-part groove from a blank project, then tighten the pocket with quantize, swing, note repeat fills, and Scene commits.

- Start here: [7.1 Your First Four-Part Beat](./7.1.md)
- Level up next: [7.2 Quantize, Swing, Note Repeat & Scenes](./7.2.md)
`,

  "builtin/zh/7.1.md": `# 从零写出第一段四声部节拍

通过下面 16 个连贯动作，从零开始搭建一段包含底鼓、军鼓、踩镲、贝斯与和弦的完整节拍。

## 1. 选一个空白工程（P.06–P.09）

按住 \`MAIN\` 再点按 \`6\`，切到出厂为空的 6 号工程，避开前 5 个出厂演示项目。

## 2. 给底鼓打击垫挑一个机内音色

点按 \`SOUND\` 进入选音色界面，确认在 \`A\` 组下选中 \`.\`（Pad .），用 \`−\` 或 \`+\` 选定一个低频饱满的 Kick 采样。

## 3. 切换声部分组检查分轨习惯

依次点按 \`A\`、\`B\`、\`C\`、\`D\`，确认四组各自保持空白或清晰分工：\`A\` 鼓组、\`B\` 贝斯、\`C\` 旋律和弦、\`D\` 点缀。

## 4. 回到 MAIN 查看节拍定位

点按 \`MAIN\` 返回主界面，屏幕显示 \`BAR.BEAT.STEP\`（例如 \`1.1.1\`）。

## 5. 设定一个顺手的速度（BPM）

点按 \`TEMPO\`，转动 \`X\` 将速度调整到 108–120 BPM 之间，然后点按 \`MAIN\` 确认返回。

## 6. 为军鼓与踩镲准备打击垫

切回 \`SOUND\` 并点按 \`A\` 组，分别选中 \`1\` 与 \`4\`，用 \`−\` / \`+\` 各选定一枚清晰的军鼓（Snare）与闭镲（Hi-Hat）。

## 7. 打开四四拍主干底鼓

点按 \`MAIN\` 回到主界面后先试敲 \`.\`，再按住 \`RECORD\` 并点按 \`PLAY\` 启动实时录音，在每拍正点（1、2、3、4 拍）落下稳定的 Four-on-the-floor 底鼓。

## 8. 叠录第 2 拍与第 4 拍军鼓

保持录音循环继续，在 2 拍和 4 拍反拍敲击 \`1\`，用下方听觉对比试听「纯底鼓」与「底鼓 + 军鼓」的律动变化。

## 9. 调整推子平衡各鼓件响度

按住 \`FADER\` 再上下推拉 \`FADER\`，先把过冲的高频踩镲或主音量推到一个舒适比例，再开始加细分碎拍。

## 10. 用步进方式清理或微调格子

松开录音后点按 \`−\` 与 \`+\` 逐格浏览 16 步位置；遇到想重打的位置可按住 \`ERASE\` 擦除对应垫子。

## 11. 切到 B 组写入低音贝斯

点按 \`B\` 切到贝斯组，用 \`SOUND\` 为低音打击垫选定浑厚的 Synth Bass，再在节拍空隙写入根音低音线。

## 12. 尝试 KEYS 音阶模式弹贝斯

点按 \`KEYS\` 打开音阶键盘，让 12 枚打击垫按同一调式横向铺开，用手指在低音区试探一拍半切分音。

## 13. 切到 C 组叠加上行和弦

点按 \`C\` 切到和弦组，用 \`KEYS\` 配合 \`RECORD\` + \`PLAY\` 在第 2、4 拍空隙点缀短促和弦 stab。

## 14. 在 MAIN 界面按步长延长段落

按住 \`RECORD\` 并点按 \`+\` 把当前 Pattern 扩展成多小节（例如 \`LN.2\`），避免单小节听起来过于单调。

## 15. 用独立组静音/独奏听分轨

播放过程中按住 \`SHIFT\` 并检查各组层次是否互不打架——让 Kick、Bass 和 Snare 各自留在清晰频段里。

## 16. 提交（COMMIT）保存为第一个 Scene

节拍成型后，按住 \`SHIFT\` 再点按 \`MAIN\`（\`COMMIT\`）把四组状态定格成当前 Scene，方便下一章继续做变奏！
`,

  "builtin/en/7.1.md": `# Your First Four-Part Beat

Follow these 16 connected steps to build a full four-group beat from an empty project.

## 1. Select an Empty Project (P.06–P.09)

Hold \`MAIN\` and press \`6\` to load empty project slot 6 so factory demos stay untouched.

## 2. Assign a Kick Sample in Group A

Press \`SOUND\`, select Group \`A\` and pad \`.\`, then step through built-in samples with \`−\` and \`+\` until a punchy kick clicks.

## 3. Check Group Roles A–D

Tap \`A\`, \`B\`, \`C\`, and \`D\` in turn to confirm your layout: Drums on \`A\`, Bass on \`B\`, Keys/Chords on \`C\`, and Extras on \`D\`.

## 4. Return to MAIN View

Press \`MAIN\` to exit browsing and watch the \`BAR.BEAT.STEP\` counter (\`1.1.1\`).

## 5. Dial in a Comfortable Tempo

Press \`TEMPO\`, turn \`X\` to set 108–120 BPM, and press \`MAIN\` to lock it in.

## 6. Pick Snare and Hi-Hat Samples

In \`SOUND\` on Group \`A\`, assign a crisp snare to \`1\` and a tight closed hat to \`4\` using \`−\` / \`+\`.

## 7. Record a Steady Kick Pulse

Back in \`MAIN\`, hold \`RECORD\` and tap \`PLAY\` to start live loop recording, then land \`.\` cleanly on beats 1, 2, 3, and 4.

## 8. Layer Backbeat Snares on 2 and 4

Keep the loop rolling and tap \`1\` on beats 2 and 4. Audition the audio comparisons below to hear the pocket form.

## 9. Balance Levels with the FADER

Hold \`FADER\` and slide \`FADER\` smoothly to tame harsh tops before adding dense subdivisions.

## 10. Step-Inspect or Erase Mistakes

Turn off \`RECORD\` and step through beats with \`−\` and \`+\`; hold \`ERASE\` plus any pad to clear stray hits.

## 11. Switch to Group B for Bass

Press \`B\`, pick a solid bass sound in \`SOUND\`, and place root notes around the kick pattern.

## 12. Play Melodic Bass with KEYS

Press \`KEYS\` so the 12 pads map to a playable musical scale and record a bouncy syncopated bassline.

## 13. Add Chords in Group C

Press \`C\`, enable \`KEYS\` if desired, and capture short rhythmic chord stabs during \`RECORD\` + \`PLAY\`.

## 14. Extend Pattern Length for Variation

Hold \`RECORD\` and press \`+\` to double pattern length (e.g., \`LN.2\`) so fills have room to breathe.

## 15. Balance Mix Separation

Verify kick, bass, and chords stay distinct across Groups \`A\`–\`C\` without masking each other.

## 16. Commit Your Scene Snapshot

Hold \`SHIFT\` and press \`MAIN\` (\`COMMIT\`) to lock this groove into a Scene before expanding into fills and FX!
`,

  "builtin/zh/7.2.md": `# 量化网格、摇摆、滚奏与段落切换

在 7.1 写好鼓点的基础上，用 19 步实战精细打磨律动：掌握量化细分、Swing 摇摆、Note Repeat 滚奏与 Punch-In 现场效果。

## 1. 打开目标工程确认基线律动

按住 \`MAIN\` 选定你在 7.1 练手的工程（如 \`6\`），按 \`PLAY\` 确认四组鼓与贝斯能正常回放。

## 2. 按 TIMING 检查当前量化细分

点按 \`TIMING\` 打开量化窗口，观察屏幕提示的网格精度（如 16 分音符 \`16\`）。

## 3. 用 X 旋钮切换量化网格大小

在 \`TIMING\` 界面转动 \`X\` 感受 8 分音符与 16 分音符格子的密度差异，并听下方对比示范。

## 4. 用 Y 旋钮调节 Swing 摇摆百分比

保持在 \`TIMING\`，转动 \`Y\` 把 Swing 从直线 \`50%\` 调到带弹性后移的 \`60%\`–\`65%\`，对比律动紧致感变化。

## 5. 开启硬量化（Q.ON / CORRECT）试录

对准节奏不够稳的手指敲击，可在 \`TIMING\` 下开启量化，或事后按住 \`SHIFT\` + \`TIMING\` 对齐。

## 6. 关掉多余声部先专注踩镲律动

按 \`MAIN\` 返回主界面，专注 \`A\` 组踩镲（\`4\`）在摇摆开启后的听感弹性。

## 7. 用 Note Repeat 做 16 分碎踩镲

按住 \`TIMING\` 不放的同时按住 \`4\`，让踩镲随当前网格连续均匀连发（Note Repeat）。

## 8. 一边按住 TIMING 一边转 X 实时变速滚奏

继续按住 \`TIMING\` + \`4\`，另一只手转动 \`X\` 实时把滚奏从 8 分切换到 16 分与三连音，做出Trap/现代电子经典的 hi-hat roll！

## 9. 把滚奏动作直接录进当前 Pattern

按下 \`RECORD\` + \`PLAY\`，在最后一个小节尾端按住 \`TIMING\` + \`4\` 把花样滚奏录制进轨道。

## 10. 用 SHIFT + TIMING 修正偏移点

如果录完觉得个别鼓点稍微抢拍，按住 \`SHIFT\` 再点按 \`TIMING\`（\`CORRECT\`）把音符拉回最近网格。

## 11. 打开 SOUND EDIT 裁剪踩镲尾音

切回 \`SOUND\` 后按住 \`SHIFT\` + \`SOUND\`（\`EDIT\`），微调高频包络 Release 让连奏踩镲更干脆。

## 12. 微调单颗打击垫的左右声像

在 \`SOUND\` 编辑页找到声像参数，让开放帽镲和打击小件适当偏左偏右，给中央底鼓与军鼓腾出空间。

## 13. 先 Commit 保存干净的第 1 段落

返回 \`MAIN\` 后按住 \`SHIFT\` + \`MAIN\` 保存干净的 Scene 01，作为演出安全锚点。

## 14. 用 FADER 尝试滤波器扫频过渡

按住 \`FADER\` 选中滤波参数并轻推推子，预听在最后半小节收窄高频、再推回满血进入下一段的张力。

## 15. 切到 GROUP C 检查高音旋律动态

点按 \`C\` 观察和弦与主音在高密度踩镲下的音量平衡。

## 16. 叠录第 2 段稀疏副歌旋律

在 Scene 02 中只保留部分底鼓与稀疏主音，营造主副歌交替呼吸感。

## 17. 切到 GROUP D 录一段现场人声或环境采样

点按 \`D\` 后按 \`SAMPLE\`，选一个空白打击垫录一句口哨、拍手或环境底噪，赋予作品独特质感。

## 18. 返回 MAIN 把自录采样编进留白处

点按 \`MAIN\` 在第 4 小节尾部空拍补上一记 D 组采样点缀。

## 19. 结合 FX 与 SHIFT + MAIN 完成最终 Scene

打开 \`FX\` 分配适度混响或延迟发送到合适分组，最后按住 \`SHIFT\` + \`MAIN\` 定格整段演出工程！
`,

  "builtin/en/7.2.md": `# Quantize, Swing, Note Repeat & Scenes

Now that your four-part groove exists, refine the pocket across 19 practical steps covering quantize grids, swing, live note repeat rolls, and Scene commits.

## 1. Confirm Your Baseline Project

Hold \`MAIN\` and check that your practice project (e.g., \`6\`) plays cleanly when you press \`PLAY\`.

## 2. Inspect Active TIMING Settings

Tap \`TIMING\` to view the current step resolution on the LCD (such as \`16\` for 1/16th grid).

## 3. Switch Grid Subdivisions with Knob X

Inside \`TIMING\`, turn \`X\` to feel the difference between 1/8th and 1/16th subdivisions and test both audio demos below.

## 4. Shape Pocket Elasticity with Swing (Knob Y)

Turn \`Y\` in \`TIMING\` from straight \`50%\` up toward \`60%\`–\`65%\` to hear delayed off-beats glue the groove together.

## 5. Practice Quantized Capture

Enable quantize in \`TIMING\` when tracking tight drum parts, or keep it off when chasing loose human micro-timing.

## 6. Focus on Hi-Hat Feel in MAIN

Press \`MAIN\` and solo your mental focus on Pad \`4\` in Group \`A\` against the kick and snare.

## 7. Trigger Rhythmic Note Repeat Rolls

Hold \`TIMING\` and hold Pad \`4\` together so the hi-hat fires automatically in lockstep with the active grid.

## 8. Ratchet Roll Speed Live with X

While holding \`TIMING\` + \`4\`, turn \`X\` mid-roll to ratchet cleanly between 1/8, 1/16, and triplet speeds.

## 9. Record Note Repeat Rolls into the Loop

Hold \`RECORD\` and tap \`PLAY\`, then hold \`TIMING\` + \`4\` during bar 4 turnaround to imprint the roll into the pattern.

## 10. Tidy Drift with SHIFT + TIMING (CORRECT)

If any live take feels loose, hold \`SHIFT\` and tap \`TIMING\` to pull recorded hits toward the nearest grid slot.

## 11. Tighten Envelope Decay in SOUND EDIT

Hold \`SHIFT\` + \`SOUND\` (\`EDIT\`) on your hi-hat pad to shorten release so rapid rolls never smear together.

## 12. Carve Stereo Width with Pan

Nudge auxiliary percussion slightly left or right inside \`SOUND\` edit so kick, snare, and bass hold the center lane.

## 13. Commit a Clean Anchor Scene

Return to \`MAIN\` and hold \`SHIFT\` + \`MAIN\` (\`COMMIT\`) to freeze your clean groove before experimenting.

## 14. Sweep Filter Builds with FADER

Hold \`FADER\` + select filter cutoff, then glide \`FADER\` down before the bar-4 drop and push back up on beat 1.

## 15. Balance Melodic Headroom in Group C

Tap \`C\` and confirm lead/chord stabs sit smoothly beneath the hi-hat transients.

## 16. Build a Contrast Variation Scene

Strip back layers or thin out busy chords so Scene switches create real arrangement lift.

## 17. Sample Texture into Group D

Select \`D\` and press \`SAMPLE\` to capture claps, room percussion, or vocal chops directly onto an open pad.

## 18. Place Your Custom Sample in Space

Press \`MAIN\` and trigger your Group \`D\` sample selectively inside rhythmic gaps rather than every bar.

## 19. Add FX & Commit the Finished Scene

Dial in send \`FX\`, then hold \`SHIFT\` + \`MAIN\` (\`COMMIT\`) so your performance has a dependable home base.
`,

  "builtin/zh/8.md": `# 选音色、工程切换与速度控制

这一课集中掌握顶栏核心模式键：\`SOUND\` 挑音色、\`SHIFT\` + \`SOUND\` 精修包络与裁剪、\`MAIN\` 切工程、\`TEMPO\` 管速度与循环。

## 1. 用 SOUND 浏览并给打击垫装入采样

先在左侧选择目标组（例如 \`A\`），点按 \`SOUND\`，再按下任意打击垫（例如 \`.\`）并用 \`−\` / \`+\` 更换机内采样编号。

## 2. 按住 SHIFT + SOUND 进入音色精修（EDIT）

按住 \`SHIFT\` 再点按 \`SOUND\` 进入编辑子页，分别用 \`X\` / \`Y\` 调滤波、起音 Attack、释放 Release 与裁剪点。

## 3. 用 MAIN 组合切换 1–9 独立工程

点按 \`MAIN\` 回到主界面；若要换整首歌的工程槽位，按住 \`MAIN\` 再点按数字 \`1\`–\`9\`（练习优先选 \`6\`–\`9\`）。

## 4. 用 TEMPO 改拍速并开关循环（LOOP）

点按 \`TEMPO\` 后转动 \`X\` 调整 BPM；若需在单段或非循环播放间切换，按住 \`SHIFT\` 再点按 \`TEMPO\`（\`LOOP\`）。
`,

  "builtin/en/8.md": `# Sound, Main & Tempo

Master the core top-row navigation keys: picking samples with \`SOUND\`, refining patches in \`EDIT\`, switching projects with \`MAIN\`, and controlling playback timing in \`TEMPO\`.

## 1. Browse & Load Samples with SOUND

Select Group \`A\`, tap \`SOUND\`, tap target pad \`.\`, and step through onboard samples with \`−\` and \`+\`.

## 2. Hold SHIFT + SOUND for Deep EDIT

Hold \`SHIFT\` and press \`SOUND\` to tweak pitch, amp Attack/Release, sample trim points, and filters via \`X\` and \`Y\`.

## 3. Switch Projects 1–9 with MAIN

Press \`MAIN\` to return to performance view; hold \`MAIN\` and tap any number \`1\`–\`9\` to load another project.

## 4. Set BPM & Toggle Loop with TEMPO

Press \`TEMPO\` and turn \`X\` to dial BPM. Hold \`SHIFT\` and press \`TEMPO\` (\`LOOP\`) to toggle loop behavior.
`,

  "builtin/zh/9.md": `# 录音、步进编程、音阶键与擦除

除了直接手敲录音，EP-133 还允许用 \`−\` / \`+\` 像鼓机步进器一样一格格写入，并在 \`KEYS\` 音阶模式下流畅弹旋律。

## 1. 实时叠录：先按住 RECORD 再点按 PLAY

同时按下 \`RECORD\` 与 \`PLAY\` 会进入即时循环叠录；不想覆盖重来时，可随时再按一次 \`RECORD\` 退出录音待命，保持播放。

## 2. 步进写鼓：停止状态用 − / + 走格写点

停止播放并切到 \`MAIN\` 时，点按 \`−\` / \`+\` 可把光标停到精确某一步（\`1.2.1\` 等），直接点按目标打击垫即可写进这一格。

## 3. 打开 KEYS 模式用 12 个垫子按音阶演奏

点按 \`KEYS\` 让底部 12 枚打击垫自动按所选根音与音阶排列；在 \`B\` 贝斯组或 \`C\` 旋律组最实用。

## 4. 按住 ERASE 擦除单音、单垫或单组轨道

边播边按住 \`ERASE\` 再按某枚打击垫，会实时擦去该垫落在光标下的音符；静止时按住 \`ERASE\` 组合对应垫或组键可整段清空。
`,

  "builtin/en/9.md": `# Record, Step Mode, Keys & Erase

Combine real-time finger drumming with surgical step placement, playable \`KEYS\` scales, and instant \`ERASE\` cleanup.

## 1. Live Overdub: Hold RECORD + Tap PLAY

Hold \`RECORD\` and press \`PLAY\` to overdub live hits while the loop rolls; press \`RECORD\` again anytime to stay playing safely without recording.

## 2. Step Sequencing with − and +

When stopped in \`MAIN\`, tap \`−\` and \`+\` to step directly to any beat subdivision (such as \`1.2.1\`), then tap a pad to place a hit cleanly on that step.

## 3. Play Melodies & Chords with KEYS

Tap \`KEYS\` so all 12 pads map to a musical scale across your current group—ideal for Group \`B\` bass and Group \`C\` chords.

## 4. Targeted Cleanup with ERASE

While playing, hold \`ERASE\` and hold a pad to wipe mistakes as the playhead passes; when stopped, clear specific pads cleanly.
`,

  "builtin/zh/10.md": `# 采样录制与切片重组

EP-133 是一台真正随身的采样鼓机：既能从 \`INPUT\` 外接音源现场抓采样，也能瞬间把一段老鼓 loop 切碎重新编排。

## 1. 选定目标组并按 SAMPLE 准备采样

先切换到一个合适声部（例如 \`D\`），再点按 \`SAMPLE\` 进入监听待命画面，观察输入电平表确保不过载。

## 2. 按住任意空白打击垫开始并松手结束录制

挑一枚空垫子按下不放即开始录 \`INPUT\` 或内置麦，录制结束松手即自动命名并分配到该打击垫。

## 3. 按住 SHIFT + SAMPLE 激活 CHOP 切片

对录好的整段 Loop，按住 \`SHIFT\` 再点按 \`SAMPLE\`（\`CHOP\`），系统会按瞬态或均分把一段采样摊到同一组多个打击垫上。

## 4. 用 X 与 Y 旋钮修剪起止点（Trim）

选中任意切片垫子后，转动 \`X\` 调整起点（Start），转动 \`Y\` 调整终点（End），消掉首尾多余静音或杂音。
`,

  "builtin/en/10.md": `# Sampling & Chopping

Capture external audio or internal textures on the fly, slice longer loops across pads, and trim transients tight.

## 1. Pick a Target Group & Arm SAMPLE

Select an available group (such as \`D\`) and press \`SAMPLE\` to preview input headroom on the meter before capturing.

## 2. Hold Any Open Pad to Record Audio

Hold down the destination pad for the duration of your take and release to finish—your new sample immediately maps to that pad.

## 3. Slice Loops Across Pads with SHIFT + SAMPLE

Hold \`SHIFT\` and press \`SAMPLE\` (\`CHOP\`) to split a full drum break or vocal phrase across neighboring pads cleanly.

## 4. Fine-Tune Start & End Points with X / Y

Turn knob \`X\` for sample Start and knob \`Y\` for End to remove dead air and lock in tight attack transients.
`,

  "builtin/zh/11.md": `# 总线效果、Punch-In 与推子自动化

学会用好 \`FX\` 与 \`FADER\`，就能把静态 Loop 变成真正有现场起伏的电子表演。

## 1. 按 FX 挑选主机效果器与发送量

点按 \`FX\`，用 \`−\` / \`+\` 选择延迟（Delay）、混响（Reverb）、失真或压缩等全局效果，并用 \`X\` / \`Y\` 调整核心效果参数。

## 2. 在 MAIN 按住 FX + 打击垫触发 Punch-In 演出效果

播放中切回 \`MAIN\`，按住 \`FX\` 再点按下方数字垫，可触发瞬时 stutter 断奏、高通扫频、倒放等破坏性表演效果，松手即恢复原样。

## 3. 按住 FADER 给推子绑定目标组或参数

按住 \`FADER\` 后点按你希望推子接管的目标参数（例如当前组滤波或发送电平），让长推子变成这组的专职表演控制器。

## 4. 边录音边推拉 FADER 录下自动化曲线

打开 \`RECORD\` + \`PLAY\`，上下平滑推拉 \`FADER\`，EP-133 会把连续推子轨迹真实写入当前 Pattern 循环回放。
`,

  "builtin/en/11.md": `# Master FX, Punch-In & Fader Motion

Turn static patterns into expressive live performances using master \`FX\` sends, temporary Punch-In tricks, and recorded \`FADER\` automation.

## 1. Choose an Effect Type with FX

Tap \`FX\`, step effect engines with \`−\` / \`+\` (Delay, Reverb, Distortion, Filter, Chorus), and shape flavor with \`X\` / \`Y\`.

## 2. Perform Live Punch-In FX

During playback in \`MAIN\`, hold \`FX\` and hold numbered pads to apply momentary stutters, tape stops, and sweeps—release to snap right back.

## 3. Assign FADER Targets per Group

Hold \`FADER\` and tap the parameter you want the fader to drive so one gesture rides volume, cutoff, pitch, or FX send for that group.

## 4. Capture Smooth Fader Motion

With \`RECORD\` + \`PLAY\` active, glide \`FADER\` up and down to record parameter sweeps straight into your loop.
`,

  "builtin/zh/12.md": `# 力度动态、律动与 Scene 编排

写出好听律动的最后一公里在于动态对比与段落过渡：轻重区分拍打、摇摆微调与适时提交 Scene。

## 1. 用轻重不同力度敲击打击垫，拉开鼓点呼吸感

连敲同一枚打击垫 \`3\` 次以上，故意做出明显「重拍 + 轻拍幽灵音（Ghost Note）」差异——下方听觉对比试听就能立刻听出死板与生动的区别！

## 2. 用 TIMING + Y 把微摇摆融入节拍

点按 \`TIMING\` 并转动 \`Y\`，把轻微 Swing 铺在军鼓幽灵音与踩镲里，让十六分格子带出自然律动牵引。

## 3. 在四小节结尾加入滚奏过门

用 \`TIMING\` 配合打击垫在第 4 小节最后一拍加入短促过门，提示听众段落即将切换。

## 4. 按住 SHIFT + MAIN 提交（COMMIT）整组 Scene

满意当前变奏后，按住 \`SHIFT\` 再点按 \`MAIN\`（\`COMMIT\`），将其保存成全新 Scene，演出现场即可在不同段落间自由切换。
`,

  "builtin/en/12.md": `# Velocity, Groove & Scene Arrangement

Musical beats breathe through velocity contrast, pocket swing, turnaround fills, and deliberate Scene commits.

## 1. Play Distinct Soft & Hard Velocities

Strike a pad at least \`3\` times with noticeably light ghost notes and heavy accents; compare flat vs. dynamic hats in the audio demo below.

## 2. Add Subtle Swing with TIMING + Y

Tap \`TIMING\` and dial \`Y\` slightly past 50% so off-beat subdivisions sit back in the pocket without dragging.

## 3. Build Bar-End Turnaround Fills

Drop short rolls with \`TIMING\` + pad before bar 1 returns so listeners feel the loop turn cleanly.

## 4. Commit Completed Sections with SHIFT + MAIN

Hold \`SHIFT\` and tap \`MAIN\` (\`COMMIT\`) to lock each contrast variation as a ready-to-trigger Scene.
`,

  "builtin/zh/14.md": `# 常用速查表

汇总 EP-133 日常制作最常用的双键组合与四组 48 键 MIDI 音符映射；进入下方表格页可按关键词即时检索，点击任意行直接在左侧面板联动高亮或试听。

- [14.1 高频组合键速查](./14.1.md)
- [14.2 MIDI 音符与打击垫对照表](./14.2.md)
`,

  "builtin/en/14.md": `# Quick Reference Tables

Keep key combinations and full 48-pad MIDI note mappings one click away. Search any row and click to highlight keys or audition pads on the left unit.

- [14.1 Essential Key Combos](./14.1.md)
- [14.2 MIDI Note & Pad Map](./14.2.md)
`,

  "builtin/zh/14.1.md": `# 高频组合键速查

| 组合键 | 功能名称 | 实际用途 |
| :--- | :--- | :--- |
| \`MAIN\` + \`6\` | 切换空工程 | 从空白槽位 \`P.06\` 开始新创作 |
| \`SHIFT\` + \`MAIN\` | COMMIT 提交 | 把当前四组形态存为新 Scene 段落 |
| \`SHIFT\` + \`SOUND\` | EDIT 深度编辑 | 进入滤波、ADSR 包络与裁剪微调 |
| \`SHIFT\` + \`SAMPLE\` | CHOP 采样切片 | 把整段 Loop 切分摊平到多个打击垫 |
| \`SHIFT\` + \`TIMING\` | CORRECT 对齐 | 将已录音符修正到当前量化网格 |
| \`SHIFT\` + \`ERASE\` | SYSTEM 系统项 | 进入系统设置或批量清理操作 |
| \`SHIFT\` + \`TEMPO\` | LOOP 循环开关 | 开关当前节拍循环模式 |
| \`RECORD\` + \`PLAY\` | 实时叠录 | 开始或继续按循环录下手指演奏 |
| \`TIMING\` + \`4\` | Note Repeat | 按当前量化网格连击滚奏踩镲 |
| \`FADER\` + \`FX\` | 推子绑定效果 | 用长推子实时控制总线 FX 发送深度 |
`,

  "builtin/en/14.1.md": `# Essential Key Combos

| Combo | Function | Purpose |
| :--- | :--- | :--- |
| \`MAIN\` + \`6\` | Load Project 6 | Open an empty project slot (\`P.06\`) |
| \`SHIFT\` + \`MAIN\` | COMMIT Scene | Snapshot current groups into a new Scene |
| \`SHIFT\` + \`SOUND\` | SOUND EDIT | Tweak filter, ADSR envelope, and sample trim |
| \`SHIFT\` + \`SAMPLE\` | CHOP Slices | Slice a loop automatically across pads |
| \`SHIFT\` + \`TIMING\` | CORRECT Timing | Pull recorded hits onto the quantize grid |
| \`SHIFT\` + \`ERASE\` | SYSTEM Tools | Open system actions and deeper clear tasks |
| \`SHIFT\` + \`TEMPO\` | LOOP Toggle | Toggle pattern loop playback mode |
| \`RECORD\` + \`PLAY\` | Live Overdub | Start live loop capture while rolling |
| \`TIMING\` + \`4\` | Note Repeat | Roll hi-hats locked to active grid speed |
| \`FADER\` + \`FX\` | Assign Fader FX | Map the fader to live master FX depth |
`,

  "builtin/zh/14.2.md": `# MIDI 音符与打击垫对照表

下表列出 EP-133 默认四组 \`A\`–\`D\` 共 48 个打击垫对应的标准 MIDI 音符编号（可按音名、组别或垫号筛选）。

| MIDI | 音符 | 组别 | 打击垫 |
| :--- | :--- | :--- | :--- |
| 36 | c2 | A | . |
| 37 | c#2 | A | 0 |
| 38 | d2 | A | ENTER |
| 39 | d#2 | A | 1 |
| 40 | e2 | A | 2 |
| 41 | f2 | A | 3 |
| 42 | f#2 | A | 4 |
| 43 | g2 | A | 5 |
| 44 | g#2 | A | 6 |
| 45 | a2 | A | 7 |
| 46 | a#2 | A | 8 |
| 47 | b2 | A | 9 |
| 48 | c3 | B | . |
| 49 | c#3 | B | 0 |
| 50 | d3 | B | ENTER |
| 51 | d#3 | B | 1 |
| 52 | e3 | B | 2 |
| 53 | f3 | B | 3 |
| 54 | f#3 | B | 4 |
| 55 | g3 | B | 5 |
| 56 | g#3 | B | 6 |
| 57 | a3 | B | 7 |
| 58 | a#3 | B | 8 |
| 59 | b3 | B | 9 |
| 60 | c4 | C | . |
| 61 | c#4 | C | 0 |
| 62 | d4 | C | ENTER |
| 63 | d#4 | C | 1 |
| 64 | e4 | C | 2 |
| 65 | f4 | C | 3 |
| 66 | f#4 | C | 4 |
| 67 | g4 | C | 5 |
| 68 | g#4 | C | 6 |
| 69 | a4 | C | 7 |
| 70 | a#4 | C | 8 |
| 71 | b4 | C | 9 |
| 72 | c5 | D | . |
| 73 | c#5 | D | 0 |
| 74 | d5 | D | ENTER |
| 75 | d#5 | D | 1 |
| 76 | e5 | D | 2 |
| 77 | f5 | D | 3 |
| 78 | f#5 | D | 4 |
| 79 | g5 | D | 5 |
| 80 | g#5 | D | 6 |
| 81 | a5 | D | 7 |
| 82 | a#5 | D | 8 |
| 83 | b5 | D | 9 |
`,

  "builtin/en/14.2.md": `# MIDI Note & Pad Map

Full 48-pad default MIDI note mapping across Groups \`A\`–\`D\`. Filter by note name, group letter, or pad label.

| MIDI | Note | Group | Pad |
| :--- | :--- | :--- | :--- |
| 36 | c2 | A | . |
| 37 | c#2 | A | 0 |
| 38 | d2 | A | ENTER |
| 39 | d#2 | A | 1 |
| 40 | e2 | A | 2 |
| 41 | f2 | A | 3 |
| 42 | f#2 | A | 4 |
| 43 | g2 | A | 5 |
| 44 | g#2 | A | 6 |
| 45 | a2 | A | 7 |
| 46 | a#2 | A | 8 |
| 47 | b2 | A | 9 |
| 48 | c3 | B | . |
| 49 | c#3 | B | 0 |
| 50 | d3 | B | ENTER |
| 51 | d#3 | B | 1 |
| 52 | e3 | B | 2 |
| 53 | f3 | B | 3 |
| 54 | f#3 | B | 4 |
| 55 | g3 | B | 5 |
| 56 | g#3 | B | 6 |
| 57 | a3 | B | 7 |
| 58 | a#3 | B | 8 |
| 59 | b3 | B | 9 |
| 60 | c4 | C | . |
| 61 | c#4 | C | 0 |
| 62 | d4 | C | ENTER |
| 63 | d#4 | C | 1 |
| 64 | e4 | C | 2 |
| 65 | f4 | C | 3 |
| 66 | f#4 | C | 4 |
| 67 | g4 | C | 5 |
| 68 | g#4 | C | 6 |
| 69 | a4 | C | 7 |
| 70 | a#4 | C | 8 |
| 71 | b4 | C | 9 |
| 72 | c5 | D | . |
| 73 | c#5 | D | 0 |
| 74 | d5 | D | ENTER |
| 75 | d#5 | D | 1 |
| 76 | e5 | D | 2 |
| 77 | f5 | D | 3 |
| 78 | f#5 | D | 4 |
| 79 | g5 | D | 5 |
| 80 | g#5 | D | 6 |
| 81 | a5 | D | 7 |
| 82 | a#5 | D | 8 |
| 83 | b5 | D | 9 |
`,
};

export function getBuiltInTutorialMarkdown(docPath: string): string | null {
  return BUILTIN_MARKDOWN_BY_PATH[docPath] ?? null;
}
