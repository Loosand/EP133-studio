import type { ChapterOverlay } from "@/domain/learn/types";

const DEMO_FOUR_ON_FLOOR = `@bpm 116
@swing 50
@grid 1/16

kick:  X...|X...|X...|X...`;

const DEMO_FOUR_ON_FLOOR_WITH_BACKBEAT = `@bpm 116
@swing 50
@grid 1/16

kick:  X...|X...|X...|X...
snare: ....|X...|....|X...`;

const DEMO_DRUM_PLUS_BASS = `@bpm 112
@swing 52
@grid 1/16

kick:  X...|..x.|X...|....
snare: ....|X...|....|X...
hat:   x.x.|x.x.|x.x.|x.x.
bass:  x...|..x.|....|x..o`;

const DEMO_FULL_BEAT = `@bpm 112
@swing 54
@grid 1/16

kick:  X...|..x.|X...|....
snare: ....|X...|....|X...
hat:   x.x.|x.x.|x.x.|x.x.
bass:  x...|..x.|....|x..o
keys:  ..x.|....|.x..|..x.`;

const DEMO_TIMING_EIGHTH = `@bpm 108
@swing 50
@grid 1/8

kick:  X...|X...|X...|X...
snare: ....|X...|....|X...
hat:   x.o.|x.o.|x.o.|x.o.`;

const DEMO_TIMING_SIXTEENTH = `@bpm 108
@swing 50
@grid 1/16

kick:  X...|X...|X...|X...
snare: ....|X...|....|X...
hat:   xxxx|xxxx|xxxx|xxxx`;

const DEMO_SWING_50 = `@bpm 96
@swing 50
@grid 1/16

kick:  X..o|..x.|X...|..o.
snare: ....|X...|....|X...
hat:   x.x.|x.x.|x.x.|x.x.`;

const DEMO_SWING_62 = `@bpm 96
@swing 62
@grid 1/16

kick:  X..o|..x.|X...|..o.
snare: ....|X...|....|X...
hat:   x.x.|x.x.|x.x.|x.x.`;

const DEMO_NOTE_REPEAT_HAT = `@bpm 114
@swing 52
@grid 1/16

kick:  X...|..x.|X...|....
snare: ....|X...|....|X...
hat:   xxxx|xxox|xxxx|xXxx`;

const DEMO_KEYS_CHORD_STAB = `@bpm 110
@swing 54
@grid 1/16

kick:  X...|..x.|X...|....
snare: ....|X...|....|X...
bass:  X...|..x.|....|x..o
keys:  ..x.|..o.|..x.|.x..`;

const DEMO_FLAT_DYNAMICS = `@bpm 104
@swing 50
@grid 1/16

kick:  X...|X...|X...|X...
snare: ....|X...|....|X...
hat:   XXXX|XXXX|XXXX|XXXX`;

const DEMO_HUMAN_GROOVE = `@bpm 104
@swing 58
@grid 1/16

kick:  X...|..o.|X...|....
snare: ....|X..o|....|X.o.
hat:   Xoxx|Xoxx|Xoxx|XoXx`;

const DEMO_FX_SWEEP_TURNAROUND = `@bpm 118
@swing 53
@grid 1/16

kick:  X...|..x.|X...|....
snare: ....|X...|....|X.xx
hat:   x.x.|x.x.|x.xx|xXxx
perc:  ..o.|....|..o.|xxoX`;

