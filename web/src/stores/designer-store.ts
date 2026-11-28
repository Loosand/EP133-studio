import { create } from "zustand";
import { command } from "@/api/client";
import type {
  DesignLibrary,
  DesignPreview,
  DesignSchema,
  KitItem,
  KitStatus,
  ParamSpec,
  SoundDesign,
  SourceAudio,
  SourceEdit,
  SourceInfo,
} from "@/api/types";
import { Ep133Recorder } from "@/audio/ep133-recorder";
import { type AudioOutputDevice, bufferToWav, bytesToBase64, getPreviewOutput } from "@/audio/preview-output";
import { studioToaster } from "@/components/ui/toast";
import { realtimeBus } from "@/stores/realtime-bus";
import { useStudioStore } from "@/stores/studio-store";

export type DesignerTab = "design" | "sample" | "kit";

export const LOCK_CHOICES: ReadonlyArray<readonly [string, string]> = [
  ["layers.*.params", "engines"],
  ["layers.*.amp", "envelopes"],
  ["layers.*.pitch", "pitch"],
  ["layers.*.filter", "filters"],
  ["effects", "effects"],
];

const EMPTY_LIBRARY: DesignLibrary = { designs: [], sources: [] };
const RENDER_DELAY_MS = 100;
const MAX_RECORD_SECONDS = 60;

let nextUid = 1;
function makeKey(prefix: string): string {
  nextUid += 1;
  return `${prefix}-${nextUid}`;
}

export function defaultsOf(specs: ParamSpec[]): Record<string, number | string> {
  const out: Record<string, number | string> = {};
  for (const spec of specs) {
    out[spec.name] = spec.default;
  }
  return out;
}

function buildKeysForDesign(design: SoundDesign): {
  layerKeys: string[];
  effectKeys: string[];
  lfoKeys: Record<string, string[]>;
} {
  const layerKeys = design.layers.map(() => makeKey("layer"));
  const effectKeys = design.effects.map(() => makeKey("fx"));
  const lfoKeys: Record<string, string[]> = {};
  design.layers.forEach((layer, idx) => {
    const key = layerKeys[idx];
    if (key) {
      lfoKeys[key] = layer.lfos.map(() => makeKey("lfo"));
    }
  });
  return { layerKeys, effectKeys, lfoKeys };
}

function syncKeysWithDesign(
  design: SoundDesign,
  prevLayerKeys: string[],
  prevEffectKeys: string[],
  prevLfoKeys: Record<string, string[]>,
): {
  layerKeys: string[];
  effectKeys: string[];
  lfoKeys: Record<string, string[]>;
} {
  const layerKeys = design.layers.map((_, i) => prevLayerKeys[i] ?? makeKey("layer"));
  const effectKeys = design.effects.map((_, i) => prevEffectKeys[i] ?? makeKey("fx"));
  const lfoKeys: Record<string, string[]> = {};
  design.layers.forEach((layer, i) => {
    const lk = layerKeys[i];
    if (!lk) return;
    const existing = prevLfoKeys[lk] ?? [];
    lfoKeys[lk] = layer.lfos.map((_, li) => existing[li] ?? makeKey("lfo"));
  });
  return { layerKeys, effectKeys, lfoKeys };
}

export interface DesignMutateOptions {
  structural?: boolean;
  immediate?: boolean;
  layerKeys?: string[];
  effectKeys?: string[];
  lfoKeys?: Record<string, string[]>;
}

interface KitProgressState {
  visible: boolean;
  pct: number;
  text: string;
  error: boolean;
}

const INITIAL_KIT_PROGRESS: KitProgressState = {
  visible: false,
  pct: 0,
  text: "",
  error: false,
};

interface DesignerStore {
  loaded: boolean;
  loading: boolean;
  schema: DesignSchema | null;
  library: DesignLibrary;
  tab: DesignerTab;

