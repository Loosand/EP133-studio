export interface DemoTrack {
  id: string;
  name: string;
  pad: string;
  role: string;
  note?: number;
  symbols: string[];
}

export interface DemoPreset {
  id: string;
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
    name: "boom_bap_90",
    label: "Boom Bap 90",
    bpm: 90,
    swing: 62,
    agentPromptZh: "帮我写一段 90 BPM 复古 Boom Bap，Swing 62%，加一点鬼音军鼓",
    agentPromptEn: "Write a 90 BPM dusty Boom Bap groove with 62% swing and ghost snares",
    mcpCalls: [
      'check_pattern(text="@bpm 90 @swing 62 ...") -> 0 issues',
      'save_pattern(name="boom_bap_90") -> saved (1 bar)',
      'play(what="pattern", loop=True) -> live on bar 1',
    ],
    tracks: [
      {
        id: "kick",
        name: "kick",
        pad: "A.",
        role: "kick",
        note: 36,
        symbols: ["X", ".", ".", "o", ".", ".", "x", ".", "x", ".", ".", ".", ".", ".", "o", "."],
      },
      {
        id: "snare",
        name: "snare",
        pad: "A1",
        role: "snare",
        note: 39,
        symbols: [".", ".", ".", ".", "X", ".", ".", "o", ".", ".", ".", ".", "X", ".", ".", "o"],
      },
      {
        id: "hat",
        name: "hat",
        pad: "A5",
        role: "hat",
        note: 43,
        symbols: ["x", ".", "x", ".", "x", ".", "x", ".", "x", ".", "x", ".", "x", ".", "o", "."],
      },
      {
        id: "openhat",
        name: "openhat",
        pad: "A6",
        role: "openhat",
        note: 44,
        symbols: [".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", ".", "x", "."],
      },
      {
        id: "sub808",
        name: "808 sub",
        pad: "A0",
        role: "bass",
        note: 36,
        symbols: ["X", ".", ".", ".", ".", ".", "x", ".", ".", ".", "o", ".", ".", ".", ".", "."],
      },
    ],
  },
  {
    id: "house",
    name: "four_floor_118",
    label: "Four-on-Floor 118",
    bpm: 118,
    swing: 50,
    agentPromptZh: "写一个 118 BPM Classic House 四四拍，反拍开镲带律动 Bass",
    agentPromptEn: "Build a 118 BPM Classic House four-on-the-floor beat with offbeat open hats",
    mcpCalls: [
      'check_pattern(text="@bpm 118 @swing 50 ...") -> 0 issues',
      'save_pattern(name="four_floor_118") -> saved (1 bar)',
      'play(what="pattern", loop=True) -> swapped on bar',
    ],
    tracks: [
      {
        id: "kick",
        name: "kick",
        pad: "A.",
        role: "kick",
        note: 36,
        symbols: ["X", ".", ".", ".", "X", ".", ".", ".", "X", ".", ".", ".", "X", ".", ".", "."],
      },
      {
        id: "snare",
        name: "clap",
        pad: "A4",
        role: "clap",
        note: 42,
        symbols: [".", ".", ".", ".", "X", ".", ".", ".", ".", ".", ".", ".", "X", ".", ".", "."],
      },
      {
        id: "hat",
        name: "hat",
        pad: "A5",
        role: "hat",
        note: 43,
        symbols: ["o", ".", ".", "o", "o", ".", ".", "o", "o", ".", ".", "o", "o", ".", ".", "o"],
      },
      {
        id: "openhat",
        name: "openhat",
        pad: "A6",
        role: "openhat",
        note: 44,
        symbols: [".", ".", "X", ".", ".", ".", "X", ".", ".", ".", "X", ".", ".", ".", "X", "."],
      },
      {
        id: "sub808",
        name: "808 sub",
        pad: "A0",
        role: "bass",
        note: 38,
        symbols: [".", ".", "x", ".", ".", ".", "x", ".", ".", "o", "x", ".", ".", ".", "x", "o"],
      },
    ],
  },
  {
    id: "lofi",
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
      {
        id: "kick",
        name: "kick",
        pad: "A.",
        role: "kick",
        note: 36,
        symbols: ["x", ".", ".", ".", ".", ".", "x", ".", ".", "o", ".", ".", ".", ".", "x", "."],
      },
      {
        id: "snare",
        name: "rim",
        pad: "A2",
        role: "rim",
        note: 40,
        symbols: [".", ".", ".", ".", "X", ".", ".", ".", ".", ".", ".", ".", "X", ".", ".", "o"],
      },
      {
        id: "hat",
        name: "hat",
        pad: "A5",
        role: "hat",
        note: 43,
        symbols: ["o", ".", "x", ".", "o", ".", "x", ".", "o", ".", "x", ".", "o", ".", "x", "."],
      },
      {
        id: "openhat",
        name: "chord",
        pad: "AEnter",
        role: "keys",
        note: 60,
        symbols: ["X", ".", ".", ".", ".", ".", ".", ".", ".", ".", "x", ".", ".", ".", ".", "."],
      },
      {
        id: "sub808",
        name: "808 sub",
        pad: "A0",
        role: "bass",
        note: 36,
        symbols: ["x", ".", ".", ".", ".", ".", "o", ".", ".", ".", "x", ".", ".", ".", ".", "."],
      },
    ],
  },
  {
    id: "ghostbreak",
    name: "syncopated_96",
    label: "Ghost Break 96",
    bpm: 96,
    swing: 60,
    agentPromptZh: "编一条 96 BPM 切分碎拍，突出重音底鼓与密集高帽鬼音",
    agentPromptEn: "Program a 96 BPM syncopated breakbeat with accented kicks & ghost hats",
    mcpCalls: [
      'check_pattern(text="@bpm 96 @swing 60 ...") -> 0 issues',
      'save_pattern(name="syncopated_96") -> saved (1 bar)',
      'play(what="pattern", loop=True) -> playing @ 96 BPM',
    ],
    tracks: [
      {
        id: "kick",
        name: "kick",
        pad: "A.",
        role: "kick",
        note: 36,
        symbols: ["X", ".", ".", "x", ".", ".", ".", "x", ".", ".", "X", ".", ".", "o", ".", "."],
      },
      {
        id: "snare",
        name: "snare",
        pad: "A1",
        role: "snare",
        note: 39,
        symbols: [".", ".", ".", ".", "X", ".", ".", "o", ".", "o", ".", ".", "X", ".", "o", "."],
      },
      {
        id: "hat",
        name: "hat",
        pad: "A5",
        role: "hat",
        note: 43,
        symbols: ["x", "o", "x", "o", "x", "o", "x", ".", "x", "o", "x", "o", "x", ".", "x", "o"],
      },
      {
        id: "openhat",
        name: "perc",
        pad: "A7",
        role: "perc",
        note: 45,
        symbols: [".", ".", ".", ".", ".", ".", "x", ".", ".", ".", ".", ".", ".", ".", "X", "."],
      },
      {
        id: "sub808",
        name: "808 sub",
        pad: "A0",
        role: "bass",
        note: 36,
        symbols: ["X", ".", ".", ".", ".", ".", ".", "x", ".", ".", "x", ".", ".", ".", ".", "."],
      },
    ],
  },
];

export function clonePresetTracks(preset: DemoPreset): DemoTrack[] {
  return preset.tracks.map((t) => ({ ...t, symbols: [...t.symbols] }));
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
    const label = `${t.name}:`.padEnd(10, " ");
    const bar1 = t.symbols.slice(0, 4).join("");
    const bar2 = t.symbols.slice(4, 8).join("");
    const bar3 = t.symbols.slice(8, 12).join("");
    const bar4 = t.symbols.slice(12, 16).join("");
    return `${label}${bar1}|${bar2}|${bar3}|${bar4}`;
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