export const CHAPTER_7_1_OVERLAY: ChapterOverlay = {
  chapterId: "7.1",
  steps: [
    {
      stepAnchor: "step-1",
      controlsOverride: [
        { id: "MAIN", intent: "hold" },
        { id: "PAD_6", intent: "press" },
      ],
      screenPreview: {
        digits: "P.06",
        activeMode: "main",
        caption: "选中 6 号空项目（P.01–P.05 为出厂工程，P.06–P.09 为空白）",
      },
      theoryNote: {
        title: "为什么要从空项目（6–9）开始？",
        body: "EP-133 出厂把前 5 个项目占满了演示曲目。选一个空项目可以避免误改出厂预设，也让你清楚每一组打击垫到底装进了什么音色。",
      },
      verify: { kind: "device_project", min: 6, max: 9 },
    },
    {
      stepAnchor: "step-2",
      controlsOverride: [
        { id: "SOUND", intent: "press" },
        { id: "GROUP_A", intent: "press" },
        { id: "PAD_DOT", intent: "press" },
        { id: "MINUS", intent: "press" },
        { id: "PLUS", intent: "press" },
      ],
      screenPreview: {
        digits: "014",
        activeMode: "sound",
        caption: "SOUND 浏览模式：数字代表当前打击垫选中的机内采样编号",
      },
      theoryNote: {
        title: "先选底鼓、军鼓与踩镲三件核心",
        body: "新手不需要一下子填满 12 个垫子：通常在 A 组 . 放底鼓（Kick）、1 放军鼓（Snare）、4 放踩镲（Hi-Hat），就足够搭出大多数现代流行或嘻哈鼓点。",
      },
      verify: { kind: "device_pad_sound_changed", pad: "A." },
    },
    {
      stepAnchor: "step-3",
      controlsOverride: [
        { id: "GROUP_A", intent: "press" },
        { id: "GROUP_B", intent: "press" },
        { id: "GROUP_C", intent: "press" },
        { id: "GROUP_D", intent: "press" },
      ],
      screenPreview: {
        digits: "042",
        activeMode: "sound",
        caption: "A=鼓组 / B=贝斯 / C=旋律 / D=循环与自录采样",
      },
      theoryNote: {
        title: "按音高与职责分清四个 Group",
        body: "同一时刻每组内部是 12 个独立通道，但分开 A/B/C/D 四组后，后续可以用左侧推子分别控制整组音量，也可以在 Scene 里单独静音某一组来做段落变化。",
      },
      verify: { kind: "device_group", group: "B" },
    },
    {
      stepAnchor: "step-4",
      screenPreview: {
        digits: "1.1.1",
        activeMode: "main",
        caption: "主界面显示当前「小节 . 拍 . 步」位置，默认从 1.1.1 起步",
      },
      theoryNote: {
        title: "怎么读懂 1.1.1 坐标",
        body: "第一位是第几小节（Bar），第二位是该小节的第几拍（Beat，常见 4/4 拍共 4 拍），第三位是拍内的细分步进位置（Step）。",
      },
      verify: { kind: "virtual_control_action", controls: ["MAIN"] },
    },
    {
      stepAnchor: "step-5",
      screenPreview: {
        digits: "rEc",
        activeMode: "main",
        caption: "先点 RECORD 再点 PLAY：听到 4 拍预备拍后开始实时录音",
      },
      theoryNote: {
        title: "为什么会有四拍预备拍（Count-in）？",
        body: "那四下滴答声帮你提前对准速度心里默数「1-2-3-4」，保证你第一下敲底鼓时正好落在大拍第 1 拍上，不会总慢半拍。",
      },
      demos: [
        {
          id: "7.1-live-drums",
          label: "示范：经典四踩 + 反拍军鼓",
          bpm: 116,
          swing: 50,
          notationText: DEMO_FOUR_ON_FLOOR_WITH_BACKBEAT,
        },
      ],
      verify: { kind: "device_pad_hit", count: 4 },
    },
    {
      stepAnchor: "step-6",
      controlsOverride: [
        { id: "RECORD", intent: "hold" },
        { id: "PLUS", intent: "press" },
      ],
      screenPreview: {
        digits: "LN.1",
        activeMode: "main",
        caption: "按住 RECORD + 点按 + 可把片段从 1 小节加长到 2 或 4 小节",
      },
      verify: { kind: "virtual_control_action", controls: ["RECORD", "PLUS"] },
    },
    {
      stepAnchor: "step-7",
      controlsOverride: [
        { id: "GROUP_B", intent: "press" },
        { id: "KEYS", intent: "press" },
      ],
      screenPreview: {
        digits: "C-b",
        activeMode: "keys",
        caption: "KEYS 模式：把选中的贝斯音色按音阶铺到 12 枚打击垫上",
      },
      theoryNote: {
        title: "KEYS 模式是怎么弹贝斯和旋律的？",
        body: "平时每枚打击垫放不同音色；开启 KEYS 后，12 枚打击垫变成一套小型钢琴键，对应当前选中那一个音色的不同音高。",
      },
      verify: { kind: "device_group", group: "B" },
    },
    {
      stepAnchor: "step-8",
      screenPreview: {
        digits: "rEc",
        activeMode: "main",
        caption: "先 PLAY 跟着鼓点练习贝斯走向，找准后再 RECORD + PLAY 写入",
      },
      demos: [
        {
          id: "7.1-drum-bass",
          label: "示范：鼓组配合简单贝斯线",
          bpm: 112,
          swing: 52,
          notationText: DEMO_DRUM_PLUS_BASS,
        },
      ],
      verify: { kind: "manual" },
    },
    {
      stepAnchor: "step-9",
      controlsOverride: [
        { id: "GROUP_C", intent: "press" },
        { id: "KEYS", intent: "press" },
      ],
      screenPreview: {
        digits: "C-b",
        activeMode: "keys",
        caption: "切换到 C 组旋律音色并开启 KEYS 键盘模式",
      },
      verify: { kind: "device_group", group: "C" },
    },
    {
      stepAnchor: "step-10",
      screenPreview: {
        digits: "rEc",
        activeMode: "main",
        caption: "在鼓组与贝斯的底子上叠加 1–2 个短乐句即可，留出呼吸空间",
      },
      demos: [
        {
          id: "7.1-full-loop",
          label: "示范：鼓 + 贝斯 + 旋律三声部",
          bpm: 112,
          swing: 54,
          notationText: DEMO_FULL_BEAT,
        },
      ],
      verify: { kind: "manual" },
    },
    {
      stepAnchor: "step-11",
      controlsOverride: [
        { id: "GROUP_D", intent: "press" },
        { id: "SAMPLE", intent: "press" },
      ],
      screenPreview: {
        digits: "SMP",
        activeMode: null,
        caption: "D 组进入 SAMPLE 准备录音：可录麦克风或 LINE IN 外部音源",
      },
      verify: { kind: "device_group", group: "D" },
    },
    {
      stepAnchor: "step-12",
      controlsOverride: [{ id: "PAD_DOT", intent: "hold" }],
      screenPreview: {
        digits: "rEc",
        activeMode: null,
        caption: "按住闪烁的空打击垫即开始采样，松手立即结束录制",
      },
      verify: { kind: "manual" },
    },
    {
      stepAnchor: "step-13",
      controlsOverride: [{ id: "MAIN", intent: "press" }],
      screenPreview: {
        digits: "1.1.1",
        activeMode: "main",
        caption: "回到 MAIN 主界面，把刚录好的采样录入当前节拍",
      },
      verify: { kind: "virtual_control_action", controls: ["MAIN"] },
    },
    {
      stepAnchor: "step-14",
      controlsOverride: [
        { id: "FX", intent: "press" },
        { id: "FADER_SLIDER", intent: "slide" },
        { id: "MINUS", intent: "press" },
        { id: "PLUS", intent: "press" },
      ],
      screenPreview: {
        digits: "F-1",
        activeMode: "fx",
        caption: "按 FX 后推高推子调整当前组发送量，− / + 切换主效果类型",
      },
      verify: { kind: "virtual_control_action", controls: ["FX"] },
    },
    {
      stepAnchor: "step-15",
      controlsOverride: [
        { id: "PLAY", intent: "press" },
        { id: "FX", intent: "hold" },
        { id: "PAD_1", intent: "press" },
      ],
      screenPreview: {
        digits: "F-1",
        activeMode: "fx",
        caption: "播放时按住 FX 再按打击垫，即时触发 Punch-in FX 表演变化",
      },
      verify: { kind: "virtual_control_action", controls: ["PLAY", "FX"] },
    },
    {
      stepAnchor: "step-16",
      controlsOverride: [
        { id: "SHIFT", intent: "hold" },
        { id: "MAIN", intent: "press" },
      ],
      screenPreview: {
        digits: "Cmt",
        activeMode: "main",
        caption: "SHIFT + MAIN (COMMIT)：把当前片段定格为一幕 Scene，并复制到下一幕",
      },
      theoryNote: {
        title: "Commit 是复制分镜，不是「保存后清零」",
        body: "按下 SHIFT + MAIN 后，机器会把刚才录好的 Scene 保存进工程，同时复制出一模一样的新 Scene 让你继续加料或做变奏，前面那段会完整保留下来。",
      },
      verify: { kind: "virtual_control_action", controls: ["SHIFT", "MAIN"] },
    },
  ],
};

