export type Locale = "zh-CN" | "en";

export const OFFICIAL_EP133_URL = "https://teenage.engineering/products/ep-133";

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
    heroHardwareLink: string;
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
  hardware: {
    eyebrow: string;
    title: string;
    body: string;
    cta: string;
    note: string;
  };
  footer: {
    tagline: string;
    credits: string;
    trademark: string;
    officialLink: string;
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
      badge: "100% 免费开源 · 纯网页采样器 & AI MIDI 工作站",
      titleTop: "零下载浏览器里的 EP-133 工作站",
      titleAccent: "做音乐、写游戏、接 AI Agent 一站搞定",
      subtitle:
        "无需实体琴也能体验原汁原味的 1:1 节奏编排；为 Vibe Coding 与游戏开发者提供结构化 MIDI / 无缝循环 WAV / WebAudio SFX 生成导出；有实体 EP-133 时通过浏览器 Web MIDI 一插即连，零环境部署。",
      ctaPrimary: "进入免费 Web Studio",
      ctaSecondary: "本地 MCP 接入教程",
      heroHardwareLink: "体验完想入一台真机？前往 Teenage Engineering 官方产品页",
      agentSupport: "纯网页零下载 · 导出 .WAV / .MID / 游戏 JS 代码 · Chrome Web MIDI 直连真机",
      stats: [
        { k: "纯网页 /studio", v: "零安装全屏工作站 + 本地存档" },
        { k: "游戏 & AI 写曲", v: "Chiptune / SFX + BYOK 对话" },
        { k: "无损导出", v: "无缝循环 .WAV / 标准 .MID" },
        { k: "Web MIDI 直连", v: "有真机插 USB-C 即双向同步" },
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
      eyebrow: "双向硬件同步 · BIDIRECTIONAL SYNC",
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
      eyebrow: "交互工作台 · STUDIO WORKBENCH",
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
      eyebrow: "新手 & 专业模式 · DUAL MODES",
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
      eyebrow: "SETUP",
      title: "接入你的 AI Agent",
      desc: "把下面这段话直接发给你的 Agent，或切换标签查看手动配置。从源码构建需要稳定版 Rust、Node.js 22.12 或更高版本，以及 pnpm。",
      copied: "已复制",
      copy: "复制",
      clients: [
        {
          id: "agent-prompt",
          label: "发给 Agent",
          note: "发给 Claude Code、Cursor、Antigravity、Windsurf 或 Codex，自动完成克隆、装依赖与 MCP 注册。",
          code: `帮我克隆 https://github.com/Loosand/EP133-studio，按 README 编译 React 工作台和 Rust release，把 koii-studio-server 可执行文件注册为名为 "ep133-studio" 的 MCP 服务，然后连接我的 EP-133 并打开本地工作台。`,
        },
        {
          id: "install",
          label: "手动安装",
          note: "克隆仓库并构建。Debian 或 Ubuntu 需要先安装 libasound2-dev 和 pkg-config。",
          code: `git clone https://github.com/Loosand/EP133-studio.git
cd EP133-studio
pnpm --dir web install --frozen-lockfile
pnpm --dir web build
cargo build --release --locked -p koii-studio-server`,
        },
        {
          id: "mcp-json",
          label: "MCP JSON",
          note: "添加到 Cursor / Antigravity / Windsurf / Claude Desktop 的 MCP 配置文件：",
          code: `{
  "mcpServers": {
    "ep133-studio": {
      "command": "/ABSOLUTE/PATH/TO/EP133-studio/target/release/koii-studio-server"
    }
  }
}`,
        },
        {
          id: "claude-code",
          label: "Claude CLI",
          note: "在终端通过一行命令直接注册：",
          code: `claude mcp add ep133-studio -- /ABSOLUTE/PATH/TO/EP133-studio/target/release/koii-studio-server`,
        },
        {
          id: "standalone",
          label: "仅本地网页",
          note: "不接 Agent，直接启动本地工作台：",
          code: `./target/release/koii-studio-server --web`,
        },
      ],
    },
    hardware: {
      eyebrow: "ORIGINAL HARDWARE · 支持原厂硬件",
      title: "喜欢这种节奏手感？支持 Teenage Engineering 原厂实体机",
      body: "网页模拟器适合零门槛尝鲜与快速出灵感，但实体 EP-133 K.O. II 的压感机械按键、金属推子、内置麦克风与 128 MB 便携采样体验无可替代。买回真机后，插上 USB-C 即可直接接入本工具的完整 MCP 编曲与 46.875 kHz 音色设计工作流。",
      cta: "前往 Teenage Engineering 官方购买页",
      note: "独立开源伴侣项目 · 直达原厂官网，无加价 / 非官方代理",
    },
    footer: {
      tagline: "100% 免费开源的浏览器节奏工作站、游戏音效实验室与 AI MIDI 伴侣工具。",
      credits: "MIT 开源协议 · 上游致谢 benjaminr/mcp-koii 与 kmorrill/ep-series-sysex",
      trademark: "EP-133 Studio 为免费、非商业化学习与创意实验开源项目，与 Teenage Engineering AB 无隶属、合作或官方背书关系。",
      officialLink: "Teenage Engineering 官方 EP-133",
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
      badge: "100% FREE OPEN SOURCE · PURE-WEB SAMPLER & AI MIDI STUDIO",
      titleTop: "Zero-Install EP-133 Web Workstation",
      titleAccent: "For Beatmakers, Game Devs & Any AI Agent",
      subtitle:
        "No hardware required: play a responsive 1:1 WebAudio beat & synth studio right in your browser, export seamless .WAV loops, standard .MID & WebAudio SFX snippets for Vibe Coding games—or plug in a real EP-133 over Chrome Web MIDI.",
      ctaPrimary: "Launch Free Web Studio",
      ctaSecondary: "Local MCP Setup",
      heroHardwareLink: "Want the real hardware? View EP-133 at Teenage Engineering",
      agentSupport: "Pure Browser · Seamless .WAV / .MID / Game JS Export · Chrome Web MIDI Sync",
      stats: [
        { k: "Full /studio", v: "Zero-install 100dvh Web DAW" },
        { k: "Game & Vibe Coding", v: "Chiptune, SFX & BYOK AI Copilot" },
        { k: "Direct Exports", v: "Seamless .WAV Loops & .MID" },
        { k: "Web MIDI Ready", v: "Plug USB-C Hardware Anytime" },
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
      eyebrow: "SETUP",
      title: "Connect Your AI Agent",
      desc: "Send the prompt below to your agent, or switch tabs for manual setup. Building from source requires stable Rust, Node.js 22.12 or later, and pnpm.",
      copied: "Copied",
      copy: "Copy",
      clients: [
        {
          id: "agent-prompt",
          label: "Agent Prompt",
          note: "Paste into Claude Code, Cursor, Antigravity, Windsurf, or Codex to clone, install dependencies, and register MCP automatically.",
          code: `Clone https://github.com/Loosand/EP133-studio, follow the README to build the React workbench and Rust release, register the koii-studio-server executable as the "ep133-studio" MCP server, connect to my EP-133 over USB MIDI, and open the visualiser.`,
        },
        {
          id: "install",
          label: "Manual",
          note: "Clone and build the project. On Debian or Ubuntu, install libasound2-dev and pkg-config first.",
          code: `git clone https://github.com/Loosand/EP133-studio.git
cd EP133-studio
pnpm --dir web install --frozen-lockfile
pnpm --dir web build
cargo build --release --locked -p koii-studio-server`,
        },
        {
          id: "mcp-json",
          label: "MCP JSON",
          note: "Add to Cursor, Antigravity, Windsurf, or Claude Desktop MCP config:",
          code: `{
  "mcpServers": {
    "ep133-studio": {
      "command": "/ABSOLUTE/PATH/TO/EP133-studio/target/release/koii-studio-server"
    }
  }
}`,
        },
        {
          id: "claude-code",
          label: "Claude CLI",
          note: "Register in one terminal command:",
          code: `claude mcp add ep133-studio -- /ABSOLUTE/PATH/TO/EP133-studio/target/release/koii-studio-server`,
        },
        {
          id: "standalone",
          label: "Web Only",
          note: "Launch the local workbench directly without an AI client:",
          code: `./target/release/koii-studio-server --web`,
        },
      ],
    },
    hardware: {
      eyebrow: "ORIGINAL HARDWARE",
      title: "Enjoying the workflow? Support the real EP-133 K.O. II",
      body: "The browser studio is built for instant exploration and rapid sketching, while the physical EP-133 K.O. II delivers tactile pressure-sensitive keys, a milled fader, built-in mic, and portable sampling. Plug it in via USB-C anytime to unlock the full MCP hardware workflow.",
      cta: "Official EP-133 Page at Teenage Engineering",
      note: "Independent open-source companion · Direct link to Teenage Engineering's official store",
    },
    footer: {
      tagline: "100% free, open-source browser beat workstation, game SFX lab & AI MIDI companion.",
      credits: "MIT License · Based on benjaminr/mcp-koii & kmorrill/ep-series-sysex",
      trademark:
        "EP-133 Studio is an independent, free, educational open-source project and is not affiliated with or endorsed by Teenage Engineering AB.",
      officialLink: "Official EP-133 Hardware",
    },
  },
};
