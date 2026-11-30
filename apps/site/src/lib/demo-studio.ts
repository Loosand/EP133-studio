import type { NotationTrack } from "@ep133/core/pattern-parser";

export type DemoTrack = NotationTrack;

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

type MelodicEvent = readonly [step: number, midi: number, durSteps?: number, sym?: string];
type ChordEvent = readonly [step: number, chord: number[], durSteps?: number, sym?: string];

function buildMelodicTrack(opts: {
  id: string;
  name: string;
  pad: string;
  role: string;
  totalSteps: number;
  fallbackNote: number;
  events: readonly MelodicEvent[];
}): DemoTrack {
  const symbols = Array<string>(opts.totalSteps).fill(".");
  const notes = Array<number | null>(opts.totalSteps).fill(null);
  const durations = Array<number | null>(opts.totalSteps).fill(null);
  for (const [step, midi, dur = 2, sym = "x"] of opts.events) {
    if (step >= 0 && step < opts.totalSteps) {
      symbols[step] = sym;
      notes[step] = midi;
      durations[step] = dur;
    }
  }
  return {
    id: opts.id,
    name: opts.name,
    pad: opts.pad,
    role: opts.role,
    note: opts.fallbackNote,
    notes,
    durations,
    symbols,
  };
}

function buildChordTrack(opts: {
  id: string;
  name: string;
  pad: string;
  role: string;
  totalSteps: number;
  events: readonly ChordEvent[];
}): DemoTrack {
  const symbols = Array<string>(opts.totalSteps).fill(".");
  const notes = Array<number | null>(opts.totalSteps).fill(null);
  const durations = Array<number | null>(opts.totalSteps).fill(null);
  const chords = Array<number[] | null>(opts.totalSteps).fill(null);
  for (const [step, chord, dur = 8, sym = "X"] of opts.events) {
    if (step >= 0 && step < opts.totalSteps) {
      symbols[step] = sym;
      notes[step] = chord[0] ?? 60;
      durations[step] = dur;
      chords[step] = [...chord];
    }
  }
  return {
    id: opts.id,
    name: opts.name,
    pad: opts.pad,
    role: opts.role,
    note: opts.events[0]?.[1]?.[0] ?? 60,
    notes,
    durations,
    chords,
    symbols,
  };
}

function repeatBar(bar16: string, bars: number): string[] {
  const clean = bar16.replace(/[\s|]+/g, "").split("");
  const out: string[] = [];
  for (let b = 0; b < bars; b++) {
    for (let i = 0; i < 16; i++) {
      out.push(clean[i] ?? ".");
    }
  }
  return out;
}

function repeatPhrase(phrase: string, times: number): string[] {
  const clean = phrase.replace(/[\s|]+/g, "").split("");
  const out: string[] = [];
  for (let t = 0; t < times; t++) {
    out.push(...clean);
  }
  return out;
}

export const HERO_PRESET_IDS = ["lofi-jazz", "lofi-bossa", "lofi-house"] as const;

