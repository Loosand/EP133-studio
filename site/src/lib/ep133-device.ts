export const GROUPS = ["A", "B", "C", "D"] as const;
export type GroupId = (typeof GROUPS)[number];

export const PAD_KEYS = [".", "0", "Enter", "1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;
export type PadKey = (typeof PAD_KEYS)[number];

export const PAD_ROWS: ReadonlyArray<readonly [PadKey, PadKey, PadKey]> = [
  ["7", "8", "9"],
  ["4", "5", "6"],
  ["1", "2", "3"],
  [".", "0", "Enter"],
];

export const GROUP_BASE: Record<GroupId, number> = { A: 36, B: 48, C: 60, D: 72 };

export const GROUP_ICONS: Record<GroupId, string> = { A: "✳", B: "↩", C: "↥", D: "↧" };

export const ROW_LABELS: ReadonlyArray<readonly [string, string, string]> = [
  ["LEVEL", "PITCH", "TIME"],
  ["LPF", "HPF", "→FX"],
  ["ATK", "REL", "PAN"],
  ["TUNE", "VEL", "MOD"],
];

export interface PadInfo {
  group: GroupId;
  key: PadKey;
  label: string;
}

export function noteToPad(note: number): PadInfo | null {
  for (const group of GROUPS) {
    const base = GROUP_BASE[group];
    if (note >= base && note < base + 12) {
      const key = PAD_KEYS[note - base];
      if (key !== undefined) {
        return { group, key, label: `${group}${key}` };
      }
    }
  }
  return null;
}

export function padToNote(label: string): number {
  const group = label[0] as GroupId | undefined;
  const key = label.slice(1) as PadKey;
  if (!group || !(group in GROUP_BASE)) return -1;
  const index = PAD_KEYS.indexOf(key);
  if (index === -1) return -1;
  return GROUP_BASE[group] + index;
}

const NOTE_NAMES = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"] as const;

export function noteName(note: number): string {
  const idx = ((note % 12) + 12) % 12;
  return `${NOTE_NAMES[idx] ?? "C"}${Math.floor(note / 12) - 1}`;
}

export interface PadKitMeta {
  alias: string;
  role: string;
  slot: string;
  engine: "Analog" | "FM" | "Noise" | "Pluck";
  note?: number;
}

export const DEFAULT_PAD_KIT: Record<string, PadKitMeta> = {
  // Group A: Drums & 808
  "A.": { alias: "kick", role: "kick", slot: "001", engine: "Analog", note: 36 },
  A0: { alias: "808 sub", role: "bass", slot: "042", engine: "Analog", note: 37 },
  AEnter: { alias: "chord", role: "keys", slot: "214", engine: "FM", note: 60 },
  A1: { alias: "snare", role: "snare", slot: "104", engine: "Noise", note: 39 },
  A2: { alias: "rim", role: "rim", slot: "118", engine: "FM", note: 40 },
  A3: { alias: "tom", role: "tom", slot: "145", engine: "Analog", note: 41 },
  A4: { alias: "clap", role: "clap", slot: "112", engine: "Noise", note: 42 },
  A5: { alias: "hat", role: "hat", slot: "151", engine: "Noise", note: 43 },
  A6: { alias: "openhat", role: "openhat", slot: "156", engine: "Noise", note: 44 },
  A7: { alias: "perc", role: "perc", slot: "172", engine: "Pluck", note: 45 },
  A8: { alias: "ride", role: "ride", slot: "164", engine: "Noise", note: 46 },
  A9: { alias: "crash", role: "crash", slot: "169", engine: "Noise", note: 47 },

  // Group B: Bass Bank (MIDI 36-47 pitched bass)
  "B.": { alias: "sub C1", role: "bass", slot: "301", engine: "Analog", note: 36 },
  B0: { alias: "sub C#1", role: "bass", slot: "302", engine: "Analog", note: 37 },
  BEnter: { alias: "sub D1", role: "bass", slot: "303", engine: "Analog", note: 38 },
  B1: { alias: "acid Eb1", role: "bass", slot: "304", engine: "Analog", note: 39 },
  B2: { alias: "sub E1", role: "bass", slot: "305", engine: "Analog", note: 40 },
  B3: { alias: "bass F1", role: "bass", slot: "306", engine: "Analog", note: 41 },
  B4: { alias: "bass F#1", role: "bass", slot: "307", engine: "Analog", note: 42 },
  B5: { alias: "bass G1", role: "bass", slot: "308", engine: "Analog", note: 43 },
  B6: { alias: "bass Ab1", role: "bass", slot: "309", engine: "Analog", note: 44 },
  B7: { alias: "bass A1", role: "bass", slot: "310", engine: "Analog", note: 45 },
  B8: { alias: "bass Bb1", role: "bass", slot: "311", engine: "Analog", note: 46 },
  B9: { alias: "bass B1", role: "bass", slot: "312", engine: "Analog", note: 47 },

  // Group C: Keys & Chords Bank (MIDI 60-71)
  "C.": { alias: "rhodes C3", role: "keys", slot: "401", engine: "FM", note: 60 },
  C0: { alias: "rhodes C#3", role: "keys", slot: "402", engine: "FM", note: 61 },
  CEnter: { alias: "rhodes D3", role: "keys", slot: "403", engine: "FM", note: 62 },
  C1: { alias: "keys Eb3", role: "keys", slot: "404", engine: "FM", note: 63 },
  C2: { alias: "keys E3", role: "keys", slot: "405", engine: "FM", note: 64 },
  C3: { alias: "keys F3", role: "keys", slot: "406", engine: "FM", note: 65 },
  C4: { alias: "pluck F#3", role: "keys", slot: "407", engine: "Pluck", note: 66 },
  C5: { alias: "keys G3", role: "keys", slot: "408", engine: "FM", note: 67 },
  C6: { alias: "keys Ab3", role: "keys", slot: "409", engine: "FM", note: 68 },
  C7: { alias: "keys A3", role: "keys", slot: "410", engine: "FM", note: 69 },
  C8: { alias: "keys Bb3", role: "keys", slot: "411", engine: "FM", note: 70 },
  C9: { alias: "pad B3", role: "keys", slot: "412", engine: "FM", note: 71 },

  // Group D: FX & Perc Bank
  "D.": { alias: "vox chop", role: "perc", slot: "501", engine: "Pluck", note: 72 },
  D0: { alias: "tape fx", role: "crash", slot: "502", engine: "Noise", note: 73 },
  DEnter: { alias: "riser", role: "openhat", slot: "503", engine: "Noise", note: 74 },
  D1: { alias: "shaker", role: "hat", slot: "504", engine: "Noise", note: 75 },
  D2: { alias: "cowbell", role: "rim", slot: "505", engine: "FM", note: 76 },
  D3: { alias: "zap", role: "tom", slot: "506", engine: "Analog", note: 77 },
  D4: { alias: "snap", role: "clap", slot: "507", engine: "Noise", note: 78 },
  D5: { alias: "tick", role: "hat", slot: "508", engine: "Noise", note: 79 },
  D6: { alias: "splash", role: "ride", slot: "509", engine: "Noise", note: 80 },
  D7: { alias: "clave", role: "rim", slot: "510", engine: "Pluck", note: 81 },
  D8: { alias: "bell", role: "keys", slot: "511", engine: "FM", note: 84 },
  D9: { alias: "sub drop", role: "kick", slot: "512", engine: "Analog", note: 36 },
};