export const CHAPTER_7_2_OVERLAY: ChapterOverlay = {
  chapterId: "7.2",
  steps: [
    {
      stepAnchor: "step-1",
      controlsOverride: [
        { id: "MAIN", intent: "hold" },
        { id: "PAD_6", intent: "press" },
      ],
      screenPreview: {
        digits: "P.06",
        activeMode: "main",
        caption: "按住 MAIN + 点按 PAD 6 切入空项目 P.06（随后可按 PLAY 边听边写）",
      },
      theoryNote: {
        title: "实时录制 vs 步进音序有什么区别？",
        body: "7.1 是「跟着节拍器用手指实时打」；7.2 是「先把时间切成一格一格的坐标，一格格精准放进声音」。对节奏感还在培养中的新手，步进音序零门槛且最稳。",
      },
      verify: { kind: "device_project", min: 6, max: 9 },
    },
    {
      stepAnchor: "step-2",
      controlsOverride: [
        { id: "SOUND", intent: "press" },
        { id: "GROUP_A", intent: "press" },
        { id: "PAD_DOT", intent: "press" },
        { id: "MINUS", intent: "press" },
        { id: "PLUS", intent: "press" },
      ],
      screenPreview: {
        digits: "014",
        activeMode: "sound",
        caption: "在 SOUND 下选中 A 组某枚打击垫，用 − / + 挑选采样",
      },
      verify: { kind: "device_pad_sound_changed", pad: "A." },
    },
    {
      stepAnchor: "step-3",
      controlsOverride: [
        { id: "GROUP_A", intent: "press" },
        { id: "GROUP_B", intent: "press" },
        { id: "GROUP_C", intent: "press" },
        { id: "GROUP_D", intent: "press" },
      ],
      screenPreview: {
        digits: "042",
        activeMode: "sound",
        caption: "按鼓（A）/ 贝斯（B）/ 旋律（C）/ 采样（D）分工装填声部",
      },
      verify: { kind: "device_group", group: "A" },
    },
    {
      stepAnchor: "step-4",
      screenPreview: {
        digits: "1.1.1",
        activeMode: "main",
        caption: "按 MAIN 回到步进位置坐标视图，准备精准放音符",
      },
      verify: { kind: "virtual_control_action", controls: ["MAIN"] },
    },
    {
      stepAnchor: "step-5",
      controlsOverride: [
        { id: "SHIFT", intent: "hold" },
        { id: "MINUS", intent: "press" },
      ],
      screenPreview: {
        digits: "1.1.1",
        activeMode: "main",
        caption: "SHIFT + − 直接把指针归零到第 1 小节 第 1 拍 第 1 步（1.1.1）",
      },
      verify: { kind: "virtual_control_action", controls: ["SHIFT", "MINUS"] },
    },
    {
      stepAnchor: "step-6",
      controlsOverride: [
        { id: "RECORD", intent: "hold" },
        { id: "PAD_DOT", intent: "press" },
      ],
      screenPreview: {
        digits: "1.1.1",
        activeMode: "main",
        caption: "按住 RECORD 同时点按目标打击垫，就把该音色盖章写进当前这一步",
      },
      verify: { kind: "virtual_control_action", controls: ["RECORD"] },
    },
    {
      stepAnchor: "step-7",
      controlsOverride: [
        { id: "MINUS", intent: "press" },
        { id: "PLUS", intent: "press" },
      ],
      screenPreview: {
        digits: "1.2.1",
        activeMode: "main",
        caption: "短按 − / + 在步进网格中前后挪动步子位置",
      },
      verify: { kind: "virtual_control_action", controls: ["PLUS"] },
    },
    {
      stepAnchor: "step-8",
      controlsOverride: [
        { id: "RECORD", intent: "hold" },
        { id: "PAD_DOT", intent: "press" },
        { id: "PAD_1", intent: "press" },
      ],
      screenPreview: {
        digits: "1.2.1",
        activeMode: "main",
        caption: "底鼓放 1.1.1 / 1.2.1 / 1.3.1 / 1.4.1，军鼓放 1.2.1 与 1.4.1",
      },
      theoryNote: {
        title: "5 秒听懂「四踩（Four-on-the-Floor）」与「反拍（Backbeat）」",
        body: "1、2、3、4 每一整拍都敲底鼓叫「四踩」，带来稳步推进感；把军鼓放在第 2、4 拍而不是 1、3 拍，就是「反拍」，人听起来会自然点头。",
      },
      demos: [
        {
          id: "7.2-four-on-floor",
          label: "A：只有四踩底鼓（1.1 / 1.2 / 1.3 / 1.4）",
          bpm: 116,
          swing: 50,
          notationText: DEMO_FOUR_ON_FLOOR,
        },
        {
          id: "7.2-backbeat",
          label: "B：加上 2、4 拍反拍军鼓",
          bpm: 116,
          swing: 50,
          notationText: DEMO_FOUR_ON_FLOOR_WITH_BACKBEAT,
        },
      ],
      verify: { kind: "device_pad_hit", count: 4 },
    },
    {
      stepAnchor: "step-9",
      controlsOverride: [
        { id: "TIMING", intent: "press" },
        { id: "KNOB_X", intent: "turn" },
      ],
      screenPreview: {
        digits: "16",
        activeMode: "tempo",
        caption: "按 TIMING 后转动橙色旋钮 X，在 1/8、1/16、1/16T、1/32 间切换网格粒度",
      },
      theoryNote: {
        title: "步进时值（1/8 vs 1/16 vs 三连音）是什么？",
        body: "时值决定一小节被切成几份：1/8 一拍分 2 格（适合快速写骨架）；1/16 一拍分 4 格（最常用）；带 T 的三连音（1/8T / 1/16T）适合 Shuffle 或 Trap 滚奏。",
      },
      demos: [
        {
          id: "7.2-timing-8th",
          label: "A：1/8 步进网格（每拍 2 下踩镲）",
          bpm: 108,
          swing: 50,
          notationText: DEMO_TIMING_EIGHTH,
        },
        {
          id: "7.2-timing-16th",
          label: "B：1/16 步进网格（每拍 4 下踩镲）",
          bpm: 108,
          swing: 50,
          notationText: DEMO_TIMING_SIXTEENTH,
        },
      ],
      verify: { kind: "virtual_control_action", controls: ["TIMING", "KNOB_X"] },
    },
    {
      stepAnchor: "step-10",
      controlsOverride: [
        { id: "TIMING", intent: "press" },
        { id: "KNOB_Y", intent: "turn" },
      ],
      screenPreview: {
        digits: "62",
        activeMode: "tempo",
        caption: "按 TIMING 后转动灰色旋钮 Y，将 Swing 从 50% 推向 56%–64%",
      },
      theoryNote: {
        title: "为什么电脑写的鼓总有点机械？试试把 Swing 扭到 62%",
        body: "Swing = 50% 表示正拍与偶数半拍完全平分；增大 Swing 会把双数十六分音符稍微往后拖一点点（比如 62%），鼓组立刻多出真人的摇摆呼吸感。",
      },
      demos: [
        {
          id: "7.2-swing-50",
          label: "A：Swing 50%（完全均分机械感）",
          bpm: 96,
          swing: 50,
          notationText: DEMO_SWING_50,
        },
        {
          id: "7.2-swing-62",
          label: "B：Swing 62%（Lo-Fi / Boom Bap 摇摆感）",
          bpm: 96,
          swing: 62,
          notationText: DEMO_SWING_62,
        },
      ],
      verify: { kind: "virtual_control_action", controls: ["TIMING", "KNOB_Y"] },
    },
    {
      stepAnchor: "step-11",
      controlsOverride: [
        { id: "TIMING", intent: "hold" },
        { id: "PAD_4", intent: "hold" },
      ],
      screenPreview: {
        digits: "16",
        activeMode: null,
        caption: "按住 TIMING 并按住踩镲打击垫，机器会自动按当前时值连发触发",
      },
      demos: [
        {
          id: "7.2-note-repeat",
          label: "示范：Note Repeat 连续踩镲滚奏",
          bpm: 114,
          swing: 52,
          notationText: DEMO_NOTE_REPEAT_HAT,
        },
      ],
      verify: { kind: "virtual_control_action", controls: ["TIMING"] },
    },
    {
      stepAnchor: "step-12",
      controlsOverride: [
        { id: "RECORD", intent: "hold" },
        { id: "PLUS", intent: "press" },
      ],
      screenPreview: {
        digits: "LN.2",
        activeMode: "main",
        caption: "按住 RECORD + 点按 + 可将当前组片段从 LN.1 延展到 LN.2 / LN.4",
      },
      verify: { kind: "virtual_control_action", controls: ["RECORD", "PLUS"] },
    },
    {
      stepAnchor: "step-13",
      controlsOverride: [
        { id: "GROUP_B", intent: "press" },
        { id: "KEYS", intent: "press" },
      ],
      screenPreview: {
        digits: "C-b",
        activeMode: "keys",
        caption: "选 B 组贝斯音色后按 KEYS，开启音阶琴键布局",
      },
      verify: { kind: "device_group", group: "B" },
    },
    {
      stepAnchor: "step-14",
      controlsOverride: [
        { id: "PLAY", intent: "press" },
        { id: "RECORD", intent: "hold" },
        { id: "PAD_1", intent: "press" },
      ],
      screenPreview: {
        digits: "1.1.1",
        activeMode: "main",
        caption: "可暂停后按住 RECORD + 音高打击垫逐格写入贝斯，或用 Count-in 实录",
      },
      verify: { kind: "manual" },
    },
    {
      stepAnchor: "step-15",
      controlsOverride: [
        { id: "GROUP_C", intent: "press" },
        { id: "KEYS", intent: "press" },
      ],
      screenPreview: {
        digits: "C-b",
        activeMode: "keys",
        caption: "选 C 组旋律音色后开启 KEYS 试奏旋律线",
      },
      verify: { kind: "device_group", group: "C" },
    },
    {
      stepAnchor: "step-16",
      controlsOverride: [
        { id: "PLAY", intent: "press" },
        { id: "RECORD", intent: "hold" },
        { id: "PAD_5", intent: "press" },
      ],
      screenPreview: {
        digits: "1.1.1",
        activeMode: "main",
        caption: "逐格步进或实时写入主旋律声部",
      },
      verify: { kind: "manual" },
    },
    {
      stepAnchor: "step-17",
      controlsOverride: [
        { id: "GROUP_D", intent: "press" },
        { id: "SAMPLE", intent: "press" },
      ],
      screenPreview: {
        digits: "SMP",
        activeMode: null,
        caption: "切到 D 组并按 SAMPLE，按住空打击垫录制自己的采样",
      },
      verify: { kind: "device_group", group: "D" },
    },
    {
      stepAnchor: "step-18",
      controlsOverride: [{ id: "MAIN", intent: "press" }],
      screenPreview: {
        digits: "1.1.1",
        activeMode: "main",
        caption: "返回 MAIN，把 D 组自录采样写入节拍空隙",
      },
      verify: { kind: "virtual_control_action", controls: ["MAIN"] },
    },
    {
      stepAnchor: "step-19",
      controlsOverride: [
        { id: "FX", intent: "press" },
        { id: "FADER_SLIDER", intent: "slide" },
        { id: "SHIFT", intent: "hold" },
        { id: "MAIN", intent: "press" },
      ],
      screenPreview: {
        digits: "Cmt",
        activeMode: "fx",
        caption: "加上 FX 发送后，用 SHIFT + MAIN (COMMIT) 定格当前 Scene",
      },
      theoryNote: {
        title: "Commit 与 Punch-in FX 的实战节奏",
        body: "写完一段稳定的 Loop 后先执行一次 SHIFT + MAIN 提交 Scene，再用 PLAY + 按住 FX + 打击垫做即时表演破坏，这样永远有干净版本可以切回来。",
      },
      verify: { kind: "virtual_control_action", controls: ["SHIFT", "MAIN"] },
    },
  ],
};