  // Design tab state
  design: SoundDesign | null;
  layerKeys: string[];
  effectKeys: string[];
  lfoKeys: Record<string, string[]>;
  savedName: string | null;
  preview: DesignPreview | null;
  previewBuffer: AudioBuffer | null;
  rendering: boolean;
  playing: boolean;
  hold: boolean;
  uploading: boolean;
  statusText: string;
  variations: SoundDesign[];
  varyAmount: number;
  varyLocks: string[];
  morphTarget: string;
  morphT: number;
  outputs: AudioOutputDevice[];
  selectedSinkId: string;

  // Sample tab state
  selectedSourceId: string | null;
  sourceAudio: SourceAudio | null;
  sourceBuffer: AudioBuffer | null;
  sourceEdits: SourceEdit[];
  sourcePlaying: boolean;
  chopMode: "onset" | "even";
  chopCount: number;
  chopSensitivity: number;
  slices: SourceInfo[];
  sliceMarkers: number[];
  chopSummary: string;
  recording: boolean;
  bouncing: boolean;
  samplerStatus: string;

  // Kit tab state
  kitStyle: string | null;
  kitItems: KitItem[];
  kitLoading: boolean;
  kitProgress: KitProgressState;

  // Actions
  subscribeEvents: () => () => void;
  loadInitial: () => Promise<void>;
  refreshLibrary: () => Promise<void>;
  refreshOutputs: () => Promise<void>;
  setTab: (tab: DesignerTab) => void;
  startFrom: (value: string) => Promise<void>;
  openDesign: (
    design: SoundDesign,
    options?: { saved?: string | null; switchTab?: boolean },
  ) => Promise<void>;
  setDesignName: (name: string) => void;
  updateDesign: (updater: (draft: SoundDesign) => void, options?: DesignMutateOptions) => void;
  renderPreview: (options?: { playOnDone?: boolean }) => Promise<void>;
  playPreview: (options?: { hold?: boolean }) => void;
  stopPreview: () => void;
  setHold: (hold: boolean) => void;
  soloLayer: (layerIndex: number) => Promise<void>;
  selectSink: (sinkId: string) => Promise<void>;
  saveDesign: (name?: string) => Promise<void>;
  deleteSavedDesign: () => Promise<void>;
  varyDesign: () => Promise<void>;
  setVaryAmount: (amount: number) => void;
  toggleVaryLock: (path: string) => void;
  auditionVariation: (variation: SoundDesign) => Promise<void>;
  setMorphTarget: (target: string) => void;
  setMorphT: (t: number) => void;
  morphDesign: () => Promise<void>;
  uploadDesign: (slot?: number | null) => Promise<boolean>;

  // Sample actions
  selectSource: (id: string, edits?: SourceEdit[]) => Promise<void>;
  addSourceEdit: (edit: SourceEdit) => Promise<void>;
  removeSourceEdit: (index: number) => Promise<void>;
  keepSourceEdits: () => Promise<SourceInfo | null>;
  designWithSource: () => Promise<void>;
  uploadCurrentSource: () => Promise<void>;
  deleteCurrentSource: () => Promise<void>;
  playSource: (selection?: { start: number; end: number } | null) => void;
  stopSource: () => void;
  setChopMode: (mode: "onset" | "even") => void;
  setChopCount: (count: number) => void;
  setChopSensitivity: (sensitivity: number) => void;
  chopCurrentSource: () => Promise<void>;
  uploadSlices: () => Promise<void>;
  loadAudioFile: (file: File) => Promise<void>;
  startRecording: (maxSeconds?: number) => Promise<void>;
  stopRecording: (options?: { save?: boolean }) => Promise<AudioBuffer | null>;
  bouncePlayable: (choice: string) => Promise<void>;
  setSamplerStatus: (text: string) => void;

  // Kit actions
  chooseKitStyle: (style: string) => Promise<void>;
  auditionKitItem: (item: KitItem) => Promise<void>;
  uploadKit: () => Promise<void>;
  refreshKitStatus: () => Promise<void>;
}

let inFlightInit: Promise<void> | null = null;
let renderTimer: number | null = null;
let similarTimer: number | null = null;
let renderSeq = 0;
let activeRecorder: Ep133Recorder | null = null;
function getActiveRecorder(): Ep133Recorder | null {
  return activeRecorder;
}
let recordRaf = 0;
const kitPreviewCache = new Map<string, AudioBuffer>();

