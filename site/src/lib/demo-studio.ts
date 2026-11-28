export interface DemoTrack {
  id: string;
  name: string;
  pad: string;
  role: string;
  note?: number;
  muted?: boolean;
  solo?: boolean;
  symbols: string[];
}

export interface DemoPreset {
  id: string;
  category: "beat" | "game";
  name: string;
  label: string;
  bpm: number;
  swing: number;
  tracks: DemoTrack[];
  agentPromptZh: string;
  agentPromptEn: string;
  mcpCalls: readonly string[];
}

export const DEMO_PRESETS: readonly DemoPreset[] = [
  {
    id: "boombap",
    category: "beat",
    name: "boom_bap_90",
    label: "Boom Bap 90",
    bpm: 90,
    swing: 62,
    agentPromptZh: "帮我写一段 90 BPM 复古 Boom Bap，Swing 62%，加一点鬼音军鼓",
    agentPromptEn: "Write a 90 BPM dusty Boom Bap groove with 62% swing and ghost snares",
    mcpCalls: [
      'check_pattern(text="@bpm 90 @swing 62 ...") -> 0 issues',
      'save_pattern(name="boom_bap_90") -> saved',
      'play(what="pattern", loop=True) -> playing bar 1',
    ],
    tracks: [
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: ["X", ".", ".", "o", ".", ".", "x", ".", "x", ".", ".", ".", ".", ".", "o", "."] },
      { id: "snare", name: "snare", pad: "A1", role: "snare", note: 39, symbols: [".", ".", ".", ".", "X", ".", ".", "o", ".", ".", ".", ".", "X", ".", ".", "o"] },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: ["x", ".", "x", ".", "x", ".", "x", ".", "x", ".", "x", ".", "x", ".", "o", "."] },
      { id: "openhat", name: "openhat", pad: "A6", role: "openhat", note: 44, symbols: [".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", "x", "."] },
      { id: "sub808", name: "808 sub", pad: "A0", role: "bass", note: 36, symbols: ["X", ".", ".", ".", ".", ".", "x", ".", ".", ".", "o", ".", ".", ".", ".", "."] },
    ],
  },
  {
    id: "house",
    category: "beat",
    name: "four_floor_118",
    label: "Four-on-Floor 118",
    bpm: 118,
    swing: 50,
    agentPromptZh: "写一个 118 BPM Classic House 四四拍，反拍开镲带律动 Bass",
    agentPromptEn: "Build a 118 BPM Classic House four-on-the-floor beat with offbeat open hats",
    mcpCalls: [
      'check_pattern(text="@bpm 118 @swing 50 ...") -> 0 issues',
      'save_pattern(name="four_floor_118") -> saved',
      'play(what="pattern", loop=True) -> swapped on bar',
    ],
    tracks: [
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: ["X", ".", ".", ".", "X", ".", ".", ".", "X", ".", ".", ".", "X", ".", ".", "."] },
      { id: "snare", name: "clap", pad: "A4", role: "clap", note: 42, symbols: [".", ".", ".", ".", "X", ".", ".", ".", ".", ".", ".", ".", "X", ".", ".", "."] },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: ["o", ".", ".", "o", "o", ".", ".", "o", "o", ".", ".", "o", "o", ".", ".", "o"] },
      { id: "openhat", name: "openhat", pad: "A6", role: "openhat", note: 44, symbols: [".", ".", "X", ".", ".", ".", "X", ".", ".", ".", "X", ".", ".", ".", "X", "."] },
      { id: "sub808", name: "808 sub", pad: "A0", role: "bass", note: 38, symbols: [".", ".", "x", ".", ".", ".", "x", ".", ".", "o", "x", ".", ".", ".", "x", "o"] },
    ],
  },
  {
    id: "lofi",
    category: "beat",
    name: "lofi_rhodes_84",
    label: "Lo-Fi Rhodes 84",
    bpm: 84,
    swing: 58,
    agentPromptZh: "做一段 84 BPM 深夜 Lo-Fi Rhodes 和弦鼓点，用 Rim 代替军鼓",
    agentPromptEn: "Make an 84 BPM late-night Lo-Fi Rhodes groove using crisp rimshots",
    mcpCalls: [
      'check_pattern(text="@bpm 84 @swing 58 ...") -> 0 issues',
      'set_pad(pad="AEnter", sound="rhodes_C3") -> assigned',
      'play(what="pattern", loop=True) -> playing @ 84 BPM',
    ],
    tracks: [
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: ["x", ".", ".", ".", ".", ".", "x", ".", ".", "o", ".", ".", ".", ".", "x", "."] },
      { id: "snare", name: "rim", pad: "A2", role: "rim", note: 40, symbols: [".", ".", ".", ".", "X", ".", ".", ".", ".", ".", ".", ".", "X", ".", ".", "o"] },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: ["o", ".", "x", ".", "o", ".", "x", ".", "o", ".", "x", ".", "o", ".", "x", "."] },
      { id: "openhat", name: "chord", pad: "AEnter", role: "keys", note: 60, symbols: ["X", ".", ".", ".", ".", ".", ".", ".", ".", ".", "x", ".", ".", ".", ".", "."] },
      { id: "sub808", name: "808 sub", pad: "A0", role: "bass", note: 36, symbols: ["x", ".", ".", ".", ".", ".", "o", ".", ".", ".", "x", ".", ".", ".", ".", "."] },
    ],
  },
  {
    id: "ghostbreak",
    category: "beat",
    name: "syncopated_96",
    label: "Ghost Break 96",
    bpm: 96,
    swing: 60,
    agentPromptZh: "编一条 96 BPM 切分碎拍，突出重音底鼓与密集高帽鬼音",
    agentPromptEn: "Program a 96 BPM syncopated breakbeat with accented kicks & ghost hats",
    mcpCalls: [
      'check_pattern(text="@bpm 96 @swing 60 ...") -> 0 issues',
      'save_pattern(name="syncopated_96") -> saved',
      'play(what="pattern", loop=True) -> playing @ 96 BPM',
    ],
    tracks: [
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: ["X", ".", ".", "x", ".", ".", ".", "x", ".", ".", "X", ".", ".", "o", ".", "."] },
      { id: "snare", name: "snare", pad: "A1", role: "snare", note: 39, symbols: [".", ".", ".", ".", "X", ".", ".", "o", ".", "o", ".", ".", "X", ".", "o", "."] },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: ["x", "o", "x", "o", "x", "o", "x", ".", "x", "o", "x", "o", "x", ".", "x", "o"] },
      { id: "openhat", name: "perc", pad: "A7", role: "perc", note: 45, symbols: [".", ".", ".", ".", ".", ".", "x", ".", ".", ".", ".", ".", ".", ".", "X", "."] },
      { id: "sub808", name: "808 sub", pad: "A0", role: "bass", note: 36, symbols: ["X", ".", ".", ".", ".", ".", ".", "x", ".", ".", "x", ".", ".", ".", ".", "."] },
    ],
  },
  {
    id: "bossbattle",
    category: "game",
    name: "boss_battle_142",
    label: "8-Bit Boss Battle 142",
    bpm: 142,
    swing: 50,
    agentPromptZh: "为像素动作游戏生成 142 BPM 紧张 Boss 战 Chiptune 循环",
    agentPromptEn: "Generate a 142 BPM 8-bit action game boss battle chiptune loop",
    mcpCalls: [
      'check_pattern(text="@bpm 142 chipBass/chipLead...") -> 0 issues',
      'export_wav(seamless=True) -> ready for Godot/Unity',
      'play(what="pattern", loop=True) -> 142 BPM lock',
    ],
    tracks: [
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: ["X", ".", "x", ".", "X", ".", ".", "x", "X", ".", "x", ".", "X", ".", "x", "o"] },
      { id: "snare", name: "snare", pad: "A1", role: "snare", note: 39, symbols: [".", ".", ".", ".", "X", ".", ".", ".", ".", ".", ".", ".", "X", ".", "o", "."] },
      { id: "chipbass", name: "chipBass", pad: "B2", role: "chipBass", note: 40, symbols: ["X", ".", "x", ".", "x", ".", "x", ".", "X", ".", "x", ".", "X", ".", "x", "."] },
      { id: "chiplead", name: "chipLead", pad: "C4", role: "chipLead", note: 67, symbols: ["X", ".", ".", "x", ".", ".", "X", ".", "x", ".", "X", ".", ".", "x", ".", "X"] },
      { id: "laser", name: "laser", pad: "D2", role: "laser", note: 76, symbols: [".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", "X", "."] },
    ],
  },
  {
    id: "cyberpunk",
    category: "game",
    name: "cyber_chase_114",
    label: "Cyberpunk Chase 114",
    bpm: 114,
    swing: 50,
    agentPromptZh: "生成 114 BPM 赛博朋克潜行/追逐游戏底鼓与合成器 Bass 循环",
    agentPromptEn: "Create a 114 BPM driving cyberpunk game chase loop with punchy bass",
    mcpCalls: [
      'check_pattern(text="@bpm 114 driving synth...") -> 0 issues',
      'save_pattern(name="cyber_chase_114") -> saved',
      'play(what="pattern", loop=True) -> playing',
    ],
    tracks: [
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: ["X", ".", ".", ".", "X", ".", ".", ".", "X", ".", ".", ".", "X", ".", "x", "."] },
      { id: "clap", name: "clap", pad: "A4", role: "clap", note: 42, symbols: [".", ".", ".", ".", "X", ".", ".", ".", ".", ".", ".", ".", "X", ".", ".", "."] },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: [".", ".", "x", ".", ".", ".", "x", ".", ".", ".", "x", ".", ".", "o", "X", "o"] },
      { id: "bass", name: "bass", pad: "B.", role: "bass", note: 36, symbols: ["x", "X", "x", "o", "x", "X", "x", "o", "x", "X", "x", "o", "x", "X", "x", "x"] },
      { id: "chiplead", name: "chipLead", pad: "C4", role: "chipLead", note: 64, symbols: ["x", ".", ".", ".", ".", ".", "X", ".", ".", ".", ".", ".", "x", ".", "o", "."] },
    ],
  },
  {
    id: "trap808",
    category: "beat",
    name: "trap_808_140",
    label: "Trap 808 140",
    bpm: 140,
    swing: 52,
    agentPromptZh: "写一段 140 BPM 现代 Trap：快踩镲滚奏 + 重低音 808 + 清脆拍手",
    agentPromptEn: "Write a 140 BPM modern Trap beat with rapid hi-hat rolls and heavy 808s",
    mcpCalls: [
      'check_pattern(text="@bpm 140 @swing 52 ...") -> 0 issues',
      'save_pattern(name="trap_808_140") -> saved',
      'play(what="pattern", loop=True) -> 140 BPM',
    ],
    tracks: [
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: ["X", ".", ".", ".", ".", ".", "X", ".", ".", ".", ".", ".", ".", ".", "x", "."] },
      { id: "clap", name: "clap", pad: "A4", role: "clap", note: 42, symbols: [".", ".", ".", ".", ".", ".", ".", ".", "X", ".", ".", ".", ".", ".", ".", "."] },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: ["x", ".", "x", ".", "x", "o", "x", "x", "x", ".", "x", ".", "X", "o", "x", "o"] },
      { id: "openhat", name: "openhat", pad: "A6", role: "openhat", note: 44, symbols: [".", ".", ".", ".", "x", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", "."] },
      { id: "sub808", name: "808 sub", pad: "A0", role: "bass", note: 36, symbols: ["X", ".", ".", ".", ".", ".", "X", ".", ".", ".", "x", ".", ".", ".", "o", "."] },
    ],
  },
  {
    id: "indierpg",
    category: "game",
    name: "indie_town_96",
    label: "Indie Town 96",
    bpm: 96,
    swing: 54,
    agentPromptZh: "做一段轻快治愈的 96 BPM 独立 RPG 游戏小镇探索 BGM，带金币闪烁音",
    agentPromptEn: "Compose a cozy 96 BPM Indie RPG town exploration loop with coin sparkles",
    mcpCalls: [
      'check_pattern(text="@bpm 96 @swing 54 ...") -> 0 issues',
      'save_pattern(name="indie_town_96") -> saved',
      'play(what="pattern", loop=True) -> cozy town loop',
    ],
    tracks: [
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: ["x", ".", ".", ".", ".", ".", "o", ".", "x", ".", ".", ".", ".", ".", ".", "."] },
      { id: "rim", name: "rim", pad: "A2", role: "rim", note: 40, symbols: [".", ".", ".", ".", "x", ".", ".", ".", ".", ".", ".", ".", "x", ".", "o", "."] },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: ["o", ".", "x", ".", "o", ".", "x", ".", "o", ".", "x", ".", "o", ".", "x", "."] },
      { id: "chord", name: "chord", pad: "AEnter", role: "keys", note: 60, symbols: ["X", ".", ".", ".", ".", ".", ".", ".", ".", ".", "x", ".", ".", ".", ".", "."] },
      { id: "coin", name: "coin", pad: "D8", role: "coin", note: 84, symbols: [".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", "X", "."] },
    ],
  },
];