export const CHAPTER_8_OVERLAY: ChapterOverlay = {
  chapterId: "8",
  steps: [
    {
      stepAnchor: "step-1",
      controlsOverride: [
        { id: "GROUP_A", intent: "press" },
        { id: "SOUND", intent: "press" },
        { id: "PAD_DOT", intent: "press" },
        { id: "MINUS", intent: "press" },
        { id: "PLUS", intent: "press" },
      ],
      screenPreview: {
        digits: "014",
        activeMode: "sound",
        caption: "选中 A 组 . 垫后用 − / + 切换机内采样编号",
      },
      theoryNote: {
        title: "先选对干净源音色，比后期硬调效果更省事",
        body: "EP-133 机身自带鼓、贝斯、合成器等数百个采样。先挑一颗瞬态干脆、基频对味的底鼓（Kick），后续混音才不容易发闷。",
      },
      verify: { kind: "device_pad_sound_changed", pad: "A." },
    },
    {
      stepAnchor: "step-2",
      controlsOverride: [
        { id: "SHIFT", intent: "hold" },
        { id: "SOUND", intent: "press" },
        { id: "KNOB_X", intent: "turn" },
        { id: "KNOB_Y", intent: "turn" },
      ],
      screenPreview: {
        digits: "Edt",
        activeMode: "sound",
        caption: "SHIFT + SOUND 进入音色编辑页，用 X / Y 微调起音与裁剪",
      },
      verify: { kind: "virtual_control_action", controls: ["SHIFT", "SOUND"] },
    },
    {
      stepAnchor: "step-3",
      controlsOverride: [
        { id: "MAIN", intent: "hold" },
        { id: "PAD_6", intent: "press" },
      ],
      screenPreview: {
        digits: "P.06",
        activeMode: "main",
        caption: "按住 MAIN + 数字 6 切到空白练习工程 P.06",
      },
      verify: { kind: "device_project", min: 6, max: 9 },
    },
    {
      stepAnchor: "step-4",
      controlsOverride: [
        { id: "TEMPO", intent: "press" },
        { id: "KNOB_X", intent: "turn" },
        { id: "SHIFT", intent: "hold" },
        { id: "TEMPO", intent: "press" },
      ],
      screenPreview: {
        digits: "120",
        activeMode: "tempo",
        caption: "TEMPO + X 调 BPM，SHIFT + TEMPO 切换 Loop 循环开关",
      },
      verify: { kind: "device_transport_bpm", min: 80, max: 145 },
    },
  ],
};

