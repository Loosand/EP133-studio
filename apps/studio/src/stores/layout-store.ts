import { create } from "zustand";
import { STORAGE_PREFIX } from "@/domain/storage";

export type ViewId = "beat" | "song" | "sounds" | "device" | "learn";
export type ModuleId =
  | "ep-unit"
  | "editor"
  | "patterns"
  | "song"
  | "parts"
  | "export"
  | "pads"
  | "sample-library"
  | "designer"
  | "packs"
  | "identity"
  | "device-pads"
  | "midi"
  | "backup"
  | "learn-unit"
  | "tutorial";
export type ModuleSpan = 1 | 2 | 3;

export interface ModuleMeta {
  id: ModuleId;
  index: string;
  title: string;
  subtitle: string;
  defaultSpan: ModuleSpan;
}

export interface ViewLayoutState {
  order: ModuleId[];
  hidden: ModuleId[];
  collapsed: Partial<Record<ModuleId, boolean>>;
  spans: Partial<Record<ModuleId, ModuleSpan>>;
}

export const MODULE_CATALOG: Record<ModuleId, ModuleMeta> = {
  "ep-unit": {
    id: "ep-unit",
    index: "01",
    title: "EP-133 K.O. II",
    subtitle: "Interactive hardware surface",
    defaultSpan: 1,
  },
  editor: {
    id: "editor",
    index: "02",
    title: "Pattern Grid",
    subtitle: "Step lanes & live playhead",
    defaultSpan: 2,
  },
  patterns: {
    id: "patterns",
    index: "03",
    title: "Patterns",
    subtitle: "Library & device commits",
    defaultSpan: 3,
  },
  song: {
    id: "song",
    index: "01",
    title: "Song Timeline",
    subtitle: "Ordered sections & bars",
    defaultSpan: 3,
  },
  parts: {
    id: "parts",
    index: "02",
    title: "Song Parts",
    subtitle: "Roles & pattern mix",
    defaultSpan: 2,
  },
  export: {
    id: "export",
    index: "03",
    title: "Export & Saved Songs",
    subtitle: "MIDI, MusicXML & snapshots",
    defaultSpan: 1,
  },
  pads: {
    id: "pads",
    index: "01",
    title: "Pad Map",
    subtitle: "Groups A–D & slot assignments",
    defaultSpan: 1,
  },
  "sample-library": {
    id: "sample-library",
    index: "",
    title: "Sample Library",
    subtitle: "Browse, audition and assign device samples",
    defaultSpan: 3,
  },
  designer: {
    id: "designer",
    index: "02",
    title: "Sound Designer",
    subtitle: "Synthesize, vary & upload",
    defaultSpan: 2,
  },
  packs: {
    id: "packs",
    index: "03",
    title: "Sound Packs",
    subtitle: "Browse, install & chop",
    defaultSpan: 3,
  },
  identity: {
    id: "identity",
    index: "01",
    title: "Device Identity",
    subtitle: "Port, clock & active project",
    defaultSpan: 1,
  },
  "device-pads": {
    id: "device-pads",
    index: "02",
    title: "Pad Bank Snapshot",
    subtitle: "Assigned samples per pad",
    defaultSpan: 1,
  },
  midi: {
    id: "midi",
    index: "03",
    title: "MIDI Monitor",
    subtitle: "Live pad & clock feed",
    defaultSpan: 1,
  },
  backup: {
    id: "backup",
    index: "04",
    title: "Backup & Aliases",
    subtitle: "Device snapshot & sound aliases",
    defaultSpan: 3,
  },
  "learn-unit": {
    id: "learn-unit",
    index: "01",
    title: "EP-133 K.O. II",
    subtitle: "Linked hardware surface & key highlights",
    defaultSpan: 1,
  },
  tutorial: {
    id: "tutorial",
    index: "02",
    title: "Official Interactive Guide",
    subtitle: "Step-by-step OS 2.5 manual & demos",
    defaultSpan: 2,
  },
};

export const VIEW_DEFAULT_ORDER: Record<ViewId, ModuleId[]> = {
  beat: ["ep-unit", "editor", "patterns"],
  song: ["song", "parts", "export"],
  sounds: ["sample-library", "pads", "designer", "packs"],
  device: ["identity", "device-pads", "midi", "backup"],
  learn: ["learn-unit", "tutorial"],
};

function defaultViewLayout(view: ViewId): ViewLayoutState {
  const order = [...VIEW_DEFAULT_ORDER[view]];
  const spans: Partial<Record<ModuleId, ModuleSpan>> = {};
  for (const id of order) {
    spans[id] = MODULE_CATALOG[id].defaultSpan;
  }
  return { order, hidden: [], collapsed: {}, spans };
}

