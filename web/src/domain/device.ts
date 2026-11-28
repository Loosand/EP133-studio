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