export function clonePresetTracks(preset: DemoPreset): DemoTrack[] {
  return preset.tracks.map((t) => ({ ...t, muted: false, solo: false, symbols: [...t.symbols] }));
}

export function velocityFromSymbol(symbol: string): number {
  if (symbol === "X") return 127;
  if (symbol === "x") return 100;
  if (symbol === "o") return 50;
  if (/^[1-9]$/.test(symbol)) return Math.round(14 + (Number(symbol) - 1) * 14);
  return 0;
}

export function serializePatternText(bpm: number, swing: number, tracks: readonly DemoTrack[]): string {
  const header = `@bpm ${Math.round(bpm)}\n@swing ${Math.round(swing)}\n@grid 1/16\n`;
  const lines = tracks.map((t) => {
    const label = `${t.name}:`.padEnd(11, " ");
    const bars: string[] = [];
    for (let i = 0; i < t.symbols.length; i += 4) {
      bars.push(t.symbols.slice(i, i + 4).join(""));
    }
    return `${label}${bars.join("|")}`;
  });
  return `${header}\n${lines.join("\n")}`;
}

export interface DemoNoteEvent {
  pad: string;
  role: string;
  note: number;
  velocity: number;
  on: boolean;
  kind: "play" | "press";
  label?: string;
}

type NoteListener = (ev: DemoNoteEvent) => void;
type StepListener = (step: number | null) => void;

class DemoBus {
  private noteListeners = new Set<NoteListener>();
  private stepListeners = new Set<StepListener>();

  onNote(fn: NoteListener): () => void {
    this.noteListeners.add(fn);
    return () => this.noteListeners.delete(fn);
  }

  onStep(fn: StepListener): () => void {
    this.stepListeners.add(fn);
    return () => this.stepListeners.delete(fn);
  }

  emitNote(ev: DemoNoteEvent): void {
    for (const fn of this.noteListeners) fn(ev);
  }

  emitStep(step: number | null): void {
    for (const fn of this.stepListeners) fn(step);
  }
}

export const demoBus = new DemoBus();
