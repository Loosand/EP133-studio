export interface NotationTrack {
  id: string;
  name: string;
  pad: string;
  role: string;
  note?: number;
  notes?: Array<number | null>;
  durations?: Array<number | null>;
  chords?: Array<number[] | null>;
  gain?: number;
  muted?: boolean;
  solo?: boolean;
  symbols: string[];
}

const TRACK_DEFAULTS: Record<string, { pad: string; role: string; note: number }> = {
  kick: { pad: "A.", role: "kick", note: 36 },
  snare: { pad: "A1", role: "snare", note: 39 },
  clap: { pad: "A4", role: "clap", note: 42 },
  rim: { pad: "A2", role: "rim", note: 40 },
  tom: { pad: "A3", role: "tom", note: 41 },
  hat: { pad: "A5", role: "hat", note: 43 },
  openhat: { pad: "A6", role: "openhat", note: 44 },
  perc: { pad: "A7", role: "perc", note: 45 },
  ride: { pad: "A8", role: "ride", note: 46 },
  crash: { pad: "A9", role: "crash", note: 47 },
  "808": { pad: "A0", role: "bass", note: 36 },
  "808 sub": { pad: "A0", role: "bass", note: 36 },
  sub: { pad: "A0", role: "bass", note: 36 },
  bass: { pad: "B.", role: "bass", note: 36 },
  chord: { pad: "AEnter", role: "keys", note: 60 },
  keys: { pad: "C.", role: "keys", note: 60 },
  rhodes: { pad: "C.", role: "keys", note: 60 },
  chip: { pad: "C4", role: "chipLead", note: 64 },
  chiplead: { pad: "C4", role: "chipLead", note: 64 },
  chipbass: { pad: "B2", role: "chipBass", note: 40 },
  coin: { pad: "D8", role: "coin", note: 84 },
  jump: { pad: "D3", role: "jump", note: 77 },
  laser: { pad: "D2", role: "laser", note: 76 },
  explosion: { pad: "D0", role: "explosion", note: 73 },
};

function normaliseLen(raw: string[], targetLen: number): string[] {
  if (raw.length === 0) return Array<string>(targetLen).fill(".");
  const out: string[] = [];
  for (let i = 0; i < targetLen; i++) {
    out.push(raw[i % raw.length] ?? ".");
  }
  return out;
}

export function parsePatternNotation(text: string): {
  bpm: number;
  swing: number;
  tracks: NotationTrack[];
  error: string | null;
} {
  let bpm = 96;
  let swing = 54;
  const parsed: Array<{ name: string; syms: string[] }> = [];

  const lines = text.split(/\r?\n/);
  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const raw = lines[lineIdx]?.trim() ?? "";
    if (!raw || raw.startsWith("#") || raw.startsWith("//")) continue;

    if (raw.startsWith("@bpm")) {
      const n = Number(raw.replace("@bpm", "").trim());
      if (!Number.isFinite(n) || n < 40 || n > 240) {
        return { bpm, swing, tracks: [], error: `Line ${lineIdx + 1}: @bpm must be 40–240` };
      }
      bpm = Math.round(n);
      continue;
    }

    if (raw.startsWith("@swing")) {
      const n = Number(raw.replace("@swing", "").trim());
      if (!Number.isFinite(n) || n < 50 || n > 75) {
        return { bpm, swing, tracks: [], error: `Line ${lineIdx + 1}: @swing must be 50–75` };
      }
      swing = Math.round(n);
      continue;
    }

    if (raw.startsWith("@")) continue;

    const colonIdx = raw.indexOf(":");
    if (colonIdx <= 0) {
      return { bpm, swing, tracks: [], error: `Line ${lineIdx + 1}: expected 'track: x...x...'` };
    }

    const name = raw.slice(0, colonIdx).trim();
    const patternPart = raw
      .slice(colonIdx + 1)
      .replace(/[\s|]+/g, "")
      .split("");

    for (const ch of patternPart) {
      if (!/^[xXo.\-1-9]$/.test(ch)) {
        return { bpm, swing, tracks: [], error: `Line ${lineIdx + 1}: invalid step symbol '${ch}'` };
      }
    }
    parsed.push({ name, syms: patternPart });
  }

  if (parsed.length === 0) {
    return { bpm, swing, tracks: [], error: "No track lines found (example: kick: X..o|..x.|x...|..o.)" };
  }

  const maxLen = parsed.reduce((m, t) => Math.max(m, t.syms.length), 16);
  const targetLen = maxLen > 32 ? 64 : maxLen > 16 ? 32 : 16;

  const tracks: NotationTrack[] = parsed.map((entry, idx) => {
    const key = entry.name.toLowerCase();
    const def = TRACK_DEFAULTS[key] ?? { pad: "A7", role: "perc", note: 45 };
    return {
      id: `${key.replace(/[^a-z0-9]/g, "") || "tr"}-${idx + 1}`,
      name: entry.name,
      pad: def.pad,
      role: def.role,
      note: def.note,
      symbols: normaliseLen(entry.syms, targetLen),
    };
  });

  return { bpm, swing, tracks, error: null };
}

export function extractNotationFromAiReply(reply: string): string | null {
  const fenced = reply.match(/```(?:text|txt|pattern|koii)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1] && fenced[1].includes(":")) {
    return fenced[1].trim();
  }
  const lines = reply
    .split(/\r?\n/)
    .filter((l) => /^(@bpm|@swing|@grid|[a-zA-Z0-9_.\- ]+:\s*[xXo.\-1-9|\s]+)/.test(l.trim()));
  return lines.length > 0 ? lines.join("\n") : null;
}
