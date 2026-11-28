import type { PlaybackPass, StudioEvent } from "@/api/types";

export type NoteEvent = Extract<StudioEvent, { type: "note" }>;
export type DeviceNoteEvent = Extract<StudioEvent, { type: "device_note" }>;

type Listener<T> = (payload: T) => void;

const noteListeners = new Set<Listener<NoteEvent>>();
const deviceNoteListeners = new Set<Listener<DeviceNoteEvent>>();
const passListeners = new Set<Listener<PlaybackPass | null>>();
const serverEventListeners = new Set<Listener<StudioEvent>>();

export const realtimeBus = {
  onNote(listener: Listener<NoteEvent>): () => void {
    noteListeners.add(listener);
    return () => noteListeners.delete(listener);
  },
  emitNote(event: NoteEvent): void {
    for (const listener of noteListeners) listener(event);
  },
  onDeviceNote(listener: Listener<DeviceNoteEvent>): () => void {
    deviceNoteListeners.add(listener);
    return () => deviceNoteListeners.delete(listener);
  },
  emitDeviceNote(event: DeviceNoteEvent): void {
    for (const listener of deviceNoteListeners) listener(event);
  },
  onPass(listener: Listener<PlaybackPass | null>): () => void {
    passListeners.add(listener);
    return () => passListeners.delete(listener);
  },
  emitPass(pass: PlaybackPass | null): void {
    for (const listener of passListeners) listener(pass);
  },
  onServerEvent(listener: Listener<StudioEvent>): () => void {
    serverEventListeners.add(listener);
    return () => serverEventListeners.delete(listener);
  },
  emitServerEvent(event: StudioEvent): void {
    for (const listener of serverEventListeners) listener(event);
  },
};

export interface PlaybackPosition {
  active: boolean;
  bar: number;
  bars: number;
  beat: number;
  bpm: number;
  fraction: number;
  sectionLabel: string | null;
  sectionBeat: number;
  sectionPatterns: PlaybackPass["info"]["sections"][number]["patterns"];
}

export function computePlaybackPosition(
  pass: PlaybackPass | null,
  nowMs: number = Date.now(),
): PlaybackPosition {
  if (!pass || pass.duration <= 0) {
    return {
      active: false,
      bar: 1,
      bars: 1,
      beat: 1,
      bpm: 0,
      fraction: 0,
      sectionLabel: null,
      sectionBeat: 0,
      sectionPatterns: [],
    };
  }

  const elapsedSec = Math.max(0, nowMs / 1000 - pass.started_at);
  if (!pass.loop && elapsedSec >= pass.duration) {
    const lastSec = pass.info.sections.at(-1);
    const totalBeats = lastSec?.beats ?? 4;
    const totalBars = Math.max(1, Math.ceil(totalBeats / 4));
    return {
      active: false,
      bar: totalBars,
      bars: totalBars,
      beat: 4,
      bpm: lastSec?.bpm ?? 120,
      fraction: 1,
      sectionLabel: lastSec?.label ?? pass.label,
      sectionBeat: totalBeats,
      sectionPatterns: lastSec?.patterns ?? [],
    };
  }

  const posSec = pass.loop ? elapsedSec % pass.duration : elapsedSec;
  const fraction = Math.min(1, Math.max(0, posSec / pass.duration));

  // Locate active section inside pass.info.order
  const { sections, order } = pass.info;
  let accSec = 0;
  let activeSection = sections[order[0] ?? 0] ?? sections[0];
  let sectionLocalSec = posSec;

  for (const idx of order) {
    const sec = sections[idx];
    if (!sec) continue;
    if (posSec <= accSec + sec.seconds || idx === order.at(-1)) {
      activeSection = sec;
      sectionLocalSec = Math.max(0, posSec - accSec);
      break;
    }
    accSec += sec.seconds;
  }

  const bpm = activeSection?.bpm ?? 120;
  const totalBeats = activeSection?.beats ?? 4;
  const bars = Math.max(1, Math.ceil(totalBeats / 4));
  const beatDurSec = 60 / Math.max(1, bpm);
  const sectionBeat = Math.min(totalBeats - 0.0001, sectionLocalSec / beatDurSec);
  const bar = Math.min(bars, Math.floor(sectionBeat / 4) + 1);
  const beat = Math.floor(sectionBeat % 4) + 1;

  return {
    active: true,
    bar,
    bars,
    beat,
    bpm,
    fraction,
    sectionLabel: activeSection?.label ?? pass.label,
    sectionBeat,
    sectionPatterns: activeSection?.patterns ?? [],
  };
}

export function computeActiveStep(
  pass: PlaybackPass | null,
  editorText: string,
  editorName: string,
): number | null {
  if (!pass) return null;
  const pos = computePlaybackPosition(pass, Date.now());
  if (!pos.active || pos.sectionPatterns.length === 0) return null;
  const shown =
    pos.sectionPatterns.find((p) => p.source === editorText) ||
    (editorName ? pos.sectionPatterns.find((p) => p.name === editorName) : undefined);
  if (!shown || shown.length <= 0 || shown.step_beats <= 0) return null;
  return Math.floor(pos.sectionBeat / shown.step_beats + 1e-6) % shown.length;
}
