export interface PatternTarget {
  kind: "pad" | "note" | "channel" | string;
  label: string;
  note: number | null;
  channel: number | null;
}

export interface PatternTrack {
  name: string;
  target: PatternTarget;
  symbols: string[];
  notes: string[];
  midi_notes: number[][];
  line: number;
}

export interface ParsedPattern {
  bpm: number;
  swing: number;
  grid: string;
  steps_per_beat: number;
  step_beats: number;
  length: number;
  beats: number;
  maps: Record<string, string>;
  warnings: string[];
  source: string;
  tracks: PatternTrack[];
}

export const GRID_STEPS_PER_BEAT = {
  "1/4": 1,
  "1/8": 2,
  "1/16": 4,
  "1/32": 8,
  "1/8t": 3,
  "1/16t": 6,
} as const;

export type GridValue = keyof typeof GRID_STEPS_PER_BEAT;

export const DEFAULT_SWING = 50;
export const DEFAULT_GRID: GridValue = "1/16";
export const BEATS_PER_BAR = 4;

export interface TrackModel {
  name: string;
  symbols: string[];
  notes: string;
  target: PatternTarget | null;
}

export interface PatternModel {
  bpm: number;
  swing: number;
  grid: string;
  maps: Record<string, string>;
  tracks: TrackModel[];
}

const LETTER_VELOCITY: Record<string, number> = { x: 100, X: 127, o: 50 };

export function velocityOf(symbol: string): number | null {
  if (symbol in LETTER_VELOCITY) return LETTER_VELOCITY[symbol] ?? null;
  if (/^[1-9]$/.test(symbol)) return Math.round((Number(symbol) * 127) / 9);
  return null;
}

export function isHit(symbol: string): boolean {
  return velocityOf(symbol) !== null;
}

export function stepsPerBeat(model: Pick<PatternModel, "grid">): number {
  return GRID_STEPS_PER_BEAT[model.grid as GridValue] ?? 4;
}

export function stepsPerBar(model: Pick<PatternModel, "grid">): number {
  return stepsPerBeat(model) * BEATS_PER_BAR;
}

export function patternLength(model: Pick<PatternModel, "tracks">): number {
  return model.tracks.reduce((longest, track) => Math.max(longest, track.symbols.length), 0);
}

export function cloneModel(model: PatternModel): PatternModel {
  return JSON.parse(JSON.stringify(model)) as PatternModel;
}

export function normaliseHolds(symbols: string[]): string[] {
  for (let i = 0; i < symbols.length; i++) {
    if (symbols[i] === "-" && (i === 0 || symbols[i - 1] === ".")) {
      symbols[i] = ".";
    }
  }
  return symbols;
}

export function repeatTo(symbols: string[], length: number): string[] {
  if (symbols.length === 0) return Array<string>(length).fill(".");
  const out: string[] = [];
  for (let i = 0; i < length; i++) {
    out.push(symbols[i % symbols.length] ?? ".");
  }
  return out;
}

export function modelFromPattern(pattern: ParsedPattern): PatternModel {
  return {
    bpm: pattern.bpm,
    swing: pattern.swing,
    grid: pattern.grid,
    maps: { ...pattern.maps },
    tracks: pattern.tracks.map((track) => ({
      name: track.name,
      symbols: [...track.symbols],
      notes: track.notes.join(" "),
      target: track.target,
    })),
  };
}

export function emptyModel(): PatternModel {
  return {
    bpm: 96,
    swing: 54,
    grid: DEFAULT_GRID,
    maps: {},
    tracks: [
      { name: "kick", symbols: [..."x.....x...x....."], notes: "", target: null },
      { name: "snare", symbols: [..."....x.......x..o"], notes: "", target: null },
      { name: "hat", symbols: [..."x.x.x.x.x.x.x.xX"], notes: "", target: null },
    ],
  };
}

export function modelToText(model: PatternModel): string {
  const lines = [`@bpm ${model.bpm}`];
  if (model.swing !== DEFAULT_SWING) lines.push(`@swing ${model.swing}`);
  if (model.grid !== DEFAULT_GRID) lines.push(`@grid ${model.grid}`);
  for (const [name, target] of Object.entries(model.maps || {})) {
    lines.push(`@map ${name} = ${target}`);
  }
  lines.push("");

  const beat = stepsPerBeat(model);
  const bar = beat * BEATS_PER_BAR;
  const width = model.tracks.reduce((widest, track) => Math.max(widest, track.name.length), 0) + 1;
  for (const track of model.tracks) {
    const label = `${track.name}:`.padEnd(width + 1);
    for (let start = 0; start < track.symbols.length; start += bar) {
      const barSymbols = track.symbols.slice(start, start + bar);
      const beats: string[] = [];
      for (let i = 0; i < barSymbols.length; i += beat) {
        beats.push(barSymbols.slice(i, i + beat).join(""));
      }
      lines.push(label + beats.join("|"));
    }
    if (track.notes?.trim()) {
      lines.push(`${track.name} notes: ${track.notes.trim()}`);
    }
  }
  return `${lines.join("\n")}\n`;
}

export function setBars(model: PatternModel, bars: number): void {
  const length = patternLength(model);
  const bar = stepsPerBar(model);
  const newLength = Math.max(1, bars) * bar;
  for (const track of model.tracks) {
    const own = track.symbols.length;
    if (own < length && own > 0 && newLength % own === 0) continue;
    let symbols = own === length ? track.symbols : repeatTo(track.symbols, length);
    if (newLength > symbols.length) {
      const lastBar = symbols.slice(Math.max(0, symbols.length - bar));
      while (symbols.length < newLength) {
        symbols = symbols.concat(lastBar);
      }
    }
    track.symbols = normaliseHolds(symbols.slice(0, newLength));
  }
}

export function addTrack(model: PatternModel, name: string, pitched: boolean): void {
  const taken = new Set(model.tracks.map((track) => track.name.toLowerCase()));
  let unique = name;
  for (let n = 2; taken.has(unique.toLowerCase()); n++) {
    unique = `${name}${n}`;
  }
  const length = patternLength(model) || stepsPerBar(model);
  model.tracks.push({
    name: unique,
    symbols: Array<string>(length).fill("."),
    notes: pitched ? "C1" : "",
    target: null,
  });
}