function layoutStorageKey(view: ViewId): string {
  return `${STORAGE_PREFIX}layout.v3.${view}`;
}

function loadViewLayout(view: ViewId): ViewLayoutState {
  const fallback = defaultViewLayout(view);
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(layoutStorageKey(view));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ViewLayoutState>;
    const allowed = new Set(VIEW_DEFAULT_ORDER[view]);
    const seen = new Set<ModuleId>();
    const order: ModuleId[] = [];
    if (Array.isArray(parsed.order)) {
      for (const id of parsed.order) {
        if (allowed.has(id) && !seen.has(id)) {
          order.push(id);
          seen.add(id);
        }
      }
    }
    for (const id of VIEW_DEFAULT_ORDER[view]) {
      if (!seen.has(id)) order.push(id);
    }
    const hidden = Array.isArray(parsed.hidden)
      ? parsed.hidden.filter((id): id is ModuleId => allowed.has(id))
      : [];
    const spans: Partial<Record<ModuleId, ModuleSpan>> = { ...fallback.spans };
    if (parsed.spans) {
      for (const [key, val] of Object.entries(parsed.spans)) {
        if (allowed.has(key as ModuleId) && (val === 1 || val === 2 || val === 3)) {
          spans[key as ModuleId] = val;
        }
      }
    }
    return {
      order,
      hidden,
      collapsed: parsed.collapsed ?? {},
      spans,
    };
  } catch {
    return fallback;
  }
}

function saveViewLayout(view: ViewId, state: ViewLayoutState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(layoutStorageKey(view), JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

interface LayoutStore {
  editing: boolean;
  views: Record<ViewId, ViewLayoutState>;
  setEditing: (editing: boolean) => void;
  toggleEditing: () => void;
  moveModule: (view: ViewId, id: ModuleId, dir: -1 | 1) => void;
  setModuleSpan: (view: ViewId, id: ModuleId, span: ModuleSpan) => void;
  toggleCollapse: (view: ViewId, id: ModuleId) => void;
  hideModule: (view: ViewId, id: ModuleId) => void;
  showModule: (view: ViewId, id: ModuleId) => void;
  resetView: (view: ViewId) => void;
}

function updateView(
  state: LayoutStore,
  view: ViewId,
  updater: (prev: ViewLayoutState) => ViewLayoutState,
): Partial<LayoutStore> {
  const nextView = updater(state.views[view]);
  saveViewLayout(view, nextView);
  return {
    views: {
      ...state.views,
      [view]: nextView,
    },
  };
}

export const useLayoutStore = create<LayoutStore>((set) => ({
  editing: false,
  views: {
    beat: loadViewLayout("beat"),
    song: loadViewLayout("song"),
    sounds: loadViewLayout("sounds"),
    device: loadViewLayout("device"),
    learn: loadViewLayout("learn"),
  },
  setEditing: (editing) => set({ editing }),
  toggleEditing: () => set((s) => ({ editing: !s.editing })),
  moveModule: (view, id, dir) =>
    set((s) =>
      updateView(s, view, (prev) => {
        const visible = prev.order.filter((item) => !prev.hidden.includes(item));
        const idx = visible.indexOf(id);
        const swapWith = visible[idx + dir];
        if (idx < 0 || !swapWith) return prev;
        const nextOrder = [...prev.order];
        const a = nextOrder.indexOf(id);
        const b = nextOrder.indexOf(swapWith);
        nextOrder[a] = swapWith;
        nextOrder[b] = id;
        return { ...prev, order: nextOrder };
      }),
    ),
  setModuleSpan: (view, id, span) =>
    set((s) =>
      updateView(s, view, (prev) => ({
        ...prev,
        spans: { ...prev.spans, [id]: span },
      })),
    ),
  toggleCollapse: (view, id) =>
    set((s) =>
      updateView(s, view, (prev) => ({
        ...prev,
        collapsed: { ...prev.collapsed, [id]: !prev.collapsed[id] },
      })),
    ),
  hideModule: (view, id) =>
    set((s) =>
      updateView(s, view, (prev) => ({
        ...prev,
        hidden: prev.hidden.includes(id) ? prev.hidden : [...prev.hidden, id],
      })),
    ),
  showModule: (view, id) =>
    set((s) =>
      updateView(s, view, (prev) => ({
        ...prev,
        hidden: prev.hidden.filter((item) => item !== id),
      })),
    ),
  resetView: (view) => set((s) => updateView(s, view, () => defaultViewLayout(view))),
}));
