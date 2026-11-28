import type { LibraryState, PatternSummary, SongSummary } from "@/api/types";

export const MAX_REPEAT = 999;
export const MAX_SONG_DEPTH = 8;
export const DRAG_PATTERN_TYPE = "text/koii-studio-name";
export const DRAG_SECTION_TYPE = "text/koii-studio-section";
export const LANE_COLOURS = [
  "#ff5a1f",
  "#4ba6e0",
  "#efb02e",
  "#3fa96b",
  "#ff4f8b",
  "#8e7cc3",
  "#cdd1d0",
  "#e07b39",
] as const;

const SECTION_FORMAT = /^([\w.-]+(?:\s*\+\s*[\w.-]+)*)(?:\s+[x×]\s*(\d+))?$/;

export interface ArrangementSection {
  layers: string[];
  repeat: number;
}

export type ParseArrangementResult =
  | { sections: ArrangementSection[]; error?: undefined }
  | { error: string; sections?: undefined };

export function parseArrangement(text: string): ParseArrangementResult {
  const sections: ArrangementSection[] = [];
  for (const line of text.split("\n")) {
    const code = line.replace(/(^|\s)#.*$/, "");
    for (const raw of code.split(",")) {
      const item = raw.trim();
      if (!item) continue;
      const match = SECTION_FORMAT.exec(item);
      if (!match) return { error: `can't read '${item}'` };
      const group = match[1];
      if (!group) return { error: `can't read '${item}'` };
      const repeat = Number(match[2] || 1);
      if (repeat < 1 || repeat > MAX_REPEAT) {
        return { error: `repeat in '${item}' must be 1–${MAX_REPEAT}` };
      }
      sections.push({ layers: group.split("+").map((name) => name.trim()), repeat });
    }
  }
  return { sections };
}

export function arrangementText(sections: ArrangementSection[]): string {
  return sections
    .filter((section) => section.layers.length > 0)
    .map((section) => section.layers.join("+") + (section.repeat > 1 ? ` x${section.repeat}` : ""))
    .join(", ");
}

export interface SectionMeasure {
  empty?: true;
  seconds?: number;
  bpm?: number;
  beats?: number;
  song?: true;
  problem?: string;
}

export function formatSeconds(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(seconds < 10 ? 1 : 0)}s`;
  return `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;
}

function orderByLanes(names: string[], laneOrder: string[]): string[] {
  return [...names].sort((a, b) => {
    const ia = laneOrder.indexOf(a);
    const ib = laneOrder.indexOf(b);
    return (ia < 0 ? Number.MAX_SAFE_INTEGER : ia) - (ib < 0 ? Number.MAX_SAFE_INTEGER : ib);
  });
}

export function measureSection(
  layers: string[],
  repeat: number,
  library: LibraryState | null | undefined,
  laneOrder: string[],
  bpmOverride: number | null = null,
  depth = 0,
): SectionMeasure {
  if (layers.length === 0) return { empty: true };
  const patternsMap = new Map<string, PatternSummary>((library?.patterns ?? []).map((p) => [p.name, p]));
  const songsMap = new Map<string, SongSummary>((library?.songs ?? []).map((s) => [s.name, s]));

  const ordered = orderByLanes(layers, laneOrder);
  const firstLayer = ordered[0];
  const song = ordered.length === 1 && firstLayer ? songsMap.get(firstLayer) : undefined;

  if (song) {
    if (depth >= MAX_SONG_DEPTH) return { problem: "songs nest too deeply" };
    const inner = parseArrangement(song.arrangement);
    if (inner.error !== undefined || !inner.sections) {
      return { problem: `song '${song.name}': ${inner.error ?? "invalid"}` };
    }
    let seconds = 0;
    for (const sec of inner.sections) {
      const measured = measureSection(
        sec.layers,
        sec.repeat,
        library,
        laneOrder,
        bpmOverride ?? song.bpm,
        depth + 1,
      );
      if (measured.problem) return { problem: `in song '${song.name}': ${measured.problem}` };
      seconds += measured.seconds ?? 0;
    }
    return { seconds: seconds * repeat, song: true };
  }

  const patterns: Array<PatternSummary & { bpm: number; beats: number }> = [];
  for (const layerName of ordered) {
    if (songsMap.has(layerName)) {
      return { problem: `'${layerName}' is a song; songs play on their own, not layered` };
    }
    const pat = patternsMap.get(layerName);
    if (!pat) return { problem: `no pattern named '${layerName}'` };
    if (pat.error || typeof pat.beats !== "number" || typeof pat.bpm !== "number") {
      return { problem: `'${layerName}' doesn't parse` };
    }
    patterns.push({ ...pat, bpm: pat.bpm, beats: pat.beats });
  }

  const firstPat = patterns[0];
  if (!firstPat) return { empty: true };
  const beats = Math.max(...patterns.map((p) => p.beats));
  const misfit = patterns.find((p) => beats % p.beats !== 0);
  if (misfit) {
    return { problem: `'${misfit.name}' is ${misfit.beats} beats, which doesn't fit ${beats} beats evenly` };
  }
  const bpm = bpmOverride ?? firstPat.bpm;
  return { seconds: ((beats * 60) / bpm) * repeat, bpm, beats };
}
