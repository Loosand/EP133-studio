import type { ScreenLayerId } from "@/components/beat/ep133-screen-data";
import type { LocaleId } from "@/i18n";
import type { ViewId } from "@/stores/layout-store";

export interface GuideLesson {
  id: string;
  num: string;
  title: string;
  duration: string;
  summary: string;
  targetView: ViewId;
  hardwareRef: string;
  steps: readonly string[];
  tip: string;
  demoPattern?: {
    name: string;
    text: string;
  };
}

export interface WorkflowNodeDoc {
  id: "project" | "group" | "pattern" | "scene" | "song";
  title: string;
  badge: string;
  plainExplain: string;
  hardwareCombo: string;
  studioView: ViewId;
  studioNote: string;
}

export type ScreenCategory = "mode" | "group" | "transport" | "io";

export interface ScreenIconDoc {
  layerId: ScreenLayerId;
  highlightLayers?: readonly ScreenLayerId[];
  category: ScreenCategory;
  label: string;
  meaning: string;
  howToTrigger: string;
}

export type CheatsheetCategory = "record" | "edit" | "fx" | "system";

export interface CheatsheetItem {
  id: string;
  category: CheatsheetCategory;
  keys: string;
  title: string;
  detail: string;
  knobHint?: string;
}

export interface Ep133GuideContent {
  lessons: readonly GuideLesson[];
  workflowNodes: readonly WorkflowNodeDoc[];
  commitCallout: {
    keys: string;
    title: string;
    body: string;
  };
  screenIcons: readonly ScreenIconDoc[];
  cheatsheetItems: readonly CheatsheetItem[];
}

const DEMO_L1_TEXT = `@bpm 118
@swing 50
@grid 1/16

kick:  x...|x...|x...|x...
snare: ....|x...|....|x...
hat:   x.x.|x.x.|x.x.|x.x.
`;

const DEMO_L2_TEXT = `@bpm 90
@swing 62
@grid 1/16

kick:  X..o|..x.|x...|..o.
snare: ....|X..o|....|X...
hat:   x.x.|x.x.|x.x.|x.o.
`;

const DEMO_L3_TEXT = `@bpm 96
@swing 56
@grid 1/16

kick:  X...|..x.|X...|....
snare: ....|X...|....|X...
hat:   x.x.|x.x.|x.x.|x.x.
B.:    x...|..x.|....|x...
`;