export const CHAPTER_9_OVERLAY: ChapterOverlay = {
  chapterId: "9",
  steps: [
    {
      stepAnchor: "step-1",
      controlsOverride: [
        { id: "RECORD", intent: "hold" },
        { id: "PLAY", intent: "press" },
        { id: "PAD_DOT", intent: "press" },
      ],
      screenPreview: {
        digits: "rEc",
        activeMode: "main",
        caption: "按住 RECORD 再按 PLAY 进入实时循环叠录",
      },
      verify: { kind: "virtual_control_action", controls: ["RECORD", "PLAY"] },
    },
    {
      stepAnchor: "step-2",
      controlsOverride: [
        { id: "MAIN", intent: "press" },
        { id: "MINUS", intent: "press" },
        { id: "PLUS", intent: "press" },
        { id: "PAD_1", intent: "press" },
      ],
      screenPreview: {
        digits: "1.2.1",
        activeMode: "main",
        caption: "停止播放时按 − / + 定位步进格子并直接写点",
      },
      verify: { kind: "virtual_control_action", controls: ["PLUS"] },
    },
    {
      stepAnchor: "step-3",
      controlsOverride: [
        { id: "GROUP_C", intent: "press" },
        { id: "KEYS", intent: "press" },
      ],
      screenPreview: {
        digits: "KEY",
        activeMode: null,
        caption: "开启 KEYS 模式后，12 枚打击垫自动按同一音阶排列",
      },
      theoryNote: {
        title: "为什么用 KEYS 弹贝斯和和弦不容易跑调？",
        body: "打开 KEYS 时系统会把音符限制在当前音阶内。切到 B 组弹低音、切到 C 组点和弦刺音，即使刚学键盘也能弹出协和的进行。",
      },
      demos: [
        {
          id: "ch9-keys-chord",
          label: "KEYS 低音 + 和弦联动示范 (110 BPM)",
          bpm: 110,
          swing: 54,
          notationText: DEMO_KEYS_CHORD_STAB,
        },
      ],
      verify: { kind: "virtual_control_action", controls: ["KEYS"] },
    },
    {
      stepAnchor: "step-4",
      controlsOverride: [
        { id: "ERASE", intent: "hold" },
        { id: "PAD_1", intent: "press" },
      ],
      screenPreview: {
        digits: "ErS",
        activeMode: null,
        caption: "播放时按住 ERASE + 目标垫擦除错音",
      },
      verify: { kind: "virtual_control_action", controls: ["ERASE"] },
    },
  ],
};

