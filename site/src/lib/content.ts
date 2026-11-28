export type Locale = "zh-CN" | "en";

export interface SiteCopy {
  nav: {
    sync: string;
    showcase: string;
    modes: string;
    install: string;
    github: string;
  };
  hero: {
    badge: string;
    titleTop: string;
    titleAccent: string;
    subtitle: string;
    ctaPrimary: string;
    ctaSecondary: string;
    agentSupport: string;
    stats: ReadonlyArray<{ k: string; v: string }>;
  };
  sim: {
    hint: string;
    kbdLabel: string;
    kbdOn: string;
    play: string;
    stop: string;
    swing: string;
    presets: ReadonlyArray<{ id: string; label: string; bpm: number; swing: number }>;
    agentTraceLabel: string;
    sentTag: string;
  };
  sync: {
    eyebrow: string;
    title: string;
    desc: string;
    nodes: ReadonlyArray<{ tag: string; title: string; body: string; chips: readonly string[] }>;
    highlights: ReadonlyArray<{ badge: string; title: string; body: string }>;
  };
  showcase: {
    eyebrow: string;
    title: string;
    desc: string;
    tabs: ReadonlyArray<{
      id: string;
      label: string;
      title: string;
      caption: string;
      src: string;
      alt: string;
    }>;
  };
  modes: {
    eyebrow: string;
    title: string;
    desc: string;
    cards: ReadonlyArray<{ tag: string; title: string; body: string }>;
  };
  setup: {
    eyebrow: string;
    title: string;
    desc: string;
    copied: string;
    copy: string;
    clients: ReadonlyArray<{ id: string; label: string; note: string; code: string }>;
  };
  footer: {
    tagline: string;
    credits: string;
    trademark: string;
  };
}