const ZH_CN_GUIDE: Ep133GuideContent = {
  lessons: [
    {
      id: "l1-beat",
      num: "01",
      title: "1 分钟打出第一段经典 4/4 拍鼓点",
      duration: "1 min",
      summary: "对应官方《Get Started 7.2》：认识四拍底鼓（Four-on-the-Floor）和反拍军鼓，立刻听见节奏。",
      targetView: "beat",
      hardwareRef: "对应 EP-133：MAIN 模式 + 4×3 打击垫（Group A 鼓组）",
      steps: [
        "点下方「加载本课示例」把经典 House/流行底鼓写进 Pattern Grid（无需硬件也能开电脑试听）。",
        "按键盘空格（或顶部 Pattern）开始循环播放，看着红色播放头扫过 1.1 → 1.4。",
        "用左侧画笔（普通 x / 重音 X / 弱音 o / 擦除 ·）在 hat 行多点几个格子，感受踩镲松紧变化。",
      ],
      tip: "在 Beat 页里，1.1.1、1.2.1、1.3.1、1.4.1 就是每小节的 4 个重拍：bottom row「.」通常是 Kick，第 3 行「1」通常是 Snare。",
      demoPattern: {
        name: "lesson01_four_on_floor",
        text: DEMO_L1_TEXT,
      },
    },
    {
      id: "l2-swing",
      num: "02",
      title: "玩转 BPM 与 Swing：做出慵懒 Boom Bap 律动",
      duration: "2 min",
      summary:
        "同样几个鼓点，把 BPM 降到 90、Swing 拉到 62%，加上重音（X）与鬼音（o），立刻变身老派 Hip-Hop。",
      targetView: "beat",
      hardwareRef: "对应 EP-133：X 旋钮调 BPM · Y 旋钮调 Swing · SHIFT + TIMING",
      steps: [
        "加载本课 Boom Bap 示例，先以 62% Swing 听一遍带有拖曳感的律动。",
        "按住左侧 EP-133 面板右上角的黑色「Y」旋钮上下拖动，在 50%（机械直拍）与 65%（强烈摇摆）之间对比。",
        "开启底部「键盘打鼓」，按下键盘 123/QWE/ASD/ZXC 在循环播放时叠加你的即兴敲击；按 RECORD 还能直接录进格子！",
      ],
      tip: "官方提示：鬼音（Ghost Note，轻敲的低力度音符）放在军鼓前 1 格或底鼓后半拍，是最快让机械鼓点“像真人打”的秘诀。",
      demoPattern: {
        name: "lesson02_boombap_swing",
        text: DEMO_L2_TEXT,
      },
    },
    {
      id: "l3-groups-keys",
      num: "03",
      title: "分组思维与 KEYS 模式：A 鼓 / B 贝斯 / C 旋律",
      duration: "2 min",
      summary: "学会 Teenage Engineering 官方最推荐的 4 组音色分工，并用 KEYS 模式把单个采样变成钢琴键盘。",
      targetView: "beat",
      hardwareRef: "对应 EP-133：Group A–D 键 + KEYS 按钮 + −/+ 八度",
      steps: [
        "加载本课 Drum + Bass 示例，观察最后一行 B. 音轨（MIDI 48）。",
        "将鼠标移到 Pattern Grid 里的 B. 行，注意看左侧 EP-133 的 Group B 键亮起青蓝提示——按 B 即可切到贝斯组！",
        "点一下 EP-133 面板最左列的「KEYS」按键，所有 12 个打击垫立刻显示成半音音名（C3–B3），像小键盘一样弹贝斯或旋律。",
      ],
      tip: "EP-133 官方标准分工：Group A=鼓组、Group B=贝斯、Group C=和弦/主旋律、Group D=人声或整段循环采样。",
      demoPattern: {
        name: "lesson03_drum_and_bass",
        text: DEMO_L3_TEXT,
      },
    },
    {
      id: "l4-song-commit",
      num: "04",
      title: "从一段鼓到一首歌：Commit 叠变奏与 Song 编曲",
      duration: "2 min",
      summary:
        "学会只用一段好听的 4 小节节奏，通过「Commit 复制变奏」和 Song 时间线，快速拼出前奏、主歌与副歌。",
      targetView: "song",
      hardwareRef: "对应 EP-133：SHIFT + MAIN (Commit) · SONG MODE 编排",
      steps: [
        "在 Beat 页先点击左侧面板的 SHIFT 再点 MAIN/COMMIT，可以把当前改好的节奏立刻保存成一个可复用段落。",
        "切换到「Song 编曲」页，从左侧 Song Parts 把不同段落（如 intro、main、drums_only）拖入或点击 + 加进右侧竖列。",
        "同一竖列里点亮多行（比如鼓 + 贝斯），它们就会同步叠在一起响；横排则是前后推进的歌曲结构，最后点 Export 导出 MIDI / 乐谱。",
      ],
      tip: "在真机上做变奏不怕改坏原曲：先按 SHIFT + MAIN Commit 存好当前 Scene，再放心在下一段加花或删掉底鼓作 Break。",
    },
    {
      id: "l5-sound-fx",
      num: "05",
      title: "捏音色、切采样与 6 大效果器（+ Punch-in FX）",
      duration: "3 min",
      summary: "不仅会打现成音色，还能自己合成底鼓、把一段音频自动切碎（Chop），并用发送效果与推子玩现场。",
      targetView: "sounds",
      hardwareRef: "对应 EP-133：SOUND / SAMPLE / CHOP / FADER / FX 2.0",
      steps: [
        "点击下面「去 Sounds 视图」，在顶部音色工作台试一试「Design 合成」的 Vary ×6，一键随机撞出 6 个新底鼓/合成器音色。",
        "切到「Sample 采样」标签页，点击「Bounce 内录」录下刚才写好的节奏，再用 onsets（自动瞬态切片）切分成单个鼓点。",
        "回到 Beat 页点 EP-133 上的 FADER 循环切换推子目标（LEVEL / PITCH / LPF / HPF / →FX），配合 FX 按钮理解推子调音逻辑。",
      ],
      tip: "真机小彩蛋：播放时按住 EP-133 的 FX 键同时敲击任意打击垫，就会触发压力感应的 Punch-in FX 2.0 即兴特效！",
    },
  ],
  workflowNodes: [
    {
      id: "project",
      title: "1. Project（工程 1–9）",
      badge: "整首歌大文件夹 · 共 9 个",
      plainExplain:
        "一台 EP-133 机身最多保存 9 个彼此独立的 Project（相当于 9 首歌）。出厂时 1–5 装有官方演示，6–9 为空，适合自己做歌或装 Sound Pack。",
      hardwareCombo: "按住 MAIN + 打击垫 1–9 切换工程",
      studioView: "sounds",
      studioNote: "在 Sounds 页左侧 Pad Map 选 Project 1–9 查看各垫样本，或给 6–9 号空工程一键安装 Pack。",
    },
    {
      id: "group",
      title: "2. Group（A / B / C / D 四分组）",
      badge: "每工程 4 组 × 12 打击垫",
      plainExplain:
        "每个工程内固定分成 A、B、C、D 四个声部组，每组 12 个打击垫。推荐 A 放鼓、B 放贝斯、C 放旋律、D 放循环人声采样。",
      hardwareCombo: "单按左侧 A / B / C / D 切换当前操作组",
      studioView: "beat",
      studioNote: "点 EP-133 面板的 A–D 键即可切换，悬停 Pattern Grid 的音轨还会反向高亮它所在的组。",
    },
    {
      id: "pattern",
      title: "3. Pattern（节奏段落）",
      badge: "每组最多 99 个 · 最长 99 小节",
      plainExplain:
        "一段可循环的演奏记录（比如“A 组 4 小节鼓”）。同一个工程里每组都能分别存 99 个不同的鼓点或旋律段落，默认新建为 1 小节。",
      hardwareCombo: "RECORD + + 加长小节 · SHIFT + − 回 1.1.1",
      studioView: "beat",
      studioNote: "Pattern Grid 就是网页版可视化 Pattern 编辑器，同时支持导出标准 MIDI 和五线谱 MusicXML。",
    },
    {
      id: "scene",
      title: "4. Scene（舞台场景快照）",
      badge: "每工程最多 99 个场景",
      plainExplain:
        "Scene 就是把 A/B/C/D 四个组各自选出的 1 个 Pattern 组合拍照定格成一个完整段落（例如 Scene 1 = 只有鼓；Scene 2 = 鼓 + 贝斯）。",
      hardwareCombo: "SHIFT + MAIN (Commit) 定格并复制出下一段",
      studioView: "song",
      studioNote: "对应 Song Timeline 中的每一「竖列」：一列里同时点亮的几行就会作为这个 Scene 一起发声。",
    },
    {
      id: "song",
      title: "5. Song Position（歌曲时间线）",
      badge: "最多 99 个顺序槽位",
      plainExplain:
        "把做好的各个 Scene 按时间顺序串起来（如 前奏 ×2 → 主歌 ×4 → 副歌 ×4），切换到 Song 模式就会从头到尾自动播放整首歌。",
      hardwareCombo: "进入 SONG MODE · −/+ 选择小节顺序位置",
      studioView: "song",
      studioNote:
        "在 Song 视图横向排开段落列、填写重复次数或直接输入文本表达式，点上方「Song」按钮播放全曲。",
    },
  ],
  commitCallout: {
    keys: "SHIFT + MAIN (COMMIT)",
    title: "核心神技：为什么官方教程一直在提「Commit」？",
    body: "写好一段基础鼓后，按一次 Commit 会把当前状态安全存成一个 Scene，并自动复制出完全一样的新场景让你继续往上加贝斯或变奏——就像写代码做版本快照一样，永远不用怕把原本好听的鼓点改乱！",
  },
  screenIcons: [
    {
      layerId: "modeMain",
      category: "mode",
      label: "MAIN 主模式",
      meaning: "处于主节奏与场景编排视图，中央数字显示小节/拍（BAR.BEAT.STEP）。",
      howToTrigger: "按面板上方橙黑双层键 MAIN",
    },
    {
      layerId: "modeSound",
      category: "mode",
      label: "SOUND 音色模式",
      meaning: "正在为当前打击垫挑选 001–999 机内采样，或调节音色编辑页（EDIT）。",
      howToTrigger: "按 SOUND 选音色 · SHIFT + SOUND 进深度调音",
    },
    {
      layerId: "modeTempo",
      category: "mode",
      label: "TEMPO 速度模式",
      meaning: "当前 X/Y 旋钮正在调节全曲 BPM 速度、拍号或节奏同步参数。",
      howToTrigger: "按 TEMPO · 或直接拖动 X (BPM) 旋钮",
    },
    {
      layerId: "modeSystem",
      category: "mode",
      label: "SYSTEM / SHIFT 状态",
      meaning: "进入系统数字设置菜单（100–511 代码），或软件中已锁定 SHIFT 次级功能。",
      howToTrigger: "真机 SHIFT + ERASE · 网页点击 SHIFT 键",
    },
    {
      layerId: "barBadge",
      category: "mode",
      label: "BAR 小节指示",
      meaning: "提示当前屏幕数字正在显示或调节小节数 / 段落位置。",
      howToTrigger: "MAIN 主界面 / RECORD + + 增加小节",
    },
    {
      layerId: "bpmBadge",
      category: "mode",
      label: "BPM 速度单位",
      meaning: "提示中央 3 位数码管显示的是每分钟节拍数（40–240 BPM）。",
      howToTrigger: "按 TEMPO 或 −/+ 调整速度",
    },
    {
      layerId: "groupA",
      highlightLayers: ["groupA", "meterA"],
      category: "group",
      label: "Group A 指示 & 电平柱",
      meaning: "当前选中 A 组（官方推荐放鼓组 Drums），右侧竖条实时跳动表示触发动态音量。",
      howToTrigger: "按面板第 2 列按键 A",
    },
    {
      layerId: "groupB",
      highlightLayers: ["groupB", "meterB"],
      category: "group",
      label: "Group B 指示 & 电平柱",
      meaning: "当前选中 B 组（官方推荐放贝斯 Bassline），触发时实时反映电平。",
      howToTrigger: "按面板第 2 列按键 B",
    },
    {
      layerId: "groupC",
      highlightLayers: ["groupC", "meterC"],
      category: "group",
      label: "Group C 指示 & 电平柱",
      meaning: "当前选中 C 组（官方推荐放和弦/主旋律），在屏幕上以标志性洋红/青区分。",
      howToTrigger: "按面板第 2 列按键 C",
    },
    {
      layerId: "groupD",
      highlightLayers: ["groupD", "meterD"],
      category: "group",
      label: "Group D 指示 & 电平柱",
      meaning: "当前选中 D 组（官方推荐放人声与循环长采样 Loops）。",
      howToTrigger: "按面板第 2 列按键 D",
    },
    {
      layerId: "playIcon",
      category: "transport",
      label: "PLAY 播放中",
      meaning: "走带正在运行播放当前 Pattern 或 Song。",
      howToTrigger: "按 PLAY 键（或空格键）",
    },
    {
      layerId: "recIcon",
      category: "transport",
      label: "REC 录音待命",
      meaning: "红色警示图标：已进入实时录制或步进写入待命状态。",
      howToTrigger: "按右下角橙色 RECORD 键",
    },
    {
      layerId: "loopIcon",
      category: "transport",
      label: "LOOP 循环开启",
      meaning: "播放到当前 Pattern 末尾会自动无缝回到第 1 拍重播。",
      howToTrigger: "顶部「循环」按钮 / 面板 TEMPO·LOOP 键",
    },
    {
      layerId: "metronomeIcon",
      category: "transport",
      label: "METRONOME 节拍器",
      meaning: "表示节拍器或时钟节拍高亮跟着速度闪烁。",
      howToTrigger: "SHIFT + TIMING/TEMPO 开启节拍器",
    },
    {
      layerId: "swingIcon",
      category: "transport",
      label: "SWING 摇摆感启用",
      meaning: "当前节奏设置了大于 50% 的 Swing（偶数步进微延后，产生人为律动）。",
      howToTrigger: "拖动 Y 旋钮或 Pattern Grid 的 Swing 滑块",
    },
    {
      layerId: "keysIcon",
      category: "transport",
      label: "KEYS 音阶键盘模式",
      meaning: "12 个打击垫正以半音音阶排布，可直接像琴键一样弹奏音高。",
      howToTrigger: "点击左侧面板 KEYS 按键",
    },
    {
      layerId: "faderIcon",
      category: "transport",
      label: "FADER 推子调制激活",
      meaning: "正在滑动左侧物理推子或已记录该分组的推子自动化曲线。",
      howToTrigger: "拖动左侧 Fader 滑块或点 FADER 切目标",
    },
    {
      layerId: "fxIcon",
      category: "io",
      label: "FX 效果器激活",
      meaning: "主发送效果器（Delay/Reverb/Distortion 等）或 Punch-in FX 正在生效。",
      howToTrigger: "按面板 FX 键或按住 FX + Pad",
    },
    {
      layerId: "dialX",
      category: "io",
      label: "X / Y 旋钮指示",
      highlightLayers: ["dialX", "dialY"],
      meaning: "提示当前界面左右两个矮帽编码器分别绑定了核心微调参数。",
      howToTrigger: "拖动橙色 X 旋钮或黑色 Y 旋钮",
    },
    {
      layerId: "midiIcon",
      highlightLayers: ["midiIcon", "syncIcon"],
      category: "io",
      label: "MIDI / SYNC 连接",
      meaning: "USB MIDI 或 3.5mm Sync 时钟端口已正常接通外部设备 / 本软件。",
      howToTrigger: "用 USB-C 线连接电脑并选择 EP-133 端口",
    },
    {
      layerId: "stereoIcon",
      category: "io",
      label: "STEREO 立体声监听",
      meaning: "当前音频通路（或电脑内置合成器）以立体声双通道输出。",
      howToTrigger: "开启顶部「试听」或连接立体声输出",
    },
    {
      layerId: "batteryIcon",
      highlightLayers: ["batteryIcon", "rightMeterTop", "rightMeterMid", "rightMeterBot"],
      category: "io",
      label: "电量与主电平柱",
      meaning: "电池供电图标与屏幕最右侧总输出立体声实时电平刻度。",
      howToTrigger: "开机供电即亮；右侧随触发强度实时跳动",
    },
  ],
  cheatsheetItems: [
    {
      id: "c-project",
      category: "record",
      keys: "MAIN + 1–9",
      title: "切换机内工程 Project",
      detail: "瞬间在 9 个工程间切换（1–5 装有出厂歌，6–9 出厂为空白槽位）。",
    },
    {
      id: "c-commit",
      category: "record",
      keys: "SHIFT + MAIN",
      title: "Commit 定格并复制变奏",
      detail: "把当前所有 Group 组合保存成新 Scene 并以此为底继续改下一段，不改坏原曲。",
    },
    {
      id: "c-liverec",
      category: "record",
      keys: "RECORD → PLAY",
      title: "4 拍倒数实时录音",
      detail: "听到 4 下滴答倒数后直接拍打击垫录鼓点或旋律，再按一次 RECORD 退回试听。",
    },
    {
      id: "c-steprec",
      category: "record",
      keys: "按住 RECORD + Pad",
      title: "步进精准写入",
      detail: "不播放也能编鼓：按住 RECORD 不松手同时敲想录的打击垫，写入当前步进格。",
    },
    {
      id: "c-extend",
      category: "record",
      keys: "按住 RECORD + +",
      title: "加长 Pattern 小节长度",
      detail: "默认 Pattern 只有 1 小节；按一次翻倍成 2 / 4 / 8 小节（最长 99 小节）。",
    },
    {
      id: "c-step1",
      category: "record",
      keys: "SHIFT + −",
      title: "立刻回到第 1 拍开头 (1.1.1)",
      detail: "在步进编辑迷路时，一键跳回当前 Pattern 的起始第一拍。",
    },
    {
      id: "c-sound",
      category: "edit",
      keys: "SHIFT + SOUND",
      title: "进入 6 页 Sound Edit 调音",
      detail:
        "依次可调音色模式 (ONE/KEY/LEG)、首尾裁剪 Trim、起音衰减包络 AMP、音高/速率、MIDI 映射与静音组。",
    },
    {
      id: "c-keys-arp",
      category: "edit",
      keys: "KEYS + −/+ · KEYS + TIMING",
      title: "键盘切八度 / 开启琶音器",
      detail: "KEYS 模式下用 −/+ 上下移八度；OS 2.5 起支持 KEYS + TIMING 按顺序自动跑琶音。",
    },
    {
      id: "c-fader",
      category: "edit",
      keys: "按住 FADER + 带丝印 Pad",
      title: "绑定推子功能与录制推子自动化",
      detail: "对照打击垫上方丝印（LEVEL/PITCH/LPF/HPF/→FX/ATK/REL），边录音边推滑块即可录制动态变化。",
    },
    {
      id: "c-timing",
      category: "edit",
      keys: "TIMING + X · TIMING + Pad",
      title: "步进精度切换 & Note Repeat 连击",
      detail: "改网格（1/8~1/32 含三连音 T）；按住 TIMING + 拍垫就能打出陷阱说唱滚奏 Hi-Hat。",
    },
    {
      id: "c-chop",
      category: "edit",
      keys: "按住 SAMPLE + 空 Pad / SHIFT + SAMPLE",
      title: "录音采样与 Auto/Live Chop 切片",
      detail: "长按垫子录制 Mic/Line-in/USB 音频；Chop 可自动按瞬态或均分把一段音频铺满 12 个垫。",
    },
    {
      id: "c-erase",
      category: "edit",
      keys: "按住 ERASE + Pad",
      title: "擦除单轨音符",
      detail: "保留其他鼓点，只把这一颗不需要的采样音符从当前 Pattern 清空。",
    },
    {
      id: "c-fx-delay",
      category: "fx",
      keys: "FX · Delay 延迟回声",
      title: "主发送 FX 1：空间回声",
      detail: "把选中分组推子往上推即送入回声，让鼓点或人声产生山谷般的节奏重复。",
      knobHint: "X = 回声间隔时间（Length） · Y = 重复次数（Feedback）",
    },
    {
      id: "c-fx-reverb",
      category: "fx",
      keys: "FX · Reverb 混响",
      title: "主发送 FX 2：空间混响",
      detail: "从小房间到大教堂，为干涩的军鼓或旋律铺一层空气感尾韵。",
      knobHint: "X = 房间大小与尾音长度 · Y = 明暗滤波音色（Color）",
    },
    {
      id: "c-fx-dist",
      category: "fx",
      keys: "FX · Distortion 失真",
      title: "主发送 FX 3：过载失真",
      detail: "削波放大让底鼓或贝斯变得更燥、更有颗粒感和冲击力。",
      knobHint: "X = 失真驱动量（Drive） · Y = 共振滤波色彩（Color）",
    },
    {
      id: "c-fx-chorus",
      category: "fx",
      keys: "FX · Chorus 合唱",
      title: "主发送 FX 4：立体声加厚",
      detail: "复制信号做轻微调制晃动，特别适合把电钢琴、Pad 或和弦撑宽变厚。",
      knobHint: "X = 晃动速率（Modulation） · Y = 反馈深度（Feedback）",
    },
    {
      id: "c-fx-filter",
      category: "fx",
      keys: "FX · Filter 滤波器",
      title: "主发送 FX 5：总滤波扫频",
      detail: "做 DJ 风格的段落过渡神器——拧死高频只留水下闷低频，或切掉低频准备进副歌。",
      knobHint: "X = 截止频率（左切高频 / 右切低频） · Y = 尖锐共振（Resonance）",
    },
    {
      id: "c-fx-comp",
      category: "fx",
      keys: "FX · Compressor 压缩器",
      title: "主发送 FX 6：动态压实",
      detail: "压住过大的峰值同时抬高整体响度，让散乱的鼓点瞬间抱团、拳拳到肉。",
      knobHint: "X = 驱动输入量（Drive） · Y = 响应速度（Speed）",
    },
    {
      id: "c-fx-punch",
      category: "fx",
      keys: "按住 FX + 打击垫 · FX + Group",
      title: "Punch-in FX 2.0 即兴特效 & 分组独奏",
      detail:
        "播放时按住 FX 再拍任意 Pad 可按压触发实时变速/卡带停止/Repeat；按住 FX + A~D 可瞬间独奏某几组。",
    },
    {
      id: "c-sys-enter",
      category: "system",
      keys: "SHIFT + ERASE (SYSTEM)",
      title: "进入系统设置（直接输入 3 位数字 + ENTER）",
      detail: "可用 −/+ 翻看，也能直接按数字键敲代码跳入配置页，按 SHIFT + ENTER 返回上一级。",
    },
    {
      id: "c-sys-100",
      category: "system",
      keys: "100 / 101 / 102",
      title: "系统代码：MIDI 时钟同步模式",
      detail: "100 关闭（默认）、101 仅接收外部时钟（Slave）、102 仅对外输出时钟（Master）。",
    },
    {
      id: "c-sys-110",
      category: "system",
      keys: "110 / 111–126",
      title: "系统代码：MIDI 收发通道",
      detail: "110 接收全部通道/Channel 1 发送；111–126 指定仅收发在 MIDI Channel 1–16。",
    },
    {
      id: "c-sys-301",
      category: "system",
      keys: "301 + ENTER",
      title: "系统代码：开启打击垫力度感应",
      detail: "快速开启真实敲击轻重音（Velocity），轻拍声音小、重拍声音大且更亮。",
    },
  ],
};