export const CHAPTER_10_OVERLAY: ChapterOverlay = {
  chapterId: "10",
  steps: [
    {
      stepAnchor: "step-1",
      controlsOverride: [
        { id: "GROUP_D", intent: "press" },
        { id: "SAMPLE", intent: "press" },
      ],
      screenPreview: {
        digits: "SMP",
        activeMode: null,
        caption: "切到 D 组并点按 SAMPLE 观察输入电平等待采样",
      },
      verify: { kind: "device_group", group: "D" },
    },
    {
      stepAnchor: "step-2",
      controlsOverride: [{ id: "PAD_2", intent: "hold" }],
      screenPreview: {
        digits: "rEc",
        activeMode: null,
        caption: "按住任意空白打击垫录制音频，松手自动分配至该垫",
      },
      verify: { kind: "device_pad_selection", pad: "D2" },
    },
    {
      stepAnchor: "step-3",
      controlsOverride: [
        { id: "SHIFT", intent: "hold" },
        { id: "SAMPLE", intent: "press" },
      ],
      screenPreview: {
        digits: "CHP",
        activeMode: null,
        caption: "SHIFT + SAMPLE 进入 CHOP，把长 Loop 切片分布到多个垫",
      },
      theoryNote: {
        title: "瞬态切片（Onsets）和均分切片（Even）的区别",
        body: "鼓 Loop 适合用瞬态识别把底鼓、军鼓拆开重组；老唱片旋律段落用均分切片更容易切出整齐的反拍采样胶片感。",
      },
      verify: { kind: "virtual_control_action", controls: ["SHIFT", "SAMPLE"] },
    },
    {
      stepAnchor: "step-4",
      controlsOverride: [
        { id: "KNOB_X", intent: "turn" },
        { id: "KNOB_Y", intent: "turn" },
      ],
      screenPreview: {
        digits: "Edt",
        activeMode: "sound",
        caption: "X 调采样起点 Start，Y 调采样终点 End，去掉首尾空白",
      },
      verify: { kind: "manual" },
    },
  ],
};