async function resolveStartingPoint(value: string): Promise<{ design: SoundDesign; saved: string | null }> {
  const sep = value.indexOf(":");
  const kind = sep >= 0 ? value.slice(0, sep) : value;
  const name = sep >= 0 ? value.slice(sep + 1) : "";
  if (kind === "preset") {
    return { design: await command("design_preset", { name }), saved: null };
  }
  if (kind === "saved") {
    return { design: await command("design_get", { name }), saved: name };
  }
  return { design: await command("design_new", {}), saved: null };
}

function firstPresetValue(schema: DesignSchema | null): string {
  if (!schema) return "";
  for (const names of Object.values(schema.presets)) {
    const first = names[0];
    if (first) return `preset:${first}`;
  }
  return "";
}

function kitEventToProgress(event: {
  stage: "start" | "progress" | "done" | "error";
  first?: number;
  total?: number;
  done?: number;
  slot?: number;
  pad?: string;
  message?: string;
}): KitProgressState {
  const first = event.first ?? 1;
  const total = Math.max(1, event.total ?? 12);
  const done = event.done ?? 0;
  if (event.stage === "start") {
    return {
      visible: true,
      pct: 0,
      text: `Uploading to slots ${first}–${first + total - 1}…`,
      error: false,
    };
  }
  if (event.stage === "progress") {
    return {
      visible: true,
      pct: Math.round((done / total) * 100),
      text: `${done} of ${total} uploaded${event.slot ? ` · ${event.pad ?? ""} → slot ${event.slot}` : ""}`,
      error: false,
    };
  }
  if (event.stage === "done") {
    return {
      visible: true,
      pct: 100,
      text: `Done: slots ${first}–${first + total - 1}. On EP-133: SOUND, hold pad, − / + to its slot.`,
      error: false,
    };
  }
  return {
    visible: true,
    pct: 0,
    text: `Stopped at slot ${event.slot ?? "?"}: ${event.message ?? "upload error"}`,
    error: true,
  };
}

