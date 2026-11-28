import { create } from "zustand";
import { CommandError, command } from "@/api/client";
import type { SongSummary } from "@/api/types";
import { studioToaster } from "@/components/ui/toast";
import { type ArrangementSection, arrangementText, MAX_REPEAT, parseArrangement } from "@/domain/arranger";
import { STORAGE_PREFIX } from "@/domain/storage";
import { useStudioStore } from "@/stores/studio-store";

const SONG_DRAFT_KEY = `${STORAGE_PREFIX}song-draft`;
const ARRANGEMENT_DELAY_MS = 260;

export interface TrackedSection extends ArrangementSection {
  id: number;
}

let nextSectionId = 1;
function toTracked(sec: ArrangementSection): TrackedSection {
  return { id: nextSectionId++, layers: [...sec.layers], repeat: sec.repeat };
}

interface SavedSongDraft {
  name: string;
  arrangement: string;
}

function loadSongDraft(): SavedSongDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SONG_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSongDraft>;
    if (typeof parsed.arrangement === "string" || typeof parsed.name === "string") {
      return {
        name: typeof parsed.name === "string" ? parsed.name : "",
        arrangement: typeof parsed.arrangement === "string" ? parsed.arrangement : "",
      };
    }
  } catch {
    // Ignore unreadable drafts.
  }
  return null;
}

function saveSongDraft(name: string, arrangement: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SONG_DRAFT_KEY, JSON.stringify({ name, arrangement }));
  } catch {
    // Ignore storage quota errors.
  }
}

function orderInLanes(names: string[], lanes: string[]): string[] {
  return [...names].sort((a, b) => {
    const ia = lanes.indexOf(a);
    const ib = lanes.indexOf(b);
    return (ia < 0 ? Number.MAX_SAFE_INTEGER : ia) - (ib < 0 ? Number.MAX_SAFE_INTEGER : ib);
  });
}

let previewTimer: number | null = null;
let previewSeq = 0;

interface SongStore {
  name: string;
  arrangement: string;
  sections: TrackedSection[];
  lanes: string[];
  issue: string | null;

  init: () => void;
  setName: (name: string) => void;
  setText: (text: string, options?: { fresh?: boolean }) => void;
  openSong: (song: SongSummary) => void;
  clear: () => void;
  addLane: (patternName: string) => void;
  addSection: (layers?: string[], index?: number) => void;
  toggleCell: (lane: string, column: number) => void;
  stepRepeat: (column: number, delta: number) => void;
  moveSection: (from: number, to: number) => void;
  duplicateSection: (column: number) => void;
  removeSection: (column: number) => void;
  moveLane: (lane: string, delta: number) => void;
  removeLane: (lane: string) => void;
  previewArrangement: (immediate?: boolean) => Promise<void>;
  saveSong: () => Promise<void>;
  deleteSong: (targetName?: string) => Promise<void>;
}

function commitSections(
  set: (partial: Partial<SongStore>) => void,
  get: () => SongStore,
  sections: TrackedSection[],
  lanes: string[],
) {
  const orderedSections = sections.map((sec) => ({
    ...sec,
    layers: orderInLanes(sec.layers, lanes),
  }));
  const arrangement = arrangementText(orderedSections);
  saveSongDraft(get().name, arrangement);
  set({ sections: orderedSections, lanes, arrangement });
  void get().previewArrangement(false);
}

