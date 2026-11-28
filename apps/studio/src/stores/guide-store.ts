import { create } from "zustand";
import { STORAGE_PREFIX } from "@/domain/storage";

export type GuideTab = "lessons" | "workflow" | "screen" | "combos";

const LESSONS_DONE_KEY = `${STORAGE_PREFIX}lessonsDone`;

function readCompletedLessons(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LESSONS_DONE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function saveCompletedLessons(ids: string[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LESSONS_DONE_KEY, JSON.stringify(ids));
  } catch {
    // Ignore storage quota errors in restricted environments.
  }
}

interface GuideStore {
  open: boolean;
  tab: GuideTab;
  activeLessonId: string;
  completedLessons: string[];

  openGuide: (tab?: GuideTab) => void;
  setOpen: (open: boolean) => void;
  setTab: (tab: GuideTab) => void;
  setActiveLesson: (id: string) => void;
  toggleLessonDone: (id: string) => void;
}

export const useGuideStore = create<GuideStore>((set, get) => ({
  open: false,
  tab: "lessons",
  activeLessonId: "l1-beat",
  completedLessons: readCompletedLessons(),

  openGuide: (tab) =>
    set((s) => ({
      open: true,
      tab: tab ?? s.tab,
    })),

  setOpen: (open) => set({ open }),
  setTab: (tab) => set({ tab }),
  setActiveLesson: (id) => set({ activeLessonId: id }),

  toggleLessonDone: (id) => {
    const prev = get().completedLessons;
    const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
    saveCompletedLessons(next);
    set({ completedLessons: next });
  },
}));
