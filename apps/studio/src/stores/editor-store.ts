import { padToNote } from "@ep133/core/device";
import {
  addTrack,
  cloneModel,
  emptyModel,
  modelFromPattern,
  modelToText,
  normaliseHolds,
  type PatternModel,
  patternLength,
} from "@ep133/core/model";
import { create } from "zustand";
import { CommandError, command } from "@/api/client";
import type { CheckPatternResult, NotationIssue } from "@/api/types";
import { getBrowserSynth } from "@/audio/synth-singleton";
import { studioToaster } from "@/components/ui/toast";
import { roleForName, roleForPad, roleForTrack } from "@/domain/roles";
import { STORAGE_PREFIX } from "@/domain/storage";
import { computeActiveStep, realtimeBus } from "@/stores/realtime-bus";
import { useStudioStore } from "@/stores/studio-store";

export type EditorTab = "grid" | "score" | "text";

const DRAFT_KEY = `${STORAGE_PREFIX}draft`;
const KBD_PADS_KEY = `${STORAGE_PREFIX}kbdPads`;
const HISTORY_LIMIT = 60;
const CHECK_DELAY_MS = 260;
const LIVE_REQUEUE_DELAY_MS = 250;

function readInitialKeyboardPads(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(KBD_PADS_KEY) === "1";
  } catch {
    return false;
  }
}

interface SavedDraft {
  name: string;
  text: string;
}

function loadDraft(): SavedDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedDraft>;
    if (typeof parsed.text === "string" && parsed.text.trim()) {
      return { name: typeof parsed.name === "string" ? parsed.name : "", text: parsed.text };
    }
  } catch {
    // Ignore malformed draft in storage.
  }
  return null;
}

function saveDraft(name: string, text: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify({ name, text }));
  } catch {
    // Ignore storage quota errors.
  }
}

let checkTimer: number | null = null;
let liveTimer: number | null = null;
let checkSequence = 0;

interface EditorStore {
  name: string;
  text: string;
  model: PatternModel | null;
  pattern: CheckPatternResult | null;
  issues: NotationIssue[];
  warnings: string[];
  stale: boolean;
  tab: EditorTab;
  brush: string;
  highlightedPad: string | null;
  keyboardPads: boolean;
  history: string[];
  future: string[];

  init: () => void;
  setName: (name: string) => void;
  setTab: (tab: EditorTab) => void;
  setBrush: (brush: string) => void;
  setHighlightedPad: (pad: string | null) => void;
  toggleKeyboardPads: (enabled?: boolean) => void;
  recordPadHit: (padLabel: string) => void;
  setText: (text: string, source: "grid" | "text" | "load") => void;
  editModel: (change: (draft: PatternModel) => unknown) => void;
  commitModel: (edited: PatternModel) => void;
  checkText: () => Promise<void>;
  loadPattern: (name: string, text: string) => void;
  newPattern: () => void;
  savePattern: () => Promise<void>;
  undo: () => void;
  redo: () => void;
  stepTempo: (delta: number) => void;
  auditionTrack: (index: number) => Promise<void>;
  auditionPad: (label: string) => Promise<void>;
}

const initialModel = emptyModel();
const initialText = modelToText(initialModel);