export const CHAPTER_11_OVERLAY: ChapterOverlay = {
  chapterId: "11",
  steps: [
    {
      stepAnchor: "step-1",
      controlsOverride: [
        { id: "FX", intent: "press" },
        { id: "MINUS", intent: "press" },
        { id: "PLUS", intent: "press" },
        { id: "KNOB_X", intent: "turn" },
      ],
      screenPreview: {
        digits: "dLY",
        activeMode: "fx",
        caption: "点按 FX 并切换 Delay / Reverb 等效果类型与参数",
      },
      verify: { kind: "virtual_control_action", controls: ["FX"] },
    },
    {
      stepAnchor: "step-2",
      controlsOverride: [
        { id: "MAIN", intent: "press" },
        { id: "FX", intent: "hold" },
        { id: "PAD_5", intent: "hold" },
      ],
      screenPreview: {
        digits: "FX",
        activeMode: "fx",
        caption: "播放时按住 FX + 数字垫触发瞬时 Punch-In 演出效果",
      },
      demos: [
        {
          id: "ch11-fx-turnaround",
          label: "第 4 小节加花 + Punch-In 张力示范 (118 BPM)",
          bpm: 118,
          swing: 53,
          notationText: DEMO_FX_SWEEP_TURNAROUND,
        },
      ],
      verify: { kind: "virtual_control_action", controls: ["FX"] },
    },
    {
      stepAnchor: "step-3",
      controlsOverride: [
        { id: "FADER", intent: "hold" },
        { id: "PAD_7", intent: "press" },
      ],
      screenPreview: {
        digits: "Fdr",
        activeMode: null,
        caption: "按住 FADER + 目标垫或参数，绑定长推子控制目标",
      },
      verify: { kind: "virtual_control_action", controls: ["FADER"] },
    },
    {
      stepAnchor: "step-4",
      controlsOverride: [
        { id: "RECORD", intent: "hold" },
        { id: "PLAY", intent: "press" },
        { id: "FADER_SLIDER", intent: "slide" },
      ],
      screenPreview: {
        digits: "rEc",
        activeMode: "main",
        caption: "边录边推拉 FADER，将平滑曲线实时写入循环",
      },
      verify: { kind: "manual" },
    },
  ],
};