export const DEMO_PRESETS: readonly DemoPreset[] = [
  {
    id: "lofi-jazz",
    category: "beat",
    name: "lofi_rainy_jazz_76",
    label: "Rainy Jazz",
    bpm: 76,
    swing: 63,
    agentPromptZh: "76 BPM 雨夜爵士 Lo-Fi：Fmaj9→Em7→Dm9→Cmaj9 温暖电钢、黑胶底噪与懒散 Boom Bap 鼓组",
    agentPromptEn: "76 BPM dusty jazz-hop Lo-Fi with Fmaj9-Em7-Dm9-Cmaj9 Rhodes, vinyl crackle & pocket drums",
    mcpCalls: [
      'check_pattern(bpm=76, swing=63, progression="IVmaj9-iii7-ii9-Imaj9") -> 0 issues',
      'save_pattern(name="lofi_rainy_jazz_76") -> saved (64 steps)',
      'play(what="pattern", loop=True) -> 76 BPM locked',
    ],
    tracks: [
      buildChordTrack({
        id: "keys",
        name: "rhodes",
        pad: "AEnter",
        role: "keys",
        totalSteps: 64,
        events: [
          [0, [53, 57, 60, 64, 67], 10, "x"],
          [12, [53, 57, 60, 64, 67], 4, "o"],
          [16, [52, 55, 59, 62, 67], 10, "x"],
          [28, [52, 55, 59, 62, 67], 4, "o"],
          [32, [50, 53, 57, 60, 64], 10, "x"],
          [44, [55, 59, 62, 64, 69], 4, "o"],
          [48, [48, 52, 55, 59, 62], 12, "x"],
          [60, [48, 52, 57, 62], 4, "o"],
        ],
      }),
      buildMelodicTrack({
        id: "lofiLead",
        name: "tapeBell",
        pad: "C4",
        role: "lofiLead",
        totalSteps: 64,
        fallbackNote: 72,
        events: [
          [4, 76, 4, "o"],
          [10, 74, 3, "o"],
          [14, 72, 3, "3"],
          [20, 71, 4, "o"],
          [26, 69, 3, "3"],
          [30, 67, 3, "o"],
          [36, 69, 3, "o"],
          [40, 72, 3, "o"],
          [44, 76, 4, "x"],
          [50, 74, 4, "o"],
          [56, 72, 6, "3"],
        ],
      }),
      buildMelodicTrack({
        id: "bass",
        name: "subBass",
        pad: "B2",
        role: "bass",
        totalSteps: 64,
        fallbackNote: 41,
        events: [
          [0, 41, 8, "x"],
          [10, 41, 4, "o"],
          [16, 40, 8, "x"],
          [26, 40, 4, "o"],
          [32, 38, 8, "x"],
          [42, 43, 4, "o"],
          [48, 36, 10, "x"],
          [60, 43, 4, "3"],
        ],
      }),
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: repeatPhrase("X...|....|..x.|.o..|X...|..o.|.x..|....", 2) },
      { id: "rim", name: "rim", pad: "A2", role: "rim", note: 40, symbols: repeatBar("....|x...|....|x..o", 4) },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: repeatBar("o.3.|o.3.|o.4.|o.3.", 4) },
      { id: "vinyl", name: "vinyl", pad: "A6", role: "vinyl", note: 44, symbols: repeatPhrase("o..2|....|..2.|....|....|o...|...2|..o.", 2) },
    ],
  },
  {
    id: "lofi-bossa",
    category: "beat",
    name: "lofi_bossa_tape_96",
    label: "Bossa Tape",
    bpm: 96,
    swing: 52,
    agentPromptZh: "96 BPM 磁带 Bossa Nova Lo-Fi：尼龙吉他扫弦、巴西 Clave 边击鼓点与附点贝斯",
    agentPromptEn: "96 BPM tape Bossa Nova Lo-Fi with strummed nylon guitar, Bossa clave rim & cabasa groove",
    mcpCalls: [
      'check_pattern(bpm=96, swing=52, style="bossa-clave") -> 0 issues',
      'save_pattern(name="lofi_bossa_tape_96") -> saved (64 steps)',
      'play(what="pattern", loop=True) -> 96 BPM locked',
    ],
    tracks: [
      buildChordTrack({
        id: "lofiPluck",
        name: "nylonGtr",
        pad: "AEnter",
        role: "lofiPluck",
        totalSteps: 64,
        events: [
          [0, [57, 61, 64, 68], 3, "x"],
          [3, [57, 61, 64, 68], 2, "o"],
          [6, [57, 61, 64, 68], 3, "x"],
          [10, [57, 61, 64, 68], 2, "o"],
          [12, [57, 61, 64, 68], 3, "o"],
          [16, [54, 57, 61, 64], 3, "x"],
          [19, [54, 57, 61, 64], 2, "o"],
          [22, [54, 57, 61, 64], 3, "x"],
          [26, [54, 57, 61, 64], 2, "o"],
          [28, [54, 57, 61, 64], 3, "o"],
          [32, [59, 62, 66, 69, 73], 3, "x"],
          [35, [59, 62, 66, 69, 73], 2, "o"],
          [38, [59, 62, 66, 69, 73], 3, "x"],
          [42, [59, 62, 66, 69, 73], 2, "o"],
          [44, [59, 62, 66, 69, 73], 3, "o"],
          [48, [52, 56, 59, 62, 66], 3, "x"],
          [51, [52, 56, 59, 62, 66], 2, "o"],
          [54, [52, 56, 59, 62, 66], 3, "x"],
          [58, [52, 56, 59, 62, 66], 2, "o"],
          [60, [52, 56, 59, 62, 65], 3, "o"],
        ],
      }),
      buildMelodicTrack({
        id: "lofiLead",
        name: "fluteKeys",
        pad: "C4",
        role: "lofiLead",
        totalSteps: 64,
        fallbackNote: 73,
        events: [
          [2, 76, 3, "o"],
          [6, 73, 4, "x"],
          [12, 71, 3, "o"],
          [18, 73, 3, "o"],
          [22, 69, 4, "o"],
          [28, 68, 3, "3"],
          [34, 71, 3, "o"],
          [38, 74, 4, "x"],
          [44, 73, 3, "o"],
          [50, 71, 3, "o"],
          [54, 68, 4, "o"],
          [60, 71, 4, "3"],
        ],
      }),
      buildMelodicTrack({
        id: "bass",
        name: "bossaBass",
        pad: "B2",
        role: "bass",
        totalSteps: 64,
        fallbackNote: 45,
        events: [
          [0, 45, 3, "x"],
          [3, 40, 1, "3"],
          [4, 40, 3, "o"],
          [7, 45, 1, "3"],
          [8, 45, 3, "x"],
          [11, 40, 1, "3"],
          [12, 40, 3, "o"],
          [16, 42, 3, "x"],
          [19, 37, 1, "3"],
          [20, 37, 3, "o"],
          [23, 42, 1, "3"],
          [24, 42, 3, "x"],
          [27, 37, 1, "3"],
          [28, 37, 3, "o"],
          [32, 47, 3, "x"],
          [35, 42, 1, "3"],
          [36, 42, 3, "o"],
          [39, 47, 1, "3"],
          [40, 47, 3, "x"],
          [43, 42, 1, "3"],
          [44, 42, 3, "o"],
          [48, 40, 3, "x"],
          [51, 35, 1, "3"],
          [52, 35, 3, "o"],
          [55, 40, 1, "3"],
          [56, 40, 3, "x"],
          [59, 35, 1, "3"],
          [60, 35, 3, "o"],
        ],
      }),
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: repeatBar("x..3|x..3|x..3|x..3", 4) },
      { id: "rim", name: "rim", pad: "A2", role: "rim", note: 40, symbols: repeatPhrase("x..x|..x.|..x.|x...|..x.|.x..|x..x|..x.", 2) },
      { id: "shaker", name: "shaker", pad: "A6", role: "shaker", note: 44, symbols: repeatBar("o232|o232|o232|o232", 4) },
    ],
  },
  {
    id: "lofi-house",
    category: "beat",
    name: "lofi_tape_house_118",
    label: "Lo-Fi House",
    bpm: 118,
    swing: 56,
    agentPromptZh: "118 BPM VHS 磁带 Deep House：四拍底鼓、反拍开镲与失谐和弦 Stab 律动",
    agentPromptEn: "118 BPM VHS tape Deep House with 4/4 dusty kick, offbeat open-hat & detuned chord stabs",
    mcpCalls: [
      'check_pattern(bpm=118, swing=56, style="lofi-deep-house") -> 0 issues',
      'save_pattern(name="lofi_tape_house_118") -> saved (64 steps)',
      'play(what="pattern", loop=True) -> 118 BPM locked',
    ],
    tracks: [
      buildChordTrack({
        id: "lofiStab",
        name: "tapeStab",
        pad: "AEnter",
        role: "lofiStab",
        totalSteps: 64,
        events: [
          [0, [53, 56, 60, 63, 67], 3, "x"],
          [6, [53, 56, 60, 63, 67], 2, "o"],
          [12, [53, 56, 60, 63, 67], 2, "x"],
          [16, [49, 53, 56, 60, 63], 3, "x"],
          [22, [49, 53, 56, 60, 63], 2, "o"],
          [28, [49, 53, 56, 60, 63], 2, "o"],
          [30, [49, 53, 56, 60, 63], 2, "x"],
          [32, [46, 49, 53, 56, 60], 3, "x"],
          [38, [46, 49, 53, 56, 60], 2, "o"],
          [44, [46, 49, 53, 56, 60], 2, "x"],
          [48, [48, 51, 55, 58, 62], 3, "x"],
          [54, [48, 51, 55, 58, 62], 2, "o"],
          [58, [48, 51, 55, 58, 62], 2, "o"],
          [62, [48, 51, 55, 58, 62], 2, "x"],
        ],
      }),
      buildMelodicTrack({
        id: "bass",
        name: "houseBass",
        pad: "B2",
        role: "bass",
        totalSteps: 64,
        fallbackNote: 41,
        events: [
          [0, 41, 2, "x"],
          [3, 41, 2, "o"],
          [6, 44, 2, "x"],
          [10, 48, 2, "o"],
          [14, 46, 2, "o"],
          [16, 37, 2, "x"],
          [19, 37, 2, "o"],
          [22, 44, 2, "x"],
          [26, 41, 2, "o"],
          [30, 44, 2, "o"],
          [32, 34, 2, "x"],
          [35, 34, 2, "o"],
          [38, 41, 2, "x"],
          [42, 46, 2, "o"],
          [46, 44, 2, "o"],
          [48, 36, 2, "x"],
          [51, 36, 2, "o"],
          [54, 39, 2, "x"],
          [58, 43, 2, "o"],
          [62, 41, 2, "o"],
        ],
      }),
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: repeatBar("X...|X...|X...|X...", 4) },
      { id: "clap", name: "clap", pad: "A4", role: "clap", note: 42, symbols: repeatBar("....|x...|....|x...", 4) },
      { id: "openhat", name: "openhat", pad: "A6", role: "openhat", note: 44, symbols: repeatBar("..o.|..o.|..o.|..o.", 4) },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: repeatBar("2..2|2..3|2..2|2..3", 4) },
      { id: "shaker", name: "shaker", pad: "A3", role: "shaker", note: 45, symbols: repeatBar("..3.|..2.|..3.|..2.", 4) },
    ],
  },
  {
    id: "tetris",
    category: "game",
    name: "tetris_korobeiniki_144",
    label: "Tetris · Korobeiniki 144",
    bpm: 144,
    swing: 50,
    agentPromptZh: "经典复刻《俄罗斯方块》Korobeiniki 4 小节双声部 8-bit 旋律 + 跳跃八度贝斯",
    agentPromptEn: "Recreate the classic 4-bar Tetris Korobeiniki theme with 8-bit dual leads & octave bass",
    mcpCalls: [
      'check_pattern(bars=4, channels=["chipLead","chipHarmony","chipBass"]) -> 0 issues',
      'save_pattern(name="tetris_korobeiniki_144") -> saved (64 steps)',
      'play(what="pattern", loop=True) -> 144 BPM locked',
    ],
    tracks: [
      buildMelodicTrack({
        id: "chiplead",
        name: "chipLead",
        pad: "C4",
        role: "chipLead",
        totalSteps: 64,
        fallbackNote: 76,
        events: [
          [0, 76, 4, "X"], [4, 71, 2, "x"], [6, 72, 2, "x"], [8, 74, 4, "X"], [12, 72, 2, "x"], [14, 71, 2, "x"],
          [16, 69, 4, "X"], [20, 69, 2, "x"], [22, 72, 2, "x"], [24, 76, 4, "X"], [28, 74, 2, "x"], [30, 72, 2, "x"],
          [32, 71, 6, "X"], [38, 72, 2, "x"], [40, 74, 4, "X"], [44, 76, 4, "X"],
          [48, 72, 4, "X"], [52, 69, 4, "x"], [56, 69, 4, "x"],
        ],
      }),
      buildMelodicTrack({
        id: "chipharmony",
        name: "harmony",
        pad: "C1",
        role: "chipHarmony",
        totalSteps: 64,
        fallbackNote: 71,
        events: [
          [0, 71, 4, "x"], [4, 68, 2, "o"], [6, 69, 2, "o"], [8, 71, 4, "x"], [12, 69, 2, "o"], [14, 68, 2, "o"],
          [16, 64, 4, "x"], [20, 64, 2, "o"], [22, 69, 2, "o"], [24, 72, 4, "x"], [28, 71, 2, "o"], [30, 69, 2, "o"],
          [32, 68, 6, "x"], [38, 69, 2, "o"], [40, 71, 4, "x"], [44, 71, 4, "x"],
          [48, 69, 4, "x"], [52, 64, 4, "o"], [56, 64, 4, "o"],
        ],
      }),
      buildMelodicTrack({
        id: "chipbass",
        name: "chipBass",
        pad: "B2",
        role: "chipBass",
        totalSteps: 64,
        fallbackNote: 40,
        events: [
          [0, 40, 2, "X"], [2, 52, 2, "x"], [4, 40, 2, "x"], [6, 52, 2, "o"], [8, 40, 2, "X"], [10, 52, 2, "x"], [12, 40, 2, "x"], [14, 52, 2, "o"],
          [16, 45, 2, "X"], [18, 57, 2, "x"], [20, 45, 2, "x"], [22, 57, 2, "o"], [24, 45, 2, "X"], [26, 57, 2, "x"], [28, 45, 2, "x"], [30, 57, 2, "o"],
          [32, 44, 2, "X"], [34, 52, 2, "x"], [36, 44, 2, "x"], [38, 52, 2, "o"], [40, 40, 2, "X"], [42, 52, 2, "x"], [44, 44, 2, "x"], [46, 52, 2, "o"],
          [48, 45, 2, "X"], [50, 52, 2, "x"], [52, 45, 2, "x"], [54, 52, 2, "o"], [56, 45, 2, "X"], [58, 47, 2, "x"], [60, 48, 2, "x"], [62, 50, 2, "X"],
        ],
      }),
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: repeatBar("X...|....|X...|....", 4) },
      { id: "snare", name: "snare", pad: "A1", role: "snare", note: 39, symbols: repeatBar("....|X...|....|X..o", 4) },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: repeatBar("..x.|..x.|..x.|..x.", 4) },
    ],
  },
  {
    id: "turkish",
    category: "game",
    name: "turkish_march_arcade_128",
    label: "Arcade · Turkish March 128",
    bpm: 128,
    swing: 50,
    agentPromptZh: "莫扎特《土耳其进行曲》红白机街机风 16 分音符 8-bit 复刻（64 步高速跑动）",
    agentPromptEn: "8-bit arcade arrangement of Mozart's Rondo Alla Turca with rapid 16th-note chiptune runs",
    mcpCalls: [
      'check_pattern(bpm=128, notation="16th chromatic runs") -> 0 issues',
      'save_pattern(name="turkish_march_arcade_128") -> saved',
      'play(what="pattern", loop=True) -> playing bar 1',
    ],
    tracks: [
      buildMelodicTrack({
        id: "chiplead",
        name: "chipLead",
        pad: "C4",
        role: "chipLead",
        totalSteps: 64,
        fallbackNote: 72,
        events: [
          [0, 71, 1, "x"], [1, 69, 1, "x"], [2, 68, 1, "x"], [3, 69, 1, "x"], [4, 72, 4, "X"],
          [8, 74, 1, "x"], [9, 72, 1, "x"], [10, 71, 1, "x"], [11, 72, 1, "x"], [12, 76, 4, "X"],
          [16, 77, 1, "x"], [17, 76, 1, "x"], [18, 75, 1, "x"], [19, 76, 1, "x"],
          [20, 83, 1, "x"], [21, 81, 1, "x"], [22, 80, 1, "x"], [23, 81, 1, "x"],
          [24, 83, 1, "x"], [25, 81, 1, "x"], [26, 80, 1, "x"], [27, 81, 1, "x"], [28, 84, 4, "X"],
          [32, 81, 2, "X"], [34, 84, 2, "x"], [36, 83, 2, "X"], [38, 81, 2, "x"],
          [40, 79, 2, "X"], [42, 81, 2, "x"], [44, 83, 2, "X"], [46, 81, 2, "x"],
          [48, 79, 2, "X"], [50, 81, 2, "x"], [52, 83, 2, "X"], [54, 81, 2, "x"],
          [56, 79, 2, "X"], [58, 78, 2, "x"], [60, 76, 4, "X"],
        ],
      }),
      buildMelodicTrack({
        id: "chipharmony",
        name: "harmony",
        pad: "C1",
        role: "chipHarmony",
        totalSteps: 64,
        fallbackNote: 64,
        events: [
          [4, 69, 3, "x"], [6, 64, 2, "o"], [12, 72, 3, "x"], [14, 69, 2, "o"],
          [20, 69, 4, "o"], [24, 68, 4, "o"], [28, 76, 4, "x"],
          [32, 76, 2, "o"], [36, 79, 2, "o"], [40, 76, 2, "o"], [44, 79, 2, "o"],
          [48, 76, 2, "o"], [52, 79, 2, "o"], [56, 75, 2, "o"], [58, 74, 2, "o"], [60, 71, 4, "x"],
        ],
      }),
      buildMelodicTrack({
        id: "chipbass",
        name: "chipBass",
        pad: "B2",
        role: "chipBass",
        totalSteps: 64,
        fallbackNote: 45,
        events: [
          [4, 45, 2, "X"], [6, 57, 2, "o"], [8, 45, 2, "x"], [10, 57, 2, "o"], [12, 45, 2, "X"], [14, 52, 2, "o"],
          [16, 45, 2, "X"], [18, 57, 2, "o"], [20, 45, 2, "x"], [22, 57, 2, "o"], [24, 40, 2, "X"], [26, 52, 2, "o"], [28, 45, 2, "X"], [30, 57, 2, "o"],
          [32, 45, 2, "X"], [34, 57, 2, "o"], [36, 48, 2, "x"], [38, 60, 2, "o"], [40, 43, 2, "X"], [42, 55, 2, "o"], [44, 43, 2, "x"], [46, 55, 2, "o"],
          [48, 48, 2, "X"], [50, 55, 2, "o"], [52, 47, 2, "x"], [54, 54, 2, "o"], [56, 47, 2, "X"], [58, 54, 2, "o"], [60, 40, 4, "X"],
        ],
      }),
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: repeatBar("X...|....|X...|....", 4) },
      { id: "snare", name: "snare", pad: "A1", role: "snare", note: 39, symbols: repeatBar("....|X...|....|X...", 4) },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: repeatBar("..x.|..x.|..x.|..x.", 4) },
    ],
  },
  {
    id: "gothic",
    category: "game",
    name: "gothic_castle_bach_136",
    label: "Gothic · Bach Castle 136",
    bpm: 136,
    swing: 50,
    agentPromptZh: "恶魔城式 D 小调巴洛克城堡 BGM：16 分音符踏板音主旋律 + 羽管键琴分解和弦 + 疾走贝斯",
    agentPromptEn: "Gothic D-minor baroque castle theme with rapid pedal-point shred, harpsichord arp & galloping bass",
    mcpCalls: [
      'check_pattern(key="D minor", tracks=["chipLead","arp","chipBass"]) -> 0 issues',
      'export_wav(seamless=True) -> 64-step castle loop ready',
      'play(what="pattern", loop=True) -> 136 BPM locked',
    ],
    tracks: [
      buildMelodicTrack({
        id: "chiplead",
        name: "chipLead",
        pad: "C4",
        role: "chipLead",
        totalSteps: 64,
        fallbackNote: 81,
        events: [
          [0, 81, 1, "X"], [1, 79, 1, "x"], [2, 81, 2, "X"], [4, 79, 2, "x"], [6, 77, 2, "x"],
          [8, 76, 2, "x"], [10, 74, 2, "x"], [12, 73, 2, "X"], [14, 74, 2, "x"],
          [16, 81, 1, "X"], [17, 69, 1, "o"], [18, 79, 1, "x"], [19, 69, 1, "o"],
          [20, 77, 1, "x"], [21, 69, 1, "o"], [22, 76, 1, "x"], [23, 69, 1, "o"],
          [24, 77, 1, "X"], [25, 69, 1, "o"], [26, 79, 1, "x"], [27, 69, 1, "o"],
          [28, 76, 1, "x"], [29, 69, 1, "o"], [30, 73, 1, "X"], [31, 69, 1, "o"],
          [32, 74, 2, "X"], [34, 77, 2, "x"], [36, 81, 4, "X"], [40, 82, 2, "X"], [42, 81, 2, "x"], [44, 79, 2, "x"], [46, 77, 2, "x"],
          [48, 79, 2, "X"], [50, 77, 2, "x"], [52, 76, 2, "x"], [54, 74, 2, "x"], [56, 76, 4, "X"], [60, 73, 2, "X"], [62, 76, 2, "x"],
        ],
      }),
      buildMelodicTrack({
        id: "arp",
        name: "harpsichord",
        pad: "C2",
        role: "arp",
        totalSteps: 64,
        fallbackNote: 62,
        events: [
          [0, 62, 2, "x"], [2, 65, 2, "o"], [4, 69, 2, "x"], [6, 65, 2, "o"],
          [8, 61, 2, "x"], [10, 64, 2, "o"], [12, 69, 2, "x"], [14, 64, 2, "o"],
          [16, 62, 2, "x"], [18, 65, 2, "o"], [20, 69, 2, "x"], [22, 65, 2, "o"],
          [24, 61, 2, "x"], [26, 64, 2, "o"], [28, 69, 2, "x"], [30, 64, 2, "o"],
          [32, 62, 2, "x"], [34, 65, 2, "o"], [36, 69, 2, "x"], [38, 65, 2, "o"],
          [40, 58, 2, "x"], [42, 62, 2, "o"], [44, 65, 2, "x"], [46, 62, 2, "o"],
          [48, 55, 2, "x"], [50, 58, 2, "o"], [52, 62, 2, "x"], [54, 58, 2, "o"],
          [56, 57, 2, "x"], [58, 61, 2, "o"], [60, 64, 2, "x"], [62, 69, 2, "o"],
        ],
      }),
      buildMelodicTrack({
        id: "chipbass",
        name: "chipBass",
        pad: "B2",
        role: "chipBass",
        totalSteps: 64,
        fallbackNote: 38,
        events: [
          [0, 38, 2, "X"], [2, 50, 1, "x"], [3, 50, 1, "o"], [4, 38, 2, "X"], [6, 50, 1, "x"], [7, 50, 1, "o"],
          [8, 45, 2, "X"], [10, 57, 1, "x"], [11, 57, 1, "o"], [12, 45, 2, "X"], [14, 57, 1, "x"], [15, 57, 1, "o"],
          [16, 38, 2, "X"], [18, 50, 1, "x"], [19, 50, 1, "o"], [20, 38, 2, "X"], [22, 50, 1, "x"], [23, 50, 1, "o"],
          [24, 45, 2, "X"], [26, 57, 1, "x"], [27, 57, 1, "o"], [28, 45, 2, "X"], [30, 57, 1, "x"], [31, 57, 1, "o"],
          [32, 38, 2, "X"], [34, 50, 1, "x"], [35, 50, 1, "o"], [36, 38, 2, "X"], [38, 50, 1, "x"], [39, 50, 1, "o"],
          [40, 46, 2, "X"], [42, 58, 1, "x"], [43, 58, 1, "o"], [44, 46, 2, "X"], [46, 58, 1, "x"], [47, 58, 1, "o"],
          [48, 43, 2, "X"], [50, 55, 1, "x"], [51, 55, 1, "o"], [52, 43, 2, "X"], [54, 55, 1, "x"], [55, 55, 1, "o"],
          [56, 45, 2, "X"], [58, 57, 2, "x"], [60, 45, 2, "X"], [62, 52, 2, "x"],
        ],
      }),
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: repeatBar("X..x|..x.|X..x|..x.", 4) },
      { id: "snare", name: "snare", pad: "A1", role: "snare", note: 39, symbols: repeatBar("....|X...|....|X..o", 4) },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: repeatBar("x.x.|x.x.|x.x.|x.x.", 4) },
    ],
  },
  {
    id: "canon",
    category: "game",
    name: "rpg_canon_town_92",
    label: "RPG Town · Canon 92",
    bpm: 92,
    swing: 52,
    agentPromptZh: "16-bit 治愈 RPG 城镇配乐：帕赫贝尔 D 大调《卡农》完整 8 和弦进行 + 竖琴分解音",
    agentPromptEn: "Cozy 16-bit RPG town theme built on Pachelbel's Canon 8-chord cycle with harp arpeggios",
    mcpCalls: [
      'check_pattern(chords="D-A-Bm-F#m-G-D-G-A") -> 0 issues',
      'save_pattern(name="rpg_canon_town_92") -> saved',
      'play(what="pattern", loop=True) -> cozy 16-bit loop',
    ],
    tracks: [
      buildMelodicTrack({
        id: "chiplead",
        name: "chipLead",
        pad: "C4",
        role: "chipLead",
        totalSteps: 64,
        fallbackNote: 78,
        events: [
          [0, 78, 4, "X"], [4, 76, 2, "x"], [6, 74, 2, "x"], [8, 76, 4, "X"], [12, 73, 4, "x"],
          [16, 74, 4, "X"], [20, 71, 4, "x"], [24, 69, 4, "x"], [28, 73, 4, "x"],
          [32, 71, 4, "X"], [36, 74, 4, "x"], [40, 69, 4, "x"], [44, 66, 4, "x"],
          [48, 67, 4, "X"], [52, 71, 4, "x"], [56, 69, 4, "X"], [60, 76, 4, "x"],
        ],
      }),
      buildMelodicTrack({
        id: "arp",
        name: "harpArp",
        pad: "C2",
        role: "arp",
        totalSteps: 64,
        fallbackNote: 62,
        events: [
          [0, 62, 2, "x"], [2, 66, 2, "o"], [4, 69, 2, "x"], [6, 74, 2, "o"],
          [8, 61, 2, "x"], [10, 64, 2, "o"], [12, 69, 2, "x"], [14, 73, 2, "o"],
          [16, 59, 2, "x"], [18, 62, 2, "o"], [20, 66, 2, "x"], [22, 71, 2, "o"],
          [24, 57, 2, "x"], [26, 61, 2, "o"], [28, 66, 2, "x"], [30, 69, 2, "o"],
          [32, 55, 2, "x"], [34, 59, 2, "o"], [36, 62, 2, "x"], [38, 67, 2, "o"],
          [40, 57, 2, "x"], [42, 62, 2, "o"], [44, 66, 2, "x"], [46, 69, 2, "o"],
          [48, 55, 2, "x"], [50, 59, 2, "o"], [52, 62, 2, "x"], [54, 67, 2, "o"],
          [56, 57, 2, "x"], [58, 61, 2, "o"], [60, 64, 2, "x"], [62, 69, 2, "o"],
        ],
      }),
      buildChordTrack({
        id: "keys",
        name: "padChord",
        pad: "AEnter",
        role: "keys",
        totalSteps: 64,
        events: [
          [0, [62, 66, 69], 8, "X"],
          [8, [61, 64, 69], 8, "x"],
          [16, [59, 62, 66], 8, "X"],
          [24, [57, 61, 66], 8, "x"],
          [32, [59, 62, 67], 8, "X"],
          [40, [57, 62, 66], 8, "x"],
          [48, [59, 62, 67], 8, "X"],
          [56, [61, 64, 69], 8, "x"],
        ],
      }),
      buildMelodicTrack({
        id: "chipbass",
        name: "chipBass",
        pad: "B2",
        role: "chipBass",
        totalSteps: 64,
        fallbackNote: 50,
        events: [
          [0, 50, 6, "X"], [8, 45, 6, "x"], [16, 47, 6, "X"], [24, 42, 6, "x"],
          [32, 43, 6, "X"], [40, 38, 6, "x"], [48, 43, 6, "X"], [56, 45, 6, "x"],
        ],
      }),
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: repeatBar("x...|....|x...|..o.", 4) },
      { id: "rim", name: "rim", pad: "A2", role: "rim", note: 40, symbols: repeatBar("....|x...|....|x..o", 4) },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: repeatBar("o.x.|o.x.|o.x.|o.x.", 4) },
    ],
  },
  {
    id: "synthwave",
    category: "beat",
    name: "cyber_synthwave_118",
    label: "Cyber · Synthwave 118",
    bpm: 118,
    swing: 50,
    agentPromptZh: "80 年代赛博朋克 Synthwave 118 BPM：Am-F-C-G 驱动型 16 分琶音 + 脉冲模拟贝斯",
    agentPromptEn: "118 BPM neon Synthwave loop with driving Am-F-C-G 16th-note arp & analog pulse bass",
    mcpCalls: [
      'check_pattern(bpm=118, progression="Am-F-C-G") -> 0 issues',
      'save_pattern(name="cyber_synthwave_118") -> saved',
      'play(what="pattern", loop=True) -> playing',
    ],
    tracks: [
      buildMelodicTrack({
        id: "arp",
        name: "synthArp",
        pad: "C2",
        role: "arp",
        totalSteps: 32,
        fallbackNote: 57,
        events: [
          [0, 57, 1, "X"], [1, 60, 1, "o"], [2, 64, 1, "x"], [3, 69, 1, "x"], [4, 57, 1, "x"], [5, 60, 1, "o"], [6, 64, 1, "x"], [7, 69, 1, "o"],
          [8, 53, 1, "X"], [9, 57, 1, "o"], [10, 60, 1, "x"], [11, 65, 1, "x"], [12, 53, 1, "x"], [13, 57, 1, "o"], [14, 60, 1, "x"], [15, 65, 1, "o"],
          [16, 60, 1, "X"], [17, 64, 1, "o"], [18, 67, 1, "x"], [19, 72, 1, "x"], [20, 60, 1, "x"], [21, 64, 1, "o"], [22, 67, 1, "x"], [23, 72, 1, "o"],
          [24, 55, 1, "X"], [25, 59, 1, "o"], [26, 62, 1, "x"], [27, 67, 1, "x"], [28, 55, 1, "x"], [29, 59, 1, "o"], [30, 62, 1, "x"], [31, 67, 1, "o"],
        ],
      }),
      buildMelodicTrack({
        id: "chiplead",
        name: "leadHook",
        pad: "C4",
        role: "chipLead",
        totalSteps: 32,
        fallbackNote: 76,
        events: [
          [0, 76, 4, "X"], [6, 72, 2, "x"], [8, 77, 4, "X"], [14, 76, 2, "x"],
          [16, 79, 4, "X"], [22, 76, 2, "x"], [24, 74, 4, "X"], [28, 71, 4, "x"],
        ],
      }),
      buildMelodicTrack({
        id: "bass",
        name: "bass",
        pad: "B.",
        role: "bass",
        totalSteps: 32,
        fallbackNote: 33,
        events: [
          [0, 33, 2, "X"], [2, 33, 2, "x"], [4, 45, 2, "o"], [6, 33, 2, "x"],
          [8, 41, 2, "X"], [10, 41, 2, "x"], [12, 53, 2, "o"], [14, 41, 2, "x"],
          [16, 36, 2, "X"], [18, 36, 2, "x"], [20, 48, 2, "o"], [22, 36, 2, "x"],
          [24, 43, 2, "X"], [26, 43, 2, "x"], [28, 55, 2, "o"], [30, 43, 2, "x"],
        ],
      }),
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: repeatBar("X...|X...|X...|X...", 2) },
      { id: "snare", name: "snare", pad: "A1", role: "snare", note: 39, symbols: repeatBar("....|X...|....|X...", 2) },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: repeatBar("..x.|..x.|..x.|..x.", 2) },
    ],
  },
  {
    id: "boombap",
    category: "beat",
    name: "jazz_boombap_90",
    label: "Boom Bap · Jazz 90",
    bpm: 90,
    swing: 62,
    agentPromptZh: "90 BPM 爵士 Boom Bap（Dm9→G13→Cmaj9→A7b9 电钢和弦 + Swing 62% 鼓点）",
    agentPromptEn: "90 BPM dusty Jazz Boom Bap with Dm9-G13-Cmaj9-A7 Rhodes chords & 62% swing",
    mcpCalls: [
      'check_pattern(bpm=90, swing=62, chords="ii-V-I-VI") -> 0 issues',
      'save_pattern(name="jazz_boombap_90") -> saved',
      'play(what="pattern", loop=True) -> playing',
    ],
    tracks: [
      buildChordTrack({
        id: "keys",
        name: "rhodes",
        pad: "AEnter",
        role: "keys",
        totalSteps: 32,
        events: [
          [0, [62, 65, 69, 72], 8, "X"],
          [10, [59, 62, 65, 69], 6, "x"],
          [16, [60, 64, 67, 71], 8, "X"],
          [26, [57, 61, 64, 67], 6, "x"],
        ],
      }),
      buildMelodicTrack({
        id: "sub808",
        name: "808 sub",
        pad: "A0",
        role: "bass",
        totalSteps: 32,
        fallbackNote: 38,
        events: [
          [0, 38, 6, "X"], [6, 38, 2, "x"], [10, 43, 6, "x"],
          [16, 36, 6, "X"], [22, 36, 2, "o"], [26, 45, 6, "x"],
        ],
      }),
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: repeatBar("X..o|..x.|x...|..o.", 2) },
      { id: "snare", name: "snare", pad: "A1", role: "snare", note: 39, symbols: repeatBar("....|X..o|....|X..o", 2) },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: repeatBar("x.x.|x.x.|x.x.|x.o.", 2) },
      { id: "openhat", name: "openhat", pad: "A6", role: "openhat", note: 44, symbols: repeatBar("....|....|....|..x.", 2) },
    ],
  },
  {
    id: "house",
    category: "beat",
    name: "french_house_122",
    label: "French House · 122",
    bpm: 122,
    swing: 54,
    agentPromptZh: "122 BPM 法式 House 放克贝斯（Em7→Am7→D9→Gmaj7 切分电钢和弦 + 四四拍）",
    agentPromptEn: "122 BPM French House groove with funky octave bassline & filtered Em7-Am7-D9-Gmaj7 stabs",
    mcpCalls: [
      'check_pattern(bpm=122, swing=54) -> 0 issues',
      'save_pattern(name="french_house_122") -> saved',
      'play(what="pattern", loop=True) -> playing',
    ],
    tracks: [
      buildChordTrack({
        id: "keys",
        name: "chordStab",
        pad: "AEnter",
        role: "keys",
        totalSteps: 32,
        events: [
          [2, [59, 62, 64, 67], 4, "X"],
          [10, [60, 64, 67, 69], 4, "x"],
          [18, [60, 64, 66, 69], 4, "X"],
          [26, [59, 62, 66, 67], 4, "x"],
        ],
      }),
      buildMelodicTrack({
        id: "bass",
        name: "funkBass",
        pad: "B.",
        role: "bass",
        totalSteps: 32,
        fallbackNote: 40,
        events: [
          [0, 40, 2, "x"], [2, 52, 2, "X"], [6, 43, 2, "x"], [8, 45, 2, "X"], [10, 57, 2, "x"], [14, 45, 2, "o"],
          [16, 38, 2, "x"], [18, 50, 2, "X"], [22, 42, 2, "x"], [24, 43, 2, "X"], [26, 55, 2, "x"], [30, 47, 2, "o"],
        ],
      }),
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: repeatBar("X...|X...|X...|X...", 2) },
      { id: "clap", name: "clap", pad: "A4", role: "clap", note: 42, symbols: repeatBar("....|X...|....|X...", 2) },
      { id: "openhat", name: "openhat", pad: "A6", role: "openhat", note: 44, symbols: repeatBar("..X.|..X.|..X.|..X.", 2) },
    ],
  },
  {
    id: "lofi",
    category: "beat",
    name: "lofi_midnight_82",
    label: "Lo-Fi · Midnight 82",
    bpm: 82,
    swing: 58,
    agentPromptZh: "82 BPM 深夜 Lo-Fi 漫步：Fmaj7→Em7→Dm7→Cmaj7 温暖电钢 + 柔和铃音点缀",
    agentPromptEn: "82 BPM late-night Lo-Fi chill loop with Fmaj7-Em7-Dm7-Cmaj7 Rhodes & soft bell chimes",
    mcpCalls: [
      'check_pattern(bpm=82, swing=58, progression="IV-iii-ii-I") -> 0 issues',
      'save_pattern(name="lofi_midnight_82") -> saved',
      'play(what="pattern", loop=True) -> playing',
    ],
    tracks: [
      buildChordTrack({
        id: "keys",
        name: "rhodes",
        pad: "AEnter",
        role: "keys",
        totalSteps: 32,
        events: [
          [0, [57, 60, 64, 65], 8, "X"],
          [8, [55, 59, 62, 64], 8, "x"],
          [16, [53, 57, 60, 62], 8, "X"],
          [24, [55, 59, 60, 64], 8, "x"],
        ],
      }),
      buildMelodicTrack({
        id: "arp",
        name: "bellChime",
        pad: "C2",
        role: "arp",
        totalSteps: 32,
        fallbackNote: 72,
        events: [
          [6, 76, 3, "o"], [14, 74, 3, "o"], [22, 72, 3, "o"], [28, 79, 4, "x"],
        ],
      }),
      buildMelodicTrack({
        id: "sub808",
        name: "808 sub",
        pad: "A0",
        role: "bass",
        totalSteps: 32,
        fallbackNote: 41,
        events: [
          [0, 41, 6, "x"], [8, 40, 6, "o"], [16, 38, 6, "x"], [24, 36, 6, "x"],
        ],
      }),
      { id: "kick", name: "kick", pad: "A.", role: "kick", note: 36, symbols: repeatBar("x...|..x.|.o..|..x.", 2) },
      { id: "rim", name: "rim", pad: "A2", role: "rim", note: 40, symbols: repeatBar("....|X...|....|X..o", 2) },
      { id: "hat", name: "hat", pad: "A5", role: "hat", note: 43, symbols: repeatBar("o.x.|o.x.|o.x.|o.x.", 2) },
    ],
  },
];

export function clonePresetTracks(preset: DemoPreset): DemoTrack[] {
  return preset.tracks.map((t) => ({
    ...t,
    gain: t.gain ?? 1,
    muted: false,
    solo: false,
    symbols: [...t.symbols],
    notes: t.notes ? [...t.notes] : undefined,
    durations: t.durations ? [...t.durations] : undefined,
    chords: t.chords ? t.chords.map((c) => (c ? [...c] : null)) : undefined,
  }));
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