export const useEditorStore = create<EditorStore>((set, get) => ({
  name: "",
  text: initialText,
  model: initialModel,
  pattern: null,
  issues: [],
  warnings: [],
  stale: false,
  tab: "grid",
  brush: "cycle",
  highlightedPad: null,
  keyboardPads: readInitialKeyboardPads(),
  history: [],
  future: [],

  init: () => {
    const draft = loadDraft();
    if (draft) {
      set({ name: draft.name, text: draft.text });
    } else {
      const m = emptyModel();
      set({ name: "", text: modelToText(m), model: m });
    }
    void get().checkText();
  },

  setName: (name) => {
    set({ name });
    saveDraft(name, get().text);
  },

  setTab: (tab) => set({ tab }),
  setBrush: (brush) => set({ brush }),
  setHighlightedPad: (pad) => set({ highlightedPad: pad }),
  toggleKeyboardPads: (enabled) => {
    const next = enabled ?? !get().keyboardPads;
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(KBD_PADS_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage quota errors.
      }
    }
    set({ keyboardPads: next });
  },
  recordPadHit: (padLabel) => {
    const studio = useStudioStore.getState();
    const { text, name } = get();
    const activeStep = computeActiveStep(studio.pass, text, name);
    const targetStep = activeStep ?? 0;
    const note = padToNote(padLabel);
    get().editModel((draft) => {
      let track = draft.tracks.find(
        (t) =>
          t.target?.label === padLabel ||
          (note >= 0 && t.target?.note === note) ||
          t.name.toUpperCase() === padLabel.toUpperCase(),
      );
      if (!track) {
        addTrack(draft, padLabel, false);
        track = draft.tracks[draft.tracks.length - 1];
      }
      if (!track) return false;
      const totalLen = Math.max(1, patternLength(draft));
      while (track.symbols.length < totalLen) {
        track.symbols.push(".");
      }
      const idx = targetStep % track.symbols.length;
      track.symbols[idx] = "x";
      normaliseHolds(track.symbols);
    });
  },

  setText: (text, source) => {
    set({ text });
    saveDraft(get().name, text);
    if (checkTimer !== null) window.clearTimeout(checkTimer);
    checkTimer = window.setTimeout(
      () => {
        checkTimer = null;
        void get().checkText();
      },
      source === "text" ? CHECK_DELAY_MS : 0,
    );
  },

  editModel: (change) => {
    const current = get().model;
    if (!current) return;
    const edited = cloneModel(current);
    if (change(edited) === false) return;
    get().commitModel(edited);
  },

  commitModel: (edited) => {
    const prevText = get().text;
    const nextHistory = [...get().history, prevText];
    if (nextHistory.length > HISTORY_LIMIT) nextHistory.shift();
    set({
      model: edited,
      history: nextHistory,
      future: [],
    });
    get().setText(modelToText(edited), "grid");
  },

  checkText: async () => {
    const seq = ++checkSequence;
    const text = get().text;
    try {
      const pattern = await command("check", { text });
      if (seq !== checkSequence) return;
      set({
        pattern,
        model: modelFromPattern(pattern),
        issues: [],
        warnings: pattern.warnings ?? [],
        stale: false,
      });

      const studio = useStudioStore.getState();
      if (studio.playingMark === "pattern" && studio.pass) {
        if (liveTimer !== null) window.clearTimeout(liveTimer);
        liveTimer = window.setTimeout(() => {
          liveTimer = null;
          const latestStudio = useStudioStore.getState();
          if (latestStudio.playingMark === "pattern") {
            void latestStudio.runCommand("play", {
              what: get().text,
              loop: latestStudio.loop,
            });
          }
        }, LIVE_REQUEUE_DELAY_MS);
      }
    } catch (err) {
      if (seq !== checkSequence) return;
      if (err instanceof CommandError) {
        set({
          issues: err.issues.length > 0 ? err.issues : [{ line: 0, column: null, message: err.message }],
          warnings: [],
          stale: true,
        });
      } else {
        set({
          issues: [{ line: 0, column: null, message: err instanceof Error ? err.message : String(err) }],
          warnings: [],
          stale: true,
        });
      }
    }
  },

  loadPattern: (name, text) => {
    const prev = get().text;
    const nextHistory = [...get().history, prev];
    if (nextHistory.length > HISTORY_LIMIT) nextHistory.shift();
    set({
      name: name || "",
      history: nextHistory,
      future: [],
    });
    get().setText(text, "load");
  },

  newPattern: () => {
    const fresh = emptyModel();
    const prev = get().text;
    const nextHistory = [...get().history, prev];
    if (nextHistory.length > HISTORY_LIMIT) nextHistory.shift();
    set({
      name: "",
      model: fresh,
      history: nextHistory,
      future: [],
    });
    get().setText(modelToText(fresh), "load");
  },

  savePattern: async () => {
    const name = get().name.trim();
    const text = get().text;
    if (!name) {
      studioToaster.error("Give the pattern a name before saving.");
      return;
    }
    if (!text.trim()) {
      studioToaster.error("Pattern is empty.");
      return;
    }
    const res = await useStudioStore
      .getState()
      .runCommand("save_pattern", { name, text }, "Save pattern failed");
    if (res !== null) {
      studioToaster.success(`Saved pattern '${name}'`);
      await useStudioStore.getState().refreshState();
    }
  },

  undo: () => {
    const { history, text, future } = get();
    if (history.length === 0) return;
    const nextHistory = [...history];
    const previous = nextHistory.pop();
    if (previous === undefined) return;
    set({
      history: nextHistory,
      future: [...future, text],
    });
    get().setText(previous, "load");
  },

  redo: () => {
    const { history, text, future } = get();
    if (future.length === 0) return;
    const nextFuture = [...future];
    const restored = nextFuture.pop();
    if (restored === undefined) return;
    const nextHistory = [...history, text];
    if (nextHistory.length > HISTORY_LIMIT) nextHistory.shift();
    set({
      history: nextHistory,
      future: nextFuture,
    });
    get().setText(restored, "load");
  },

  stepTempo: (delta) => {
    get().editModel((m) => {
      const next = Math.max(40, Math.min(240, Math.round(m.bpm + delta)));
      if (next === m.bpm) return false;
      m.bpm = next;
    });
  },

  auditionTrack: async (index) => {
    const track = get().model?.tracks[index];
    if (!track) return;
    const studio = useStudioStore.getState();
    if (studio.server?.connection.connected) {
      const sound = track.target ? track.target.label : track.name;
      const note =
        track.target?.kind === "channel"
          ? (track.notes.trim().split(/\s+/)[0] || "C1").split("+")[0]
          : undefined;
      await studio.runCommand("audition", { sound, note: note ?? null }, "Audition failed");
      return;
    }
    if (!studio.browserSound) {
      studioToaster.info("Not connected. Connect EP-133 or enable Browser sound.");
      return;
    }
    const midiNote = track.target?.note ?? 36;
    getBrowserSynth().trigger(roleForTrack(track), 100, midiNote);
    emitLocalNoteFlash(midiNote, 100);
  },

  auditionPad: async (label) => {
    const studio = useStudioStore.getState();
    if (studio.server?.connection.connected) {
      await studio.runCommand("audition", { sound: label }, "Audition failed");
      return;
    }
    if (!studio.browserSound) {
      studioToaster.info("Not connected. Connect EP-133 or enable Browser sound.");
      return;
    }
    const note = padToNote(label);
    const kitPad = studio.server?.kit.pads.find((p) => p.pad === label);
    const alias = kitPad?.project_1_sound ?? kitPad?.aliases[0];
    const role = (alias ? roleForName(alias) : null) ?? roleForPad(label);
    getBrowserSynth().trigger(role, 100, note);
    if (note >= 0) emitLocalNoteFlash(note, 100);
  },
}));

function emitLocalNoteFlash(note: number, velocity: number): void {
  const now = Date.now() / 1000;
  realtimeBus.emitNote({ type: "note", time: now, on: true, note, channel: 1, velocity });
  if (typeof window !== "undefined") {
    window.setTimeout(() => {
      realtimeBus.emitNote({
        type: "note",
        time: Date.now() / 1000,
        on: false,
        note,
        channel: 1,
        velocity: 0,
      });
    }, 100);
  }
}
