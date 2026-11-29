import { create } from "zustand";
import { LiveStripEngine, type LiveStripMetrics } from "@/audio/live-strip";
import { studioToaster } from "@/components/ui/toast";

const INITIAL_METRICS: LiveStripMetrics = {
  listening: false,
  deviceLabel: null,
  peakDb: null,
  clipping: false,
};

let engineInstance: LiveStripEngine | null = null;
let autoStarted = false;

function getEngine(): LiveStripEngine {
  if (!engineInstance) {
    engineInstance = new LiveStripEngine((next) => {
      useLiveAudioStore.setState({ metrics: next });
    });
  }
  return engineInstance;
}

interface LiveAudioStore {
  metrics: LiveStripMetrics;
  attachCanvas: (canvas: HTMLCanvasElement | null) => void;
  initAutoStart: () => void;
  toggleListening: () => Promise<void>;
  stopListening: () => void;
}

export const useLiveAudioStore = create<LiveAudioStore>(() => ({
  metrics: INITIAL_METRICS,

  attachCanvas: (canvas) => {
    getEngine().attachCanvas(canvas);
  },

  initAutoStart: () => {
    if (autoStarted) return;
    autoStarted = true;
    void getEngine()
      .autoStartIfPermitted()
      .catch(() => {
        // Auto-listen is best-effort and never prompts or falls back to laptop mic.
      });
  },

  toggleListening: async () => {
    const engine = getEngine();
    if (engine.isListening()) {
      engine.stop();
      return;
    }
    try {
      await engine.start();
    } catch (err) {
      studioToaster.error((copy) => copy.liveStrip.errorFallback, err);
    }
  },

  stopListening: () => {
    getEngine().stop();
  },
}));
