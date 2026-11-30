import { create } from "zustand";
import { CONTROL_TO_CHAPTER_MAP } from "@/domain/learn/control-registry";
import type { ControlHighlight, HardwareControlId, ScreenPreviewOverlay } from "@/domain/learn/types";
import { STORAGE_PREFIX } from "@/domain/storage";
import { useI18nStore } from "@/stores/i18n-store";

export type LearnViewMode = "step" | "full";
export type LearnDocLang = "zh-CN" | "en";

const ENTRY_STORAGE_KEY = `${STORAGE_PREFIX}learn.entryId`;
const COMPLETED_STORAGE_KEY = `${STORAGE_PREFIX}learn.completedSteps`;
const DEFAULT_ENTRY_ID = "7.1";

function readInitialDocLang(): LearnDocLang {
  return useI18nStore.getState().locale === "zh-CN" ? "zh-CN" : "en";
}

function readSavedEntryId(): string {
  if (typeof window === "undefined") return DEFAULT_ENTRY_ID;
  try {
    return window.localStorage.getItem(ENTRY_STORAGE_KEY) || DEFAULT_ENTRY_ID;
  } catch {
    return DEFAULT_ENTRY_ID;
  }
}

function saveEntryId(id: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ENTRY_STORAGE_KEY, id);
  } catch {
    // Ignore storage errors.
  }
}

function readSavedCompletedSteps(): Record<string, string[]> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(COMPLETED_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return {};
    const result: Record<string, string[]> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (Array.isArray(val) && val.every((item) => typeof item === "string")) {
        result[key] = val;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function saveCompletedSteps(data: Record<string, string[]>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(COMPLETED_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors.
  }
}

function resolveAvailableChapter(targetId: string, availableIds: ReadonlySet<string>): string {
  if (availableIds.size === 0 || availableIds.has(targetId)) return targetId;
  const parts = targetId.split(".");
  while (parts.length > 1) {
    parts.pop();
    const candidate = parts.join(".");
    if (availableIds.has(candidate)) return candidate;
  }
  return targetId;
}

export interface ReverseLookupNotice {
  controlId: HardwareControlId;
  chapterId: string;
}

interface LearnStore {
  selectedId: string;
  docLang: LearnDocLang;
  viewMode: LearnViewMode;
  activeStepIndex: number;
  baseHighlights: ControlHighlight[];
  hoveredHighlights: ControlHighlight[] | null;
  screenPreview: ScreenPreviewOverlay | null;
  reverseLookup: boolean;
  reverseLookupNotice: ReverseLookupNotice | null;
  completedSteps: Record<string, string[]>;
  availableChapterIds: ReadonlySet<string>;
  virtualControlSeq: number;
  lastVirtualControl: HardwareControlId | null;

  setAvailableChapterIds: (ids: readonly string[]) => void;
  selectChapter: (id: string) => void;
  setDocLang: (lang: LearnDocLang) => void;
  setViewMode: (mode: LearnViewMode) => void;
  setActiveStepIndex: (index: number) => void;
  setBaseHighlights: (highlights: ControlHighlight[]) => void;
  setHoveredHighlights: (highlights: ControlHighlight[] | null) => void;
  setScreenPreview: (preview: ScreenPreviewOverlay | null) => void;
  setReverseLookup: (enabled: boolean) => void;
  toggleReverseLookup: () => void;
  handleHardwareControlClick: (controlId: HardwareControlId) => void;
  emitVirtualControl: (controlId: HardwareControlId) => void;
  clearReverseLookupNotice: () => void;
  toggleStepCompleted: (chapterId: string, stepId: string, forceCompleted?: boolean) => void;
  resetLearnState: () => void;
}

export const useLearnStore = create<LearnStore>((set, get) => ({
  selectedId: readSavedEntryId(),
  docLang: readInitialDocLang(),
  viewMode: "step",
  activeStepIndex: 0,
  baseHighlights: [],
  hoveredHighlights: null,
  screenPreview: null,
  reverseLookup: false,
  reverseLookupNotice: null,
  completedSteps: readSavedCompletedSteps(),
  availableChapterIds: new Set<string>(),
  virtualControlSeq: 0,
  lastVirtualControl: null,

  setAvailableChapterIds: (ids) => {
    set({ availableChapterIds: new Set(ids) });
  },

  selectChapter: (id) => {
    saveEntryId(id);
    set({
      selectedId: id,
      activeStepIndex: 0,
      baseHighlights: [],
      hoveredHighlights: null,
      screenPreview: null,
    });
  },

  setDocLang: (docLang) => {
    set({ docLang });
  },

  setViewMode: (viewMode) => {
    set({ viewMode });
  },

  setActiveStepIndex: (activeStepIndex) => {
    set({ activeStepIndex: Math.max(0, activeStepIndex), hoveredHighlights: null });
  },

  setBaseHighlights: (baseHighlights) => {
    set({ baseHighlights });
  },

  setHoveredHighlights: (hoveredHighlights) => {
    set({ hoveredHighlights });
  },

  setScreenPreview: (screenPreview) => {
    set({ screenPreview });
  },

  setReverseLookup: (reverseLookup) => {
    set({
      reverseLookup,
      reverseLookupNotice: reverseLookup ? get().reverseLookupNotice : null,
    });
  },

  toggleReverseLookup: () => {
    const next = !get().reverseLookup;
    set({
      reverseLookup: next,
      reverseLookupNotice: next ? get().reverseLookupNotice : null,
    });
  },

  handleHardwareControlClick: (controlId) => {
    const { reverseLookup, availableChapterIds } = get();
    if (!reverseLookup) return;
    const mapped = CONTROL_TO_CHAPTER_MAP[controlId];
    const resolved = resolveAvailableChapter(mapped, availableChapterIds);
    saveEntryId(resolved);
    set({
      selectedId: resolved,
      activeStepIndex: 0,
      hoveredHighlights: null,
      screenPreview: null,
      baseHighlights: [{ id: controlId, intent: "press" }],
      reverseLookupNotice: { controlId, chapterId: resolved },
    });
  },

  clearReverseLookupNotice: () => {
    set({ reverseLookupNotice: null });
  },

  emitVirtualControl: (controlId) => {
    set((s) => ({
      virtualControlSeq: s.virtualControlSeq + 1,
      lastVirtualControl: controlId,
    }));
  },

  toggleStepCompleted: (chapterId, stepId, forceCompleted) => {
    const prevMap = get().completedSteps;
    const prevList = prevMap[chapterId] ?? [];
    const exists = prevList.includes(stepId);
    const shouldAdd = forceCompleted ?? !exists;
    if (shouldAdd === exists) return;

    const nextList = shouldAdd ? [...prevList, stepId] : prevList.filter((item) => item !== stepId);
    const nextMap = { ...prevMap, [chapterId]: nextList };
    saveCompletedSteps(nextMap);
    set({ completedSteps: nextMap });
  },

  resetLearnState: () => {
    set({
      selectedId: DEFAULT_ENTRY_ID,
      docLang: readInitialDocLang(),
      viewMode: "step",
      activeStepIndex: 0,
      baseHighlights: [],
      hoveredHighlights: null,
      screenPreview: null,
      reverseLookup: false,
      reverseLookupNotice: null,
      completedSteps: {},
      availableChapterIds: new Set<string>(),
      virtualControlSeq: 0,
      lastVirtualControl: null,
    });
  },
}));