const EN_GUIDE: Ep133GuideContent = {
  lessons: [
    {
      id: "l1-beat",
      num: "01",
      title: "Your First Four-on-the-Floor Beat in 1 Minute",
      duration: "1 min",
      summary:
        "From EP-133 Get Started (7.2): build the classic house/pop kick + backbeat snare + eighth hats groove.",
      targetView: "beat",
      hardwareRef: "EP-133: MAIN mode + Group A drum pads",
      steps: [
        "Click 'Load lesson demo' below to populate Pattern Grid cleanly (turn on Browser Audio if no hardware is attached).",
        "Press Space (or Play Pattern) and watch the live orange playhead sweep steps 1.1 to 1.4.",
        "Paint extra hits or ghosts on the hat row using the brushes (x, X, o, .) to hear dynamics change live.",
      ],
      tip: "Beats 1.1.1, 1.2.1, 1.3.1, and 1.4.1 form your four-on-the-floor pulse while beats 2 and 4 hold the snare backbeat.",
      demoPattern: {
        name: "lesson01_four_on_floor",
        text: DEMO_L1_TEXT,
      },
    },
    {
      id: "l2-swing",
      num: "02",
      title: "BPM & Swing: Dialing a Bouncy Boom Bap Pocket",
      duration: "2 min",
      summary:
        "Drop tempo to 90 BPM, raise Swing to 62%, and combine accents (X) + ghost notes (o) for instant human pocket.",
      targetView: "beat",
      hardwareRef: "EP-133: Knob X (BPM) · Knob Y (Swing) · SHIFT + TIMING",
      steps: [
        "Load the Boom Bap demo and listen to the laid-back 62% swing bounce.",
        "Drag black Knob Y up/down on the EP-133 panel to compare 50% (rigid grid) vs 65% (heavy shuffle).",
        "Turn on Keyboard Pads ('Keys') below the unit to trigger 123/QWE/ASD/ZXC live, or arm RECORD to stamp hits into steps!",
      ],
      tip: "Official groove secret: placing soft ghost hits ('o') just before or after main snares brings programmed beats to life.",
      demoPattern: {
        name: "lesson02_boombap_swing",
        text: DEMO_L2_TEXT,
      },
    },
    {
      id: "l3-groups-keys",
      num: "03",
      title: "Groups A–D & KEYS Chromatic Keyboard Mode",
      duration: "2 min",
      summary:
        "Organize instruments the Teenage Engineering way (Drums / Bass / Melody / Loops) and turn 12 pads into a keyboard.",
      targetView: "beat",
      hardwareRef: "EP-133: Group A–D · KEYS mode · −/+ Octave shift",
      steps: [
        "Load the Drum & Bass demo and notice the B. track (MIDI 48) below the drums.",
        "Hover the B. row in StepGrid to watch Group B light up on the EP-133 simulator, then click Group B.",
        "Click KEYS on the left column of EP-133 so all 12 pads label themselves C3–B3 chromatically for melodies & basslines.",
      ],
      tip: "Official TE layout: Group A = Drums, Group B = Bass, Group C = Melodies, Group D = Loops & sampled vocals.",
      demoPattern: {
        name: "lesson03_drum_and_bass",
        text: DEMO_L3_TEXT,
      },
    },
    {
      id: "l4-song-commit",
      num: "04",
      title: "From Loop to Full Song: Commit & Song Timeline",
      duration: "2 min",
      summary:
        "Freeze great ideas into Scenes with Commit (SHIFT + MAIN) and chain variations into intros, verses, and choruses.",
      targetView: "song",
      hardwareRef: "EP-133: SHIFT + MAIN (Commit) · SONG MODE",
      steps: [
        "In Beat view, tap SHIFT then MAIN/COMMIT on the EP-133 panel to save your current pattern as a reusable building block.",
        "Jump to Song view and drag or press + on saved patterns in Song Parts to stack layers inside a vertical Section column.",
        "Chain columns left-to-right for your arrangement, press Song Play, and export standard MIDI or MusicXML.",
      ],
      tip: "Commit acts like an instant musical save point: duplicate your current scene before trying wild breakdowns or drops.",
    },
    {
      id: "l5-sound-fx",
      num: "05",
      title: "Sound Design, Sample Chopping & 6 Master FX",
      duration: "3 min",
      summary:
        "Shape multi-layer synths with Vary ×6, record & auto-chop audio breaks, and master Fader + FX performance controls.",
      targetView: "sounds",
      hardwareRef: "EP-133: SOUND / SAMPLE / CHOP / FADER / Punch-in FX 2.0",
      steps: [
        "Switch to Sounds view and try Design -> Vary ×6 to explore 6 variations of kicks, snares, or synth leads.",
        "Open Sample -> Bounce pattern to capture tight tempo-locked audio and slice drum hits with onsets Chop.",
        "Back in Beat view, click FADER on the EP-133 unit to cycle LEVEL / PITCH / LPF / HPF / →FX targets on the silkscreen.",
      ],
      tip: "Pro performance move: while playing on hardware, hold FX + any pressure pad to fire Punch-in FX 2.0!",
    },
  ],
  workflowNodes: [
    {
      id: "project",
      title: "1. Project (1–9)",
      badge: "9 independent song banks",
      plainExplain:
        "Each Project holds a complete composition. Units ship with Projects 1–5 preloaded and Projects 6–9 empty for your own beats or packs.",
      hardwareCombo: "Hold MAIN + Pads 1–9",
      studioView: "sounds",
      studioNote: "Switch Projects 1–9 in Pad Map or install curated Sound Packs into empty slots.",
    },
    {
      id: "group",
      title: "2. Group (A / B / C / D)",
      badge: "4 groups × 12 pads per project",
      plainExplain:
        "A collection of 12 samples per group: TE recommends A = Drums, B = Bass, C = Melodies, and D = Loops & Samples.",
      hardwareCombo: "Tap A, B, C, or D column buttons",
      studioView: "beat",
      studioNote:
        "Switch banks directly on EP-133; hovering Pattern Grid lanes illuminates matching groups & pads.",
    },
    {
      id: "pattern",
      title: "3. Pattern (1–99)",
      badge: "Up to 99 patterns/group · 99 bars max",
      plainExplain:
        "Sequenced grooves per group. New patterns default to 1 bar (4 beats) and extend up to 99 bars.",
      hardwareCombo: "RECORD + + lengthens · SHIFT + − jumps to 1.1.1",
      studioView: "beat",
      studioNote: "Edited visually in Pattern Grid with instant SVG Music Score and text notation views.",
    },
    {
      id: "scene",
      title: "4. Scene (1–99)",
      badge: "99 arrangement snapshots/project",
      plainExplain:
        "Combines active patterns across Groups A–D into a musical section (intro, verse, drop) without interrupting playback.",
      hardwareCombo: "SHIFT + MAIN (Commit) freezes & duplicates",
      studioView: "song",
      studioNote: "Each vertical column in Song Timeline layers multiple patterns together like a Scene.",
    },
    {
      id: "song",
      title: "5. Song Position (1–99)",
      badge: "99 ordered timeline slots",
      plainExplain:
        "Chains Scenes in sequence so EP-133 plays through your complete arrangement automatically in Song Mode.",
      hardwareCombo: "SONG MODE · −/+ step song positions",
      studioView: "song",
      studioNote:
        "Arrange sections left-to-right in Song Timeline with repeat counts and export to MIDI / MusicXML.",
    },
  ],
  commitCallout: {
    keys: "SHIFT + MAIN (COMMIT)",
    title: "Why Official EP-133 Guides Emphasize Commit",
    body: "Commit snapshots your active grooves as a Scene and immediately starts a fresh variation built on top of it—letting you build full song sections fearlessly while the beat keeps playing.",
  },
  screenIcons: [
    {
      layerId: "modeMain",
      category: "mode",
      label: "MAIN Mode",
      meaning: "Active in main performance & sequencing view showing BAR.BEAT.STEP.",
      howToTrigger: "Press MAIN dual key",
    },
    {
      layerId: "modeSound",
      category: "mode",
      label: "SOUND Mode",
      meaning: "Browsing sample slots 001–999 or editing trim/amp/pitch in Sound Edit.",
      howToTrigger: "SOUND button · SHIFT + SOUND for Edit",
    },
    {
      layerId: "modeTempo",
      category: "mode",
      label: "TEMPO Mode",
      meaning: "Adjusting BPM speed, meter, or tempo matching via X/Y knobs.",
      howToTrigger: "TEMPO button or drag Knob X",
    },
    {
      layerId: "modeSystem",
      category: "mode",
      label: "SYSTEM / SHIFT",
      meaning: "System configuration codes (100–511) on hardware, or latched SHIFT state in Studio.",
      howToTrigger: "SHIFT + ERASE (hardware) · Click SHIFT",
    },
    {
      layerId: "barBadge",
      category: "mode",
      label: "BAR Badge",
      meaning: "Indicates bar length or bar readout on the 7-segment digits.",
      howToTrigger: "MAIN view or RECORD + +",
    },
    {
      layerId: "bpmBadge",
      category: "mode",
      label: "BPM Badge",
      meaning: "Indicates center digits currently show Beats Per Minute (40–240).",
      howToTrigger: "TEMPO button or −/+ tempo nudge",
    },
    {
      layerId: "groupA",
      highlightLayers: ["groupA", "meterA"],
      category: "group",
      label: "Group A + Meter",
      meaning: "Active Drum bank indicator and real-time voice level meter bar.",
      howToTrigger: "Press Group A button",
    },
    {
      layerId: "groupB",
      highlightLayers: ["groupB", "meterB"],
      category: "group",
      label: "Group B + Meter",
      meaning: "Active Bass bank indicator and real-time voice level meter bar.",
      howToTrigger: "Press Group B button",
    },
    {
      layerId: "groupC",
      highlightLayers: ["groupC", "meterC"],
      category: "group",
      label: "Group C + Meter",
      meaning: "Active Melody bank indicator and real-time voice level meter bar.",
      howToTrigger: "Press Group C button",
    },
    {
      layerId: "groupD",
      highlightLayers: ["groupD", "meterD"],
      category: "group",
      label: "Group D + Meter",
      meaning: "Active Loops & Samples bank indicator and voice meter bar.",
      howToTrigger: "Press Group D button",
    },
    {
      layerId: "playIcon",
      category: "transport",
      label: "PLAY Active",
      meaning: "Sequencer transport is currently running.",
      howToTrigger: "PLAY key or Spacebar",
    },
    {
      layerId: "recIcon",
      category: "transport",
      label: "REC Armed",
      meaning: "Live count-in recording or Studio step-write recording is armed.",
      howToTrigger: "Press orange RECORD key",
    },
    {
      layerId: "loopIcon",
      category: "transport",
      label: "LOOP Active",
      meaning: "Pattern or song repeats continuously at loop end.",
      howToTrigger: "Topbar Loop or TEMPO/LOOP key",
    },
    {
      layerId: "metronomeIcon",
      category: "transport",
      label: "Metronome",
      meaning: "Metronome pulse / tempo beat clock active.",
      howToTrigger: "SHIFT + TIMING / playing transport",
    },
    {
      layerId: "swingIcon",
      category: "transport",
      label: "SWING Active",
      meaning: "Swing amount > 50% shifting even steps for human pocket groove.",
      howToTrigger: "Drag Knob Y or StepGrid Swing slider",
    },
    {
      layerId: "keysIcon",
      category: "transport",
      label: "KEYS Mode",
      meaning: "All 12 pads mapped across a chromatic musical keyboard scale.",
      howToTrigger: "Click KEYS button",
    },
    {
      layerId: "faderIcon",
      category: "transport",
      label: "FADER Active",
      meaning: "Vertical slider active or fader automation armed.",
      howToTrigger: "Drag Fader or click FADER target",
    },
    {
      layerId: "fxIcon",
      category: "io",
      label: "FX Send Active",
      meaning: "Master send FX or live Punch-in FX processing active.",
      howToTrigger: "Click FX key or hold FX + Pad",
    },
    {
      layerId: "dialX",
      highlightLayers: ["dialX", "dialY"],
      category: "io",
      label: "X / Y Encoders",
      meaning: "Shows orange X and black Y context knobs are actively editing.",
      howToTrigger: "Drag X or Y knobs vertically",
    },
    {
      layerId: "midiIcon",
      highlightLayers: ["midiIcon", "syncIcon"],
      category: "io",
      label: "MIDI / SYNC",
      meaning: "USB MIDI or TRS Sync link established between Studio and hardware.",
      howToTrigger: "Connect EP-133 over USB-C",
    },
    {
      layerId: "stereoIcon",
      category: "io",
      label: "STEREO Output",
      meaning: "Stereo monitor / WebAudio output active.",
      howToTrigger: "Enable Audio preview or stereo connection",
    },
    {
      layerId: "batteryIcon",
      highlightLayers: ["batteryIcon", "rightMeterTop", "rightMeterMid", "rightMeterBot"],
      category: "io",
      label: "Power & Master Meters",
      meaning: "Power indicator plus right-side master stereo peak meter segments.",
      howToTrigger: "Unit powered on · peaks react live to hits",
    },
  ],
  cheatsheetItems: [
    {
      id: "c-project",
      category: "record",
      keys: "MAIN + 1–9",
      title: "Select Project 1–9",
      detail: "Switch between 9 stored Projects (1–5 factory demos, 6–9 empty).",
    },
    {
      id: "c-commit",
      category: "record",
      keys: "SHIFT + MAIN",
      title: "Commit Scene & Create Variation",
      detail: "Saves current arrangement as a Scene and duplicates it so you can iterate non-destructively.",
    },
    {
      id: "c-liverec",
      category: "record",
      keys: "RECORD → PLAY",
      title: "Live Record with 4-Beat Count-In",
      detail:
        "Tap RECORD then PLAY for a 4-beat count-in and record pads live; tap RECORD to stop recording.",
    },
    {
      id: "c-steprec",
      category: "record",
      keys: "Hold RECORD + Pad",
      title: "Step Write to Current Step",
      detail: "In Studio arm RECORD and hit any pad, or hold RECORD + Pad on hardware to stamp a step.",
    },
    {
      id: "c-extend",
      category: "record",
      keys: "Hold RECORD + +",
      title: "Extend Pattern Bar Length",
      detail: "Doubles/increments pattern bars (up to 99 bars max per pattern).",
    },
    {
      id: "c-step1",
      category: "record",
      keys: "SHIFT + −",
      title: "Jump Back to Step 1.1.1",
      detail: "Immediately returns step sequencer cursor to beat 1 of bar 1.",
    },
    {
      id: "c-sound",
      category: "edit",
      keys: "SHIFT + SOUND",
      title: "6-Page Sound Edit Menu",
      detail: "Access Sound mode (ONE/KEY/LEG), Trim, Amp envelope, Pitch/Time, MIDI, and Mute Groups.",
    },
    {
      id: "c-keys-arp",
      category: "edit",
      keys: "KEYS + −/+ · KEYS + TIMING",
      title: "Octave Shift & OS 2.5 Arpeggiator",
      detail: "Shift chromatic pad octave up/down, or combine KEYS + TIMING for arpeggio patterns.",
    },
    {
      id: "c-fader",
      category: "edit",
      keys: "Hold FADER + Pad",
      title: "Bind Fader Parameter & Record Automation",
      detail: "Match silkscreen legends (LEVEL/PITCH/LPF/HPF/→FX) and record smooth fader sweeps live.",
    },
    {
      id: "c-timing",
      category: "edit",
      keys: "TIMING + X · TIMING + Pad",
      title: "Subdivision & Note Repeat",
      detail: "Select 1/8, 1/8T, 1/16, 1/16T, or 1/32 grid; hold TIMING + Pad for rolled hi-hats.",
    },
    {
      id: "c-chop",
      category: "edit",
      keys: "Hold SAMPLE + Pad / SHIFT + SAMPLE",
      title: "Sample Audio & Auto/Live Chop",
      detail:
        "Sample from built-in mic, Line-in, or USB Audio, then auto-slice or equal-slice across 12 pads.",
    },
    {
      id: "c-erase",
      category: "edit",
      keys: "Hold ERASE + Pad",
      title: "Erase Single Sound Lane",
      detail: "Clears events for that single pad while keeping all other drums intact.",
    },
    {
      id: "c-fx-delay",
      category: "fx",
      keys: "FX · Delay",
      title: "Master Send FX 1: Delay",
      detail: "Tempo-synced echo repetitions fed per group via Fader.",
      knobHint: "X = Delay Length · Y = Feedback repeats",
    },
    {
      id: "c-fx-reverb",
      category: "fx",
      keys: "FX · Reverb",
      title: "Master Send FX 2: Reverb",
      detail: "Adds room ambience from tight studio booth to cathedral tail.",
      knobHint: "X = Room Length · Y = Filter Color (dark/bright)",
    },
    {
      id: "c-fx-dist",
      category: "fx",
      keys: "FX · Distortion",
      title: "Master Send FX 3: Distortion",
      detail: "Warm analog-style clipping & grit for heavy drums or aggressive bass.",
      knobHint: "X = Drive · Y = Resonant Color",
    },
    {
      id: "c-fx-chorus",
      category: "fx",
      keys: "FX · Chorus",
      title: "Master Send FX 4: Chorus",
      detail: "Doubles and modulates signal to thicken chords, keys, and synths.",
      knobHint: "X = Modulation rate · Y = Feedback depth",
    },
    {
      id: "c-fx-filter",
      category: "fx",
      keys: "FX · Filter",
      title: "Master Send FX 5: DJ Filter",
      detail: "Sweeps smoothly between warm lowpass muffled cuts and crisp highpass builds.",
      knobHint: "X = Cutoff (left = lowpass, right = highpass) · Y = Resonance",
    },
    {
      id: "c-fx-comp",
      category: "fx",
      keys: "FX · Compressor",
      title: "Master Send FX 6: Compressor",
      detail: "Punches down transient peaks and raises sustain glue across your mix.",
      knobHint: "X = Drive into compressor · Y = Recovery speed",
    },
    {
      id: "c-fx-punch",
      category: "fx",
      keys: "Hold FX + Pad · FX + Group",
      title: "Punch-in FX 2.0™ & Group Solo",
      detail:
        "Hold FX + Pads during playback for pressure-sensitive performance glitches; hold FX + A–D to solo groups.",
    },
    {
      id: "c-sys-enter",
      category: "system",
      keys: "SHIFT + ERASE (SYSTEM)",
      title: "System Settings Menu (Type 3-Digit Code + ENTER)",
      detail: "Browse with −/+ or jump directly by punching a 3-digit system code and ENTER.",
    },
    {
      id: "c-sys-100",
      category: "system",
      keys: "100 / 101 / 102",
      title: "System Code: MIDI Clock Sync",
      detail: "100 = Off (default), 101 = Receive clock only, 102 = Send clock out.",
    },
    {
      id: "c-sys-110",
      category: "system",
      keys: "110 / 111–126",
      title: "System Code: MIDI Channel Routing",
      detail: "110 = Receive all / send Ch 1; 111–126 = Lock send & receive to MIDI Channel 1–16.",
    },
    {
      id: "c-sys-301",
      category: "system",
      keys: "301 + ENTER",
      title: "System Code: Pad Velocity On",
      detail: "Enables dynamic velocity sensitivity based on how hard pads are struck.",
    },
  ],
};

export function getGuideContent(locale: LocaleId): Ep133GuideContent {
  return locale === "zh-CN" ? ZH_CN_GUIDE : EN_GUIDE;
}