export const useDesignerStore = create<DesignerStore>((set, get) => ({
  loaded: false,
  loading: false,
  schema: null,
  library: EMPTY_LIBRARY,
  tab: "design",

  design: null,
  layerKeys: [],
  effectKeys: [],
  lfoKeys: {},
  savedName: null,
  preview: null,
  previewBuffer: null,
  rendering: false,
  playing: false,
  hold: false,
  uploading: false,
  statusText: "",
  variations: [],
  varyAmount: 0.25,
  varyLocks: [],
  morphTarget: "",
  morphT: 0.5,
  outputs: [],
  selectedSinkId: getPreviewOutput().getSinkId(),

  selectedSourceId: null,
  sourceAudio: null,
  sourceBuffer: null,
  sourceEdits: [],
  sourcePlaying: false,
  chopMode: "onset",
  chopCount: 8,
  chopSensitivity: 50,
  slices: [],
  sliceMarkers: [],
  chopSummary: "",
  recording: false,
  bouncing: false,
  samplerStatus: "",

  kitStyle: null,
  kitItems: [],
  kitLoading: false,
  kitProgress: INITIAL_KIT_PROGRESS,

  subscribeEvents: () => {
    const unsub = realtimeBus.onServerEvent((event) => {
      if (event.type === "design" && event.design) {
        void get()
          .openDesign(event.design, { switchTab: true })
          .then(() => {
            studioToaster.info(`Opened “${event.design.name}” in the designer.`);
          });
      } else if (event.type === "designs") {
        void get().refreshLibrary();
      } else if (event.type === "kit") {
        set({ kitProgress: kitEventToProgress(event) });
        if (event.stage === "done") {
          void useStudioStore.getState().refreshState();
        }
      }
    });
    return () => {
      unsub();
      if (renderTimer !== null) {
        window.clearTimeout(renderTimer);
        renderTimer = null;
      }
      if (similarTimer !== null) {
        window.clearTimeout(similarTimer);
        similarTimer = null;
      }
      if (recordRaf) {
        cancelAnimationFrame(recordRaf);
        recordRaf = 0;
      }
    };
  },

  loadInitial: async () => {
    if (inFlightInit) return inFlightInit;
    set({ loading: true });
    inFlightInit = (async () => {
      try {
        const [schema, library] = await Promise.all([
          command("design_schema", {}),
          command("design_library", {}),
        ]);
        const presetCandidate =
          schema.presets.drums?.[0] ?? schema.presets[Object.keys(schema.presets)[0] ?? ""]?.[0] ?? "kick";
        set({
          schema,
          library,
          morphTarget: firstPresetValue(schema),
        });
        try {
          const initialDesign = await command("design_preset", { name: presetCandidate });
          await get().openDesign(initialDesign, { saved: null, switchTab: false });
        } catch {
          const blank = await command("design_new", {});
          await get().openDesign(blank, { saved: null, switchTab: false });
        }
        await get().refreshOutputs();
        set({ loaded: true, loading: false });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        set({ loading: false, loaded: true, statusText: message });
        studioToaster.error(`Designer failed to start: ${message}`);
      } finally {
        inFlightInit = null;
      }
    })();
    return inFlightInit;
  },

  refreshLibrary: async () => {
    try {
      const library = await command("design_library", {});
      set({ library });
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  refreshOutputs: async () => {
    try {
      const outputs = await getPreviewOutput().outputs();
      const currentSink = getPreviewOutput().getSinkId();
      const valid = !currentSink || outputs.some((o) => o.id === currentSink);
      set({
        outputs,
        selectedSinkId: valid ? currentSink : "",
      });
    } catch {
      // Output enumeration may be unavailable in restricted contexts.
    }
  },

  setTab: (tab) => {
    set({ tab });
    if (tab === "kit") {
      const state = get();
      if (!state.kitStyle) {
        const defaultStyle = state.schema?.kit_styles[0] ?? "808";
        void get().chooseKitStyle(defaultStyle);
      }
      void get().refreshKitStatus();
    } else if (tab === "sample") {
      const state = get();
      if (!state.selectedSourceId && state.library.sources.length > 0) {
        const first = state.library.sources[0];
        if (first) void get().selectSource(first.id);
      }
    }
  },

  startFrom: async (value) => {
    if (!value) return;
    try {
      const { design, saved } = await resolveStartingPoint(value);
      await get().openDesign(design, { saved, switchTab: true });
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  openDesign: async (design, options) => {
    const cloned = structuredClone(design);
    const keys = buildKeysForDesign(cloned);
    set((state) => ({
      design: cloned,
      layerKeys: keys.layerKeys,
      effectKeys: keys.effectKeys,
      lfoKeys: keys.lfoKeys,
      savedName: options?.saved !== undefined ? options.saved : null,
      tab: options?.switchTab === false ? state.tab : "design",
    }));
    await get().renderPreview();
  },

  setDesignName: (name) => {
    set((state) => ({
      design: state.design ? { ...state.design, name: name || "new sound" } : null,
    }));
  },

  updateDesign: (updater, options) => {
    const current = get().design;
    if (!current) return;
    const draft = structuredClone(current);
    updater(draft);
    const keys = syncKeysWithDesign(
      draft,
      options?.layerKeys ?? get().layerKeys,
      options?.effectKeys ?? get().effectKeys,
      options?.lfoKeys ?? get().lfoKeys,
    );
    set({
      design: draft,
      layerKeys: keys.layerKeys,
      effectKeys: keys.effectKeys,
      lfoKeys: keys.lfoKeys,
    });
    if (renderTimer !== null) window.clearTimeout(renderTimer);
    if (options?.immediate) {
      renderTimer = null;
      void get().renderPreview();
    } else {
      renderTimer = window.setTimeout(() => {
        renderTimer = null;
        void get().renderPreview();
      }, RENDER_DELAY_MS);
    }
  },

  renderPreview: async (options) => {
    const current = get().design;
    if (!current) return;
    const seq = ++renderSeq;
    set({ rendering: true, statusText: "rendering…" });
    try {
      const preview = await command("design_preview", { design: current });
      if (seq !== renderSeq) return;
      const previewBuffer = await getPreviewOutput().decode(preview.wav);
      if (seq !== renderSeq) return;
      set({
        preview,
        previewBuffer,
        rendering: false,
        statusText: "",
      });
      if (preview.fingerprints?.building) {
        if (similarTimer !== null) window.clearTimeout(similarTimer);
        similarTimer = window.setTimeout(() => {
          similarTimer = null;
          void get().renderPreview();
        }, 3000);
      }
      if (options?.playOnDone || get().hold) {
        get().playPreview({ hold: get().hold });
      }
    } catch (err) {
      if (seq !== renderSeq) return;
      const message = err instanceof Error ? err.message : String(err);
      set({ rendering: false, statusText: "" });
      studioToaster.error(message);
    }
  },

  playPreview: (options) => {
    const { previewBuffer, preview, hold } = get();
    if (!previewBuffer) return;
    const useLoop = options?.hold ?? hold;
    const settings = preview?.device.settings;
    const loopStart = Number(settings?.["sound.loopstart"] ?? -1);
    const loopEnd = Number(settings?.["sound.loopend"] ?? -1);
    const loop = useLoop && loopStart >= 0 && loopEnd > loopStart ? { start: loopStart, end: loopEnd } : null;
    set({ playing: true, sourcePlaying: false });
    getPreviewOutput().play(previewBuffer, {
      loop,
      onEnd: () => {
        set({ playing: false });
      },
    });
  },

  stopPreview: () => {
    getPreviewOutput().stop();
    set({ playing: false, sourcePlaying: false, hold: false });
  },

  setHold: (hold) => {
    set({ hold });
    if (hold) {
      get().playPreview({ hold: true });
    } else {
      getPreviewOutput().stop();
      set({ playing: false });
    }
  },

  soloLayer: async (layerIndex) => {
    const current = get().design;
    const targetLayer = current?.layers[layerIndex];
    if (!current || !targetLayer) return;
    const single: SoundDesign = {
      ...structuredClone(current),
      layers: [structuredClone(targetLayer)],
      instrument: { ...structuredClone(current.instrument), loop: "off" },
    };
    try {
      const preview = await command("design_preview", { design: single, similar: false });
      const buffer = await getPreviewOutput().decode(preview.wav);
      set({ playing: true, sourcePlaying: false });
      getPreviewOutput().play(buffer, {
        onEnd: () => set({ playing: false }),
      });
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  selectSink: async (sinkId) => {
    try {
      await getPreviewOutput().useOutput(sinkId);
      set({ selectedSinkId: sinkId });
    } catch (err) {
      studioToaster.error(`Couldn't switch output: ${err instanceof Error ? err.message : String(err)}`);
    }
  },

  saveDesign: async (name) => {
    const current = get().design;
    if (!current) return;
    try {
      const cleanName = name?.trim() || current.name.trim() || undefined;
      const saved = await command("design_save", { design: current, name: cleanName });
      set({
        savedName: saved,
        design: { ...current, name: saved },
      });
      await get().refreshLibrary();
      studioToaster.success(`Saved “${saved}”.`);
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  deleteSavedDesign: async () => {
    const saved = get().savedName;
    if (!saved) return;
    try {
      await command("design_delete", { name: saved });
      studioToaster.success(`Removed “${saved}” from the library.`);
      set({ savedName: null });
      await get().refreshLibrary();
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  varyDesign: async () => {
    const current = get().design;
    if (!current) return;
    try {
      const variations = await command("design_vary", {
        design: current,
        amount: get().varyAmount,
        locks: get().varyLocks,
        count: 6,
      });
      set({ variations });
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  setVaryAmount: (varyAmount) => set({ varyAmount }),

  toggleVaryLock: (path) => {
    set((state) => ({
      varyLocks: state.varyLocks.includes(path)
        ? state.varyLocks.filter((item) => item !== path)
        : [...state.varyLocks, path],
    }));
  },

  auditionVariation: async (variation) => {
    try {
      const preview = await command("design_preview", { design: variation, similar: false });
      const buffer = await getPreviewOutput().decode(preview.wav);
      set({ playing: true, sourcePlaying: false });
      getPreviewOutput().play(buffer, { onEnd: () => set({ playing: false }) });
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  setMorphTarget: (morphTarget) => set({ morphTarget }),
  setMorphT: (morphT) => set({ morphT }),

  morphDesign: async () => {
    const { design, morphTarget, morphT } = get();
    if (!design || !morphTarget) return;
    try {
      const resolved = await resolveStartingPoint(morphTarget);
      const morphed = await command("design_morph", {
        a: design,
        b: resolved.design,
        t: morphT,
      });
      await get().openDesign(morphed, { saved: null });
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  uploadDesign: async (slot) => {
    const current = get().design;
    if (!current) return false;
    set({ uploading: true });
    try {
      const result = await command("design_upload", {
        design: current,
        slot: slot && slot > 0 ? slot : undefined,
      });
      studioToaster.success(result.message);
      await Promise.all([get().refreshLibrary(), useStudioStore.getState().refreshState()]);
      set({ uploading: false });
      return true;
    } catch (err) {
      set({ uploading: false });
      studioToaster.error(err instanceof Error ? err.message : String(err));
      return false;
    }
  },

  selectSource: async (id, edits = []) => {
    try {
      const audio = await command("source_get", { id, edits });
      const buffer = await getPreviewOutput().decode(audio.wav);
      set({
        selectedSourceId: id,
        sourceAudio: audio,
        sourceBuffer: buffer,
        sourceEdits: edits,
        slices: [],
        sliceMarkers: [],
        chopSummary: "",
        samplerStatus: audio.fits_device ? "" : "Longer than 20 s on EP-133 — trim before uploading.",
      });
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  addSourceEdit: async (edit) => {
    const id = get().selectedSourceId;
    if (!id) {
      studioToaster.error("Choose a source first.");
      return;
    }
    await get().selectSource(id, [...get().sourceEdits, edit]);
  },

  removeSourceEdit: async (index) => {
    const id = get().selectedSourceId;
    if (!id) return;
    const nextEdits = get().sourceEdits.filter((_, i) => i !== index);
    await get().selectSource(id, nextEdits);
  },

  keepSourceEdits: async () => {
    const { selectedSourceId, sourceEdits } = get();
    if (!selectedSourceId || sourceEdits.length === 0) {
      studioToaster.error("Make an edit first.");
      return null;
    }
    try {
      const entry = await command("source_save_edit", {
        id: selectedSourceId,
        edits: sourceEdits,
      });
      await get().refreshLibrary();
      await get().selectSource(entry.id, []);
      studioToaster.success(`Kept as “${entry.name}”.`);
      return entry;
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
      return null;
    }
  },

  designWithSource: async () => {
    const { selectedSourceId, sourceAudio, sourceEdits } = get();
    if (!selectedSourceId || !sourceAudio) return;
    try {
      let sourceId = selectedSourceId;
      if (sourceEdits.length > 0) {
        const saved = await command("source_save_edit", { id: sourceId, edits: sourceEdits });
        await get().refreshLibrary();
        await get().selectSource(saved.id, []);
        sourceId = saved.id;
      }
      const design = await command("source_design", {
        id: sourceId,
        name: sourceAudio.info.name,
      });
      await get().openDesign(design, { saved: null, switchTab: true });
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  uploadCurrentSource: async () => {
    const { selectedSourceId, sourceAudio, sourceEdits } = get();
    if (!selectedSourceId || !sourceAudio) return;
    try {
      let sourceId = selectedSourceId;
      let info = sourceAudio.info;
      if (sourceEdits.length > 0) {
        info = await command("source_save_edit", { id: sourceId, edits: sourceEdits });
        await get().refreshLibrary();
        await get().selectSource(info.id, []);
        sourceId = info.id;
      }
      const result = info.bpm
        ? await command("bounce_upload", { id: sourceId })
        : await command("source_upload", { id: sourceId });
      studioToaster.success(result.message);
      void useStudioStore.getState().refreshState();
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  deleteCurrentSource: async () => {
    const id = get().selectedSourceId;
    if (!id) return;
    try {
      await command("source_delete", { id });
      set({
        selectedSourceId: null,
        sourceAudio: null,
        sourceBuffer: null,
        sourceEdits: [],
        slices: [],
        sliceMarkers: [],
        chopSummary: "",
      });
      await get().refreshLibrary();
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  playSource: (selection) => {
    const buffer = get().sourceBuffer;
    if (!buffer) return;
    set({ sourcePlaying: true, playing: false });
    getPreviewOutput().play(buffer, {
      from: selection?.start ?? 0,
      to: selection?.end,
      onEnd: () => set({ sourcePlaying: false }),
    });
  },

  stopSource: () => {
    getPreviewOutput().stop();
    set({ sourcePlaying: false });
  },

  setChopMode: (chopMode) => set({ chopMode }),
  setChopCount: (chopCount) => set({ chopCount }),
  setChopSensitivity: (chopSensitivity) => set({ chopSensitivity }),

  chopCurrentSource: async () => {
    const { selectedSourceId, sourceEdits, sourceBuffer, chopMode, chopCount, chopSensitivity } = get();
    if (!selectedSourceId || !sourceBuffer) return;
    try {
      const pieces = await command("source_chop", {
        id: selectedSourceId,
        edits: sourceEdits,
        slices: chopMode === "even" ? chopCount : undefined,
        sensitivity: chopSensitivity / 100,
      });
      const rate = sourceBuffer.sampleRate;
      let cursor = 0;
      const markers = pieces.map((piece) => {
        const start = cursor;
        cursor += Math.round(piece.seconds * rate);
        return start;
      });
      set({
        slices: pieces,
        sliceMarkers: markers,
        chopSummary:
          `${pieces.length} slices kept as sources` +
          (pieces.length > 12 ? "; first 12 can upload to pads together" : ""),
      });
      await get().refreshLibrary();
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  uploadSlices: async () => {
    const pieces = get().slices;
    if (pieces.length === 0) return;
    try {
      const res = await command("slices_upload", { ids: pieces.map((p) => p.id) });
      studioToaster.success(res.message?.split("\n")[0] || "Uploading slices…");
      set({
        tab: "kit",
        kitProgress: kitEventToProgress({
          stage: "start",
          first: res.first,
          total: res.total,
        }),
      });
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  loadAudioFile: async (file) => {
    try {
      const offline = new OfflineAudioContext(1, 1, 44100);
      const decoded = await offline.decodeAudioData(await file.arrayBuffer());
      const wav = bytesToBase64(bufferToWav(decoded));
      const cleanName = file.name.replace(/\.[^.]+$/, "").slice(0, 40) || "sample";
      const entry = await command("source_add", { wav, name: cleanName, origin: "file" });
      await get().refreshLibrary();
      await get().selectSource(entry.id, []);
    } catch (err) {
      studioToaster.error(`Couldn't load file: ${err instanceof Error ? err.message : String(err)}`);
    }
  },

  startRecording: async (maxSeconds = MAX_RECORD_SECONDS) => {
    if (activeRecorder) return;
    const recorder = new Ep133Recorder();
    activeRecorder = recorder;
    try {
      await recorder.start();
    } catch (err) {
      activeRecorder = null;
      studioToaster.error(`Couldn't record: ${err instanceof Error ? err.message : String(err)}`);
      return;
    }
    set({ recording: true, samplerStatus: `● Recording ${recorder.label} · 0.0 s` });
    const tick = () => {
      if (activeRecorder !== recorder) return;
      const elapsed = recorder.seconds;
      set({ samplerStatus: `● Recording ${recorder.label} · ${elapsed.toFixed(1)} s` });
      if (elapsed >= maxSeconds) {
        void get().stopRecording({ save: true });
      } else {
        recordRaf = requestAnimationFrame(tick);
      }
    };
    recordRaf = requestAnimationFrame(tick);
  },

  stopRecording: async (options = { save: true }) => {
    const recorder = activeRecorder;
    if (!recorder) return null;
    activeRecorder = null;
    if (recordRaf) {
      cancelAnimationFrame(recordRaf);
      recordRaf = 0;
    }
    set({ recording: false, samplerStatus: "" });
    const buffer = await recorder.stop();
    if (!options.save) return buffer;
    try {
      const entry = await command("source_add", {
        wav: bytesToBase64(bufferToWav(buffer)),
        name: "recording",
        origin: "recording",
      });
      await get().refreshLibrary();
      await get().selectSource(entry.id, [{ op: "trim_silence" }]);
      studioToaster.success(`Recorded ${buffer.duration.toFixed(1)} s with end silence trimmed.`);
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
    return buffer;
  },

  bouncePlayable: async (choice) => {
    if (activeRecorder || get().bouncing) return;
    const studioState = useStudioStore.getState();
    const fallbackPattern = studioState.server?.library.patterns[0]?.name ?? "";
    const what = choice === "current" ? fallbackPattern : choice;
    if (!what) {
      studioToaster.error("Write or select a pattern first.");
      return;
    }
    set({ bouncing: true });
    try {
      const plan = await command("bounce_plan", { what });
      if (!plan.fits_device) {
        studioToaster.info(
          `Pattern is ${plan.seconds.toFixed(1)} s (>20 s device limit); it will need trimming.`,
        );
      }
      await get().startRecording(plan.record_seconds + 5);
      const rec = getActiveRecorder();
      if (!rec) {
        set({ bouncing: false });
        return;
      }
      await new Promise((resolve) => window.setTimeout(resolve, 300));
      const startFrame = rec.frames;
      const rate = rec.sampleRate;
      try {
        await command("play", { what, repeat: 1 });
      } catch (err) {
        await get().stopRecording({ save: false });
        set({ bouncing: false });
        studioToaster.error(err instanceof Error ? err.message : String(err));
        return;
      }
      set({ samplerStatus: `● Bouncing ${plan.bars} bar(s) at ${plan.bpm} BPM…` });
      await new Promise((resolve) =>
        window.setTimeout(resolve, Math.round(plan.record_seconds * 1000) + 200),
      );
      const buffer = await get().stopRecording({ save: false });
      if (!buffer) {
        set({ bouncing: false });
        return;
      }
      const entry = await command("bounce_save", {
        wav: bytesToBase64(bufferToWav(buffer)),
        name: `bounce ${what.slice(0, 24)}`.trim(),
        bars: plan.bars,
        bpm: plan.bpm,
        latency: startFrame / rate,
      });
      await get().refreshLibrary();
      await get().selectSource(entry.id, []);
      studioToaster.success(`Bounced ${plan.bars} bar(s) at ${plan.bpm} BPM.`);
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    } finally {
      set({ bouncing: false });
    }
  },

  setSamplerStatus: (samplerStatus) => set({ samplerStatus }),

  chooseKitStyle: async (style) => {
    set({ kitStyle: style, kitLoading: true });
    try {
      const kitItems = await command("kit", { style });
      set({ kitItems, kitLoading: false });
    } catch (err) {
      set({ kitLoading: false });
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  auditionKitItem: async (item) => {
    try {
      let buffer = kitPreviewCache.get(item.design.name);
      if (!buffer) {
        const preview = await command("design_preview", {
          design: item.design,
          similar: false,
        });
        buffer = await getPreviewOutput().decode(preview.wav);
        kitPreviewCache.set(item.design.name, buffer);
      }
      getPreviewOutput().play(buffer);
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  uploadKit: async () => {
    const style = get().kitStyle;
    if (!style || get().kitItems.length === 0) return;
    try {
      const started = await command("kit_upload", { style });
      studioToaster.info(started.message?.split("\n")[0] || `Uploading ${style} kit…`);
      set({
        kitProgress: kitEventToProgress({
          stage: "start",
          first: started.first,
          total: started.total,
        }),
      });
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  refreshKitStatus: async () => {
    try {
      const status: KitStatus = await command("kit_status", {});
      if (status.running) {
        set({
          kitProgress: kitEventToProgress({
            stage: "progress",
            done: status.done,
            total: status.total,
            first: status.first,
          }),
        });
      }
    } catch {
      // Idle kit worker; nothing to display.
    }
  },
}));
