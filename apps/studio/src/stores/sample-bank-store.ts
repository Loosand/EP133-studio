import { create } from "zustand";
import type { SampleCatalog, SampleCategory } from "@/audio/sample-catalog";
import { getBrowserSynth } from "@/audio/synth-singleton";
import { STORAGE_PREFIX } from "@/domain/storage";

const OPEN_STORAGE_KEY = `${STORAGE_PREFIX}sampleBankOpen`;

function readInitialSampleBankOpen(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const saved = window.localStorage.getItem(OPEN_STORAGE_KEY);
    if (saved === "1") return true;
    if (saved === "0") return false;
    return window.innerWidth >= 1440;
  } catch {
    return false;
  }
}

function persistSampleBankOpen(open: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(OPEN_STORAGE_KEY, open ? "1" : "0");
  } catch {
    // Ignore storage restrictions.
  }
}

interface SampleBankStore {
  open: boolean;
  catalog: SampleCatalog | null;
  loading: boolean;
  activeKitId: string;
  padOverrides: Record<string, string>;
  selectedPad: string;
  search: string;
  category: "all" | SampleCategory;

  setOpen: (open: boolean) => void;
  toggleOpen: () => void;
  ensureLoaded: () => Promise<void>;
  selectKit: (kitId: string) => void;
  setSelectedPad: (pad: string) => void;
  assignPadSample: (pad: string, sampleId: string) => void;
  clearPadOverride: (pad: string) => void;
  resetPadOverrides: () => void;
  auditionSample: (sampleId: string) => void;
  setSearch: (search: string) => void;
  setCategory: (category: "all" | SampleCategory) => void;
}

export const useSampleBankStore = create<SampleBankStore>((set, get) => ({
  open: readInitialSampleBankOpen(),
  catalog: getBrowserSynth().getCatalog(),
  loading: false,
  activeKitId: getBrowserSynth().getActiveKitId(),
  padOverrides: getBrowserSynth().getPadOverrides(),
  selectedPad: "A.",
  search: "",
  category: "all",

  setOpen: (open) => {
    persistSampleBankOpen(open);
    set({ open });
    if (open) {
      void get().ensureLoaded();
    }
  },

  toggleOpen: () => {
    get().setOpen(!get().open);
  },

  ensureLoaded: async () => {
    if (get().catalog || get().loading) return;
    set({ loading: true });
    const synth = getBrowserSynth();
    const catalog = await synth.loadCatalog();
    set({
      catalog,
      loading: false,
      activeKitId: synth.getActiveKitId(),
      padOverrides: synth.getPadOverrides(),
    });
  },

  selectKit: (kitId) => {
    const synth = getBrowserSynth();
    synth.setKit(kitId);
    set({ activeKitId: synth.getActiveKitId() });
  },

  setSelectedPad: (pad) => set({ selectedPad: pad }),

  assignPadSample: (pad, sampleId) => {
    const synth = getBrowserSynth();
    synth.setPadSample(pad, sampleId);
    set({ padOverrides: synth.getPadOverrides() });
    void synth.auditionSample(sampleId);
  },

  clearPadOverride: (pad) => {
    const synth = getBrowserSynth();
    synth.setPadSample(pad, null);
    set({ padOverrides: synth.getPadOverrides() });
  },

  resetPadOverrides: () => {
    getBrowserSynth().resetPadOverrides();
    set({ padOverrides: {} });
  },

  auditionSample: (sampleId) => {
    void getBrowserSynth().auditionSample(sampleId);
  },

  setSearch: (search) => set({ search }),

  setCategory: (category) => set({ category }),
}));