export const useSongStore = create<SongStore>((set, get) => ({
  name: "",
  arrangement: "",
  sections: [],
  lanes: [],
  issue: null,

  init: () => {
    const draft = loadSongDraft();
    if (draft && (draft.arrangement.trim() || draft.name.trim())) {
      set({ name: draft.name });
      get().setText(draft.arrangement, { fresh: true });
    }
  },

  setName: (name) => {
    set({ name });
    saveSongDraft(name, get().arrangement);
  },

  setText: (text, options) => {
    saveSongDraft(get().name, text);
    const parsed = parseArrangement(text);
    if (parsed.error !== undefined || !parsed.sections) {
      set({ arrangement: text });
      void get().previewArrangement(false);
      return;
    }

    const used: string[] = [];
    const seen = new Set<string>();
    for (const sec of parsed.sections) {
      for (const layer of sec.layers) {
        if (!seen.has(layer)) {
          seen.add(layer);
          used.push(layer);
        }
      }
    }

    const kept = options?.fresh ? [] : get().lanes.filter((lane) => seen.has(lane));
    const lanes = [...kept, ...used.filter((lane) => !kept.includes(lane))];
    const sections = parsed.sections.map(toTracked);
    set({ arrangement: text, sections, lanes });
    void get().previewArrangement(Boolean(options?.fresh));
  },

  openSong: (song) => {
    set({ name: song.name });
    get().setText(song.arrangement, { fresh: true });
  },

  clear: () => {
    saveSongDraft("", "");
    set({ name: "", arrangement: "", sections: [], lanes: [], issue: null });
  },

  addLane: (patternName) => {
    const lanes = get().lanes;
    if (lanes.includes(patternName)) return;
    set({ lanes: [...lanes, patternName] });
  },

  addSection: (layers = [], index) => {
    const lanes = [...get().lanes];
    for (const layer of layers) {
      if (!lanes.includes(layer)) lanes.push(layer);
    }
    const sections = [...get().sections];
    const insertAt = index ?? sections.length;
    sections.splice(insertAt, 0, toTracked({ layers, repeat: 1 }));
    commitSections(set, get, sections, lanes);
  },

  toggleCell: (lane, column) => {
    const target = get().sections[column];
    if (!target) return;
    const lanes = get().lanes.includes(lane) ? get().lanes : [...get().lanes, lane];
    const has = target.layers.includes(lane);
    const nextLayers = has
      ? target.layers.filter((l) => l !== lane)
      : orderInLanes([...target.layers, lane], lanes);
    const sections = get().sections.map((sec, idx) =>
      idx === column ? { ...sec, layers: nextLayers } : sec,
    );
    commitSections(set, get, sections, lanes);
  },

  stepRepeat: (column, delta) => {
    const target = get().sections[column];
    if (!target) return;
    const nextRepeat = Math.min(MAX_REPEAT, Math.max(1, target.repeat + delta));
    if (nextRepeat === target.repeat) return;
    const sections = get().sections.map((sec, idx) =>
      idx === column ? { ...sec, repeat: nextRepeat } : sec,
    );
    commitSections(set, get, sections, get().lanes);
  },

  moveSection: (from, to) => {
    const sections = [...get().sections];
    if (to < 0 || to >= sections.length || from < 0 || from >= sections.length || from === to) return;
    const [moved] = sections.splice(from, 1);
    if (!moved) return;
    sections.splice(to, 0, moved);
    commitSections(set, get, sections, get().lanes);
  },

  duplicateSection: (column) => {
    const target = get().sections[column];
    if (!target) return;
    const sections = [...get().sections];
    sections.splice(column + 1, 0, toTracked({ layers: target.layers, repeat: target.repeat }));
    commitSections(set, get, sections, get().lanes);
  },

  removeSection: (column) => {
    const sections = get().sections.filter((_, idx) => idx !== column);
    commitSections(set, get, sections, get().lanes);
  },

  moveLane: (lane, delta) => {
    const lanes = [...get().lanes];
    const from = lanes.indexOf(lane);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= lanes.length) return;
    const [moved] = lanes.splice(from, 1);
    if (!moved) return;
    lanes.splice(to, 0, moved);
    commitSections(set, get, get().sections, lanes);
  },

  removeLane: (lane) => {
    const lanes = get().lanes.filter((l) => l !== lane);
    const sections = get().sections.map((sec) => ({
      ...sec,
      layers: sec.layers.filter((l) => l !== lane),
    }));
    commitSections(set, get, sections, lanes);
  },

  previewArrangement: async (immediate = false) => {
    if (previewTimer !== null) window.clearTimeout(previewTimer);
    const run = async () => {
      const seq = ++previewSeq;
      const arrangement = get().arrangement.trim();
      if (!arrangement) {
        if (seq === previewSeq) set({ issue: null });
        return;
      }
      try {
        await command("arrangement", { arrangement });
        if (seq === previewSeq) set({ issue: null });
      } catch (err) {
        if (seq !== previewSeq) return;
        const msg = err instanceof CommandError || err instanceof Error ? err.message : String(err);
        set({ issue: msg });
      }
    };

    if (immediate) {
      await run();
      return;
    }
    previewTimer = window.setTimeout(() => {
      previewTimer = null;
      void run();
    }, ARRANGEMENT_DELAY_MS);
  },

  saveSong: async () => {
    const name = get().name.trim();
    const arrangement = get().arrangement.trim();
    if (!name) {
      studioToaster.error("Give the song a name before saving.");
      return;
    }
    if (!arrangement) {
      studioToaster.error("Write or arrange sections before saving.");
      return;
    }
    const res = await useStudioStore
      .getState()
      .runCommand("save_song", { name, arrangement }, "Save song failed");
    if (res !== null) {
      studioToaster.success(`Saved song '${name}'`);
      await useStudioStore.getState().refreshState();
    }
  },

  deleteSong: async (targetName) => {
    const name = (targetName ?? get().name).trim();
    if (!name) return;
    const res = await useStudioStore.getState().runCommand("delete", { name }, "Delete song failed");
    if (res !== null) {
      studioToaster.info(`Deleted song '${name}'`);
      if (get().name.trim() === name) {
        set({ name: "" });
      }
      await useStudioStore.getState().refreshState();
    }
  },
}));