export const SITE_COPY: Record<Locale, SiteCopy> = {
  "zh-CN": {
    nav: {
      sync: "真机互通",
      showcase: "工作台预览",
      modes: "特色模式",
      install: "1 分钟接入",
      github: "GitHub",
    },
    hero: {
      badge: "EP-133 STUDIO · ANY AI AGENT × K.O. II",
      titleTop: "让任意 AI Agent",
      titleAccent: "直接协同你的 EP-133 K.O. II",
      subtitle:
        "开源的 EP-133 K.O. II 真机编排台、1:1 物理仿真器与 MCP 服务器。无论是 Claude Code、Cursor、Antigravity、Codex 还是任何本地/云端 Agent，都能通过严谨的文本音符记号读写鼓点、设计 46.875 kHz 音色、双向实时联动真机硬件。",
      ctaPrimary: "1 分钟接入 Agent",
      ctaSecondary: "打开交互工作台",
      agentSupport: "支持 Claude Code · Cursor · Antigravity · Windsurf · Codex · 任何 MCP Agent",
      stats: [
        { k: "4 大视图", v: "节拍 / 编曲 / 音色 / 设备" },
        { k: "1:1 面板", v: "全按键活化 + 键盘打鼓" },
        { k: "46.875 kHz", v: "多层合成 & 瞬态切片" },
        { k: "小白 / 专业", v: "中英双语 & 5 节互动课" },
      ],
    },
    sim: {
      hint: "真机面板即时试听 · 点击打击垫或直接播放预置律动",
      kbdLabel: "键盘打鼓",
      kbdOn: "123 / QWE / ASD / ZXC 已启用",
      play: "播放演示",
      stop: "停止",
      swing: "Swing",
      presets: [
        { id: "boombap", label: "Boom Bap 90", bpm: 90, swing: 62 },
        { id: "house", label: "Four-on-Floor 118", bpm: 118, swing: 50 },
        { id: "lofi", label: "Lo-Fi 84", bpm: 84, swing: 58 },
      ],
      agentTraceLabel: "AGENT MCP 调用流",
      sentTag: "已通过 WebAudio 触发（连真机时走 USB-C MIDI）",
    },
    sync: {
      eyebrow: "BIDIRECTIONAL HARDWARE SYNC",
      title: "Agent × 浏览器工作台 × EP-133 三端无缝互通",
      desc: "不依赖特定厂商云端：任意本地或远程 MCP Agent 写好节奏，网页瞬间可视化并驱动硬件，你在物理 EP-133 上拍出的每一次鼓击也会毫秒级回传到电脑监视器。",
      nodes: [
        {
          tag: "01 · ANY AI AGENT",
          title: "任意 MCP Agent 编曲与调音",
          body: "使用简洁的 `@bpm 92 @swing 58` 记号写鼓点、跨段落叠加编曲、做音色设计或瞬态切片，所有出错位置都会精准定位到行列反馈给 Agent 自我修正。",
          chips: ["check_pattern", "play / loop", "design_sound", "chop_source"],
        },
        {
          tag: "02 · EP-133 STUDIO WEB",
          title: "1:1 真机面板 & 极简步进工作台",
          body: "45px 单行顶栏配 4 大视图。软件发出的音符在模拟器上亮信号橙（#f15a22），键盘也能用 123/QWE/ASD/ZXC 直接打鼓写入格子。",
          chips: ["1:1 EP-133", "Grid / Score / Text", "66 图标图鉴", "MIDI / MusicXML"],
        },
        {
          tag: "03 · EP-133 HARDWARE",
          title: "USB-C 真机 MIDI + 实时音频回传",
          body: "按小节边界无缝切换新循环（音乐从不中断）；物理拍垫在界面亮青蓝（#5394b5），OS 2.5+ 还可通过 USB-C 直接在网页拉起实时频谱表与全机备份。",
          chips: ["USB MIDI I/O", "小节无缝切换", "SysEx 999 槽位", "全机安全备份"],
        },
      ],
      highlights: [
        {
          badge: "无感切段",
          title: "小节边界无缝热切换（Live Loop Edit）",
          body: "Agent 或你在网格上修改了任何一拍，新节奏会在当前小节播完的瞬间丝滑顶替上一段——做现场即兴实验时律动永不卡顿。",
        },
        {
          badge: "离线可用",
          title: "没带真机也能靠 WebAudio 合成器写歌",
          body: "在飞机上或咖啡馆切换至「浏览器模拟器」模式，照样可用合成鼓与 Bass 试听全套节奏、打谱导出 MIDI / MusicXML。",
        },
      ],
    },
    showcase: {
      eyebrow: "INTERACTIVE STUDIO WORKBENCH",
      title: "不用安装软件，直接在首页把玩完整 4 视图前端工作台",
      desc: "按 1:1 真机质感复刻步进音序器、Song 多轨时间线、46.875 kHz 实时合成实验室与官方 Super Segment 屏幕图鉴——并与上方 EP-133 面板毫秒级同步。",
      tabs: [
        {
          id: "overview",
          label: "Beat 主工作台",
          title: "45px 单行顶栏 + 全按键活化真机 + 步进音序器",
          caption: "闲置 USB 频谱默认收起、1–9 精细力度与 MIDI/XML 导出收拢于紧凑菜单，音轨悬停与真机打击垫双向高亮。",
          src: "/screenshots/overview.png",
          alt: "KOII Studio Beat 工作台：1:1 EP-133 模拟器、步进音序器与单行顶部工具栏",
        },
        {
          id: "guide",
          label: "教程 & 66 图标图鉴",
          title: "内置 5 节新手实战课 + 官方 Super Segment 屏幕图鉴",
          caption: "鼠标悬停或点击任意词条，上方黑底官方段码屏即刻点亮对应发光区域；一键加载 Boom Bap / 4/4 拍示例即刻试听。",
          src: "/screenshots/guide-atlas.png",
          alt: "KOII Studio 互动教程抽屉与 EP-133 Super Segment 66 图标互动图鉴",
        },
        {
          id: "sounds",
          label: "Sounds 音色设计台",
          title: "46.875 kHz 多层合成器、录音切片（Chop）与整套鼓组生成",
          caption: "支持模拟/FM/弹拨/物理建模/噪声与采样混合层、Vary ×6 随机灵感、Morph 融合、OS 2.5 自动瞬态切片与真机工程包安装。",
          src: "/screenshots/sounds.png",
          alt: "KOII Studio Sounds 音色工作台与打击垫映射界面",
        },
        {
          id: "song",
          label: "Song 编曲时间线",
          title: "横向段落排列 × 纵向声部叠加 + 一键导出 MIDI / 乐谱",
          caption: "拖拽或点击即可把不同 Pattern 叠进同一个 Scene 竖列，支持文字表达式联动编排与一键导出 DAW 标准 MIDI / MusicXML。",
          src: "/screenshots/song.png",
          alt: "KOII Studio Song 编曲时间线与多轨导出界面",
        },
      ],
    },
    modes: {
      eyebrow: "BUILT FOR BOTH BEGINNERS & PRODUCERS",
      title: "一套硬件底座，照顾零基础小白也尊重资深制作人",
      desc: "基于 Teenage Engineering 官方手册深度打磨的交互细节：",
      cards: [
        {
          tag: "MODE 01 · 新手模式",
          title: "悬停按键百科 + 术语小气泡 + 5 节闯关课",
          body: "按需浮现的真机按键说明，把 `Commit`、`Swing`、`ADSR`、`One-Shot/Key/Legato` 翻译成大白话并标注真机组合键。",
        },
        {
          tag: "MODE 02 · 专业模式",
          title: "一键隐藏全部提示，零噪音极简工作区",
          body: "熟悉 EP-133 后点击顶栏「新手 / 专业」切换开关，导览条、? 气泡与按键百科全部隐身，只留纯粹的高密度网格与波形。",
        },
        {
          tag: "ENGINE · 音频安全",
          title: "46,875 Hz 原生采样率 + 写入前自动全机备份",
          body: "通过逆向 EP-133 私有 USB SysEx 协议，强制全机备份后才允许上传自定义采样，只改自己上传过的槽位并核对校验和。",
        },
        {
          tag: "OPEN · 多语言 & MCP",
          title: "强类型中英双语（易于扩展更多语种）+ 全套 MCP 工具",
          body: "内置超过 35 个 MCP 工具，任何兼容 MCP 的 AI Agent 都可直接连接操作；源码完全开源（MIT 协议）。",
        },
      ],
    },
    setup: {
      eyebrow: "QUICK START · OPEN SOURCE (MIT)",
      title: "1 分钟克隆启动，接入你手边的任何 AI Agent",
      desc: "需要 Python 3.9–3.12（Node.js 仅用于构建前端开发）；无硬件也可直接使用内置合成器。",
      copied: "已复制",
      copy: "复制配置",
      clients: [
        {
          id: "install",
          label: "1. 克隆并安装服务",
          note: "在本地拉取独立开源仓库并安装 Python MCP 后端（新版 React 前端已编译随库发布）：",
          code: `git clone https://github.com/Loosand/EP133-studio.git
cd EP133-studio
uv venv --python 3.12 .venv
uv pip install -r requirements.txt`,
        },
        {
          id: "mcp-json",
          label: "2. 接入任意 MCP Agent (JSON)",
          note: "适用于 Antigravity / Cursor / Windsurf / Claude Desktop / 任意 MCP 客户端配置：",
          code: `{
  "mcpServers": {
    "ep133-studio": {
      "command": "/ABSOLUTE/PATH/TO/EP133-studio/.venv/bin/python",
      "args": ["/ABSOLUTE/PATH/TO/EP133-studio/koii_studio_server.py"]
    }
  }
}`,
        },
        {
          id: "claude-code",
          label: "3. Claude Code / CLI 一行命令",
          note: "或者在终端通过一条命令直接注册 MCP Server：",
          code: `claude mcp add ep133-studio -- /ABSOLUTE/PATH/TO/EP133-studio/.venv/bin/python /ABSOLUTE/PATH/TO/EP133-studio/koii_studio_server.py`,
        },
        {
          id: "standalone",
          label: "4. 不开 Agent 独立使用网页",
          note: "直接启动本地 Visualiser，浏览器自动打开交互真机工作台：",
          code: `.venv/bin/python -m koii_studio.visualiser`,
        },
      ],
    },
    footer: {
      tagline: "让任意 AI Agent 与 Teenage Engineering EP-133 K.O. II 并肩做音乐。",
      credits: "MIT 开源协议 · 上游致谢 benjaminr/mcp-koii 与 kmorrill/ep-series-sysex",
      trademark: "EP-133 Studio 为独立开源伴侣项目，与 Teenage Engineering AB 无隶属或背书关系；EP-133 与 K.O. II 为其注册商标。",
    },
  },
  en: {
    nav: {
      sync: "Hardware Sync",
      showcase: "Workbench",
      modes: "Modes",
      install: "1-Min Setup",
      github: "GitHub",
    },
    hero: {
      badge: "EP-133 STUDIO · ANY AI AGENT × K.O. II",
      titleTop: "Connect Any AI Agent",
      titleAccent: "Directly to Your EP-133 K.O. II",
      subtitle:
        "An open-source EP-133 K.O. II MCP server, 1:1 hardware simulator, 46.875 kHz sound designer, and bilingual workbench. Works with Claude Code, Cursor, Antigravity, Codex, or any MCP-compatible AI agent—or standalone in your browser.",
      ctaPrimary: "1-Min Agent Setup",
      ctaSecondary: "Open Live Workbench",
      agentSupport: "Works with Claude Code · Cursor · Antigravity · Windsurf · Codex · Any MCP Agent",
      stats: [
        { k: "4 Views", v: "Beat / Song / Sounds / Device" },
        { k: "1:1 Hardware", v: "All Keys Active + QWERTY Pads" },
        { k: "46.875 kHz", v: "Multi-layer Synth & Chopper" },
        { k: "Guide / Pro", v: "EN/zh-CN + 5 Playable Lessons" },
      ],
    },
    sim: {
      hint: "Live WebAudio EP-133 Demo · Click pads or play presets right here",
      kbdLabel: "QWERTY",
      kbdOn: "123 / QWE / ASD / ZXC Active",
      play: "Play Demo",
      stop: "Stop",
      swing: "Swing",
      presets: [
        { id: "boombap", label: "Boom Bap 90", bpm: 90, swing: 62 },
        { id: "house", label: "Four-on-Floor 118", bpm: 118, swing: 50 },
        { id: "lofi", label: "Lo-Fi 84", bpm: 84, swing: 58 },
      ],
      agentTraceLabel: "LIVE AGENT MCP FEED",
      sentTag: "Triggered in WebAudio (USB-C MIDI when connected locally)",
    },
    sync: {
      eyebrow: "BIDIRECTIONAL HARDWARE SYNC",
      title: "Agent × Studio Workbench × Physical EP-133 in Lockstep",
      desc: "Not tied to any single cloud vendor: any local or remote MCP agent writes rhythms and designs sounds while you watch live on the 1:1 surface—or jam directly on hardware with instant feedback.",
      nodes: [
        {
          tag: "01 · ANY AI AGENT",
          title: "Compose & Shape Sounds via MCP",
          body: "Your AI agent authors strict notation (`@bpm 92 @swing 58`), layers multi-part arrangements, designs custom synths, and chops loops—receiving line/column errors when checking.",
          chips: ["check_pattern", "play / loop", "design_sound", "chop_source"],
        },
        {
          tag: "02 · EP-133 STUDIO WEB",
          title: "1:1 Tactile Unit & Step Sequencer",
          body: "Clean 45px single-row shell across 4 views. Agent & browser hits flash TE orange (#f15a22), QWERTY keys trigger pads directly, and Step Grid / Score / Text stay synchronized.",
          chips: ["1:1 EP-133", "Grid / Score / Text", "66-Icon Atlas", "MIDI / MusicXML"],
        },
        {
          tag: "03 · EP-133 HARDWARE",
          title: "USB-C MIDI + Live Audio Return",
          body: "Pattern edits swap cleanly on bar boundaries without stopping the groove. Physical pad taps light hardware blue (#5394b5), while OS 2.5+ streams live USB-C audio & safe backups.",
          chips: ["USB MIDI I/O", "Bar-Boundary Switch", "999 Sample Slots", "Checksum Backups"],
        },
      ],
      highlights: [
        {
          badge: "SEAMLESS",
          title: "Zero-Interruption Bar-Boundary Handoff",
          body: "Iterate with your agent while the beat loops: every updated pass swaps seamlessly at beat 1 of the next bar.",
        },
        {
          badge: "OFFLINE READY",
          title: "Full WebAudio Drum & Bass Synth Fallback",
          body: "Travel light without your EP-133 hardware—switch to Browser Simulator to audition grooves, browse lessons, and export MIDI / MusicXML.",
        },
      ],
    },
    showcase: {
      eyebrow: "INTERACTIVE STUDIO WORKBENCH",
      title: "Play the Full 4-View Studio Bench Right Here in Your Browser",
      desc: "An interactive frontend replica of Beat Sequencer + AI MCP Console, Song Multi-Lane Arranger, 46.875 kHz Synth Lab, and Official Super Segment Icon Atlas—synced live with the 1:1 EP-133 unit above.",
      tabs: [
        {
          id: "overview",
          label: "Beat Workbench",
          title: "45px Single-Row Header + Active Hardware Unit + Step Sequencer",
          caption:
            "Idle USB meter stays collapsed, 1–9 velocities and MIDI/XML export tuck into clean menus, and hovering tracks illuminates matching hardware pads.",
          src: "/screenshots/overview.png",
          alt: "KOII Studio Beat view showing 1:1 EP-133 hardware unit and clean Step Grid",
        },
        {
          id: "guide",
          label: "Lessons & 66-Icon Atlas",
          title: "5 Playable Beginner Lessons + Interactive Super Segment Atlas",
          caption:
            "Click or hover any display icon chip to light that exact segment on the authentic EP-133 SVG screen, or load playable Boom Bap / 4-on-floor demos in one click.",
          src: "/screenshots/guide-atlas.png",
          alt: "KOII Studio interactive lessons drawer and Super Segment 66-icon atlas",
        },
        {
          id: "sounds",
          label: "Sound Designer",
          title: "46.875 kHz Multi-Layer Synth, Auto-Chop & 12-Pad Kit Maker",
          caption:
            "Layer analog, FM, pluck, modal, metal, noise, and sample engines, run Vary ×6 with locks, morph designs, slice via onsets, and install Project packs.",
          src: "/screenshots/sounds.png",
          alt: "KOII Studio Sound Designer and Pad Map view",
        },
        {
          id: "song",
          label: "Song Arranger",
          title: "Column Sections × Stacked Pattern Lanes + MIDI / MusicXML Export",
          caption:
            "Drag or append patterns into vertical sections, layer instruments cleanly, sync with text expressions, and export standard .mid or printable MusicXML.",
          src: "/screenshots/song.png",
          alt: "KOII Studio Song timeline arranger and export view",
        },
      ],
    },
    modes: {
      eyebrow: "BEGINNER FRIENDLY × PRO PRECISION",
      title: "One Bench for First-Day Explorers and Hardware Veterans",
      desc: "Refined against the official Teenage Engineering EP-133 documentation:",
      cards: [
        {
          tag: "MODE 01 · GUIDE MODE",
          title: "On-Demand Hardware Key Guide + 5 Interactive Lessons",
          body: "Hover any key on the simulated EP-133 to inspect its official role & combos, click ? badges for plain explanations, or step through hands-on lessons.",
        },
        {
          tag: "MODE 02 · PRO MODE",
          title: "One Toggle to Hide Every Hint for Pure Production",
          body: "Flip Guide → Pro in the top bar and all banners, tooltips, and inspectors vanish immediately—leaving a razor-sharp hardware workspace.",
        },
        {
          tag: "SAFE · HARDWARE PROTOCOL",
          title: "46,875 Hz Native Sample Engine & Mandatory Backup Guards",
          body: "Uses the reverse-engineered USB SysEx protocol responsibly: requires full device backup before uploads and checksum-verifies every slot write.",
        },
        {
          tag: "OPEN · 35+ MCP TOOLS",
          title: "Bilingual (EN / zh-CN) + Model-Agnostic MCP Tools",
          body: "Works cleanly with any MCP-speaking coding or creative AI agent over local stdio, licensed freely under MIT.",
        },
      ],
    },
    setup: {
      eyebrow: "QUICK START · OPEN SOURCE (MIT)",
      title: "Clone & Connect to Any MCP Agent in 60 Seconds",
      desc: "Requires Python 3.9–3.12 (compiled React frontend is bundled out of the box; EP-133 hardware optional).",
      copied: "Copied",
      copy: "Copy",
      clients: [
        {
          id: "install",
          label: "1. Clone & Install",
          note: "Set up a Python virtualenv with all MIDI & synthesis dependencies:",
          code: `git clone https://github.com/Loosand/EP133-studio.git
cd EP133-studio
uv venv --python 3.12 .venv
uv pip install -r requirements.txt`,
        },
        {
          id: "mcp-json",
          label: "2. Any MCP Agent (JSON)",
          note: "Add to Cursor, Antigravity, Windsurf, or Claude Desktop MCP config:",
          code: `{
  "mcpServers": {
    "ep133-studio": {
      "command": "/ABSOLUTE/PATH/TO/EP133-studio/.venv/bin/python",
      "args": ["/ABSOLUTE/PATH/TO/EP133-studio/koii_studio_server.py"]
    }
  }
}`,
        },
        {
          id: "claude-code",
          label: "3. Claude Code CLI",
          note: "Register in one terminal command:",
          code: `claude mcp add ep133-studio -- /ABSOLUTE/PATH/TO/EP133-studio/.venv/bin/python /ABSOLUTE/PATH/TO/EP133-studio/koii_studio_server.py`,
        },
        {
          id: "standalone",
          label: "4. Standalone Browser Studio",
          note: "Launch the local workbench directly without an AI client:",
          code: `.venv/bin/python -m koii_studio.visualiser`,
        },
      ],
    },
    footer: {
      tagline: "Make beats, songs, and custom instruments on EP-133 K.O. II with any AI Agent.",
      credits: "MIT License · Based on benjaminr/mcp-koii & kmorrill/ep-series-sysex",
      trademark:
        "EP-133 Studio is an independent open-source companion project, not affiliated with or endorsed by Teenage Engineering AB. EP-133 and K.O. II are trademarks of Teenage Engineering.",
    },
  },
};