export const CHAPTER_12_OVERLAY: ChapterOverlay = {
  chapterId: "12",
  steps: [
    {
      stepAnchor: "step-1",
      controlsOverride: [{ id: "PAD_4", intent: "press" }],
      screenPreview: {
        digits: "VEL",
        activeMode: null,
        caption: "轻重交替敲击 3 次以上（拉开力度差 ≥ 25）即可通过校验",
      },
      theoryNote: {
        title: "为什么机械鼓点听起来不如真人鼓组生动？",
        body: "秘密往往就在 Ghost Note（幽灵轻击）：主重音力度放在 105–120，过渡踩镲放到 40–65，瞬间就能听出呼吸与弹性。",
      },
      demos: [
        {
          id: "ch12-flat",
          label: "对比 A：无力度起伏（机械等强）",
          bpm: 104,
          swing: 50,
          notationText: DEMO_FLAT_DYNAMICS,
        },
        {
          id: "ch12-dynamic",
          label: "对比 B：轻重对比 + 58% Swing 律动",
          bpm: 104,
          swing: 58,
          notationText: DEMO_HUMAN_GROOVE,
        },
      ],
      verify: { kind: "device_pad_hit", count: 3, minVelocitySpread: 25 },
    },
    {
      stepAnchor: "step-2",
      controlsOverride: [
        { id: "TIMING", intent: "press" },
        { id: "KNOB_Y", intent: "turn" },
      ],
      screenPreview: {
        digits: "58",
        activeMode: null,
        caption: "TIMING + Y 注入适度 Swing，避免律动死板",
      },
      verify: { kind: "virtual_control_action", controls: ["TIMING"] },
    },
    {
      stepAnchor: "step-3",
      controlsOverride: [
        { id: "TIMING", intent: "hold" },
        { id: "PAD_4", intent: "hold" },
      ],
      screenPreview: {
        digits: "16",
        activeMode: null,
        caption: "用 TIMING + 4 在段落收尾打出滚奏过门",
      },
      verify: { kind: "virtual_control_action", controls: ["TIMING", "PAD_4"] },
    },
    {
      stepAnchor: "step-4",
      controlsOverride: [
        { id: "SHIFT", intent: "hold" },
        { id: "MAIN", intent: "press" },
      ],
      screenPreview: {
        digits: "Cmt",
        activeMode: "main",
        caption: "SHIFT + MAIN (COMMIT) 定格当前 Scene，方便现场切换变奏",
      },
      verify: { kind: "virtual_control_action", controls: ["SHIFT", "MAIN"] },
    },
  ],
};

export const CHAPTER_OVERLAYS: Readonly<Record<string, ChapterOverlay>> = {
  "7.1": CHAPTER_7_1_OVERLAY,
  "7.2": CHAPTER_7_2_OVERLAY,
  "8": CHAPTER_8_OVERLAY,
  "9": CHAPTER_9_OVERLAY,
  "10": CHAPTER_10_OVERLAY,
  "11": CHAPTER_11_OVERLAY,
  "12": CHAPTER_12_OVERLAY,
};

export function getChapterOverlay(chapterId: string): ChapterOverlay | undefined {
  return CHAPTER_OVERLAYS[chapterId];
}
