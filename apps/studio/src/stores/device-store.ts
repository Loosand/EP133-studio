import { noteName, noteToPad } from "@ep133/core/device";
import { create } from "zustand";
import { command } from "@/api/client";
import type { BackupStatus, DeviceSound, SamplesListing, SoundDesign } from "@/api/types";
import { studioToaster } from "@/components/ui/toast";
import { realtimeBus } from "@/stores/realtime-bus";
import { useStudioStore } from "@/stores/studio-store";

export const DEVICE_MEMORY_BYTES = 128 * 1024 * 1024;
const MAX_MIDI_LOG = 120;

export interface MidiMonitorEntry {
  id: number;
  time: number;
  direction: "out" | "in";
  pad: string | null;
  note: number;
  noteLabel: string;
  channel: number;
  velocity: number;
  on: boolean;
}

let nextMidiEntryId = 1;

interface DeviceStore {
  midiLog: MidiMonitorEntry[];
  midiPaused: boolean;
  midiShowNoteOff: boolean;
  midiTotalHits: number;

  listing: SamplesListing | null;
  loadingSamples: boolean;
  samplesError: string | null;
  query: string;
  onlyOurs: boolean;
  selectedSlot: number | null;
  waveBuffer: AudioBuffer | null;
  waveMessage: string;
  slotDesign: SoundDesign | null;

  backup: BackupStatus | null;
  backupBusy: boolean;
  backupChecked: boolean;

  subscribeMidi: () => () => void;
  setMidiPaused: (paused: boolean) => void;
  setMidiShowNoteOff: (show: boolean) => void;
  clearMidiLog: () => void;

  subscribeEvents: () => () => void;
  checkBackupStatus: () => Promise<void>;
  loadSamples: (refresh?: boolean) => Promise<void>;
  setQuery: (query: string) => void;
  setOnlyOurs: (onlyOurs: boolean) => void;
  selectSample: (sound: DeviceSound) => Promise<void>;
  playSample: (slot: number) => Promise<void>;
  deleteUploadedSample: (slot: number) => Promise<void>;
  startBackup: () => Promise<void>;
  cancelBackup: () => Promise<void>;
  setAlias: (name: string, target: string) => Promise<boolean>;
  removeAlias: (name: string) => Promise<void>;
}

function appendMidi(list: MidiMonitorEntry[], entry: Omit<MidiMonitorEntry, "id">): MidiMonitorEntry[] {
  const next = [{ ...entry, id: nextMidiEntryId++ }, ...list];
  return next.length > MAX_MIDI_LOG ? next.slice(0, MAX_MIDI_LOG) : next;
}

async function decodeSampleWav(buffer: ArrayBuffer): Promise<AudioBuffer> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    return await ctx.decodeAudioData(buffer);
  } finally {
    if (typeof ctx.close === "function") {
      await ctx.close().catch(() => {});
    }
  }
}

export const useDeviceStore = create<DeviceStore>((set, get) => ({
  midiLog: [],
  midiPaused: false,
  midiShowNoteOff: false,
  midiTotalHits: 0,

  listing: null,
  loadingSamples: false,
  samplesError: null,
  query: "",
  onlyOurs: false,
  selectedSlot: null,
  waveBuffer: null,
  waveMessage: "Choose a sample to inspect",
  slotDesign: null,

  backup: null,
  backupBusy: false,
  backupChecked: false,

  subscribeMidi: () => {
    const push = (
      direction: "out" | "in",
      event: { time: number; on: boolean; note: number; channel: number; velocity: number },
    ) => {
      if (event.on) {
        set((s) => ({ midiTotalHits: s.midiTotalHits + 1 }));
      }
      if (get().midiPaused) return;
      if (!event.on && !get().midiShowNoteOff) return;
      const pad = noteToPad(event.note)?.label ?? null;
      const noteLabel = noteName(event.note);
      set((s) => ({
        midiLog: appendMidi(s.midiLog, {
          time: event.time,
          direction,
          pad,
          note: event.note,
          noteLabel,
          channel: event.channel,
          velocity: event.velocity,
          on: event.on,
        }),
      }));
    };

    const unsubOut = realtimeBus.onNote((e) => push("out", e));
    const unsubIn = realtimeBus.onDeviceNote((e) => push("in", e));
    return () => {
      unsubOut();
      unsubIn();
    };
  },

  setMidiPaused: (midiPaused) => set({ midiPaused }),
  setMidiShowNoteOff: (midiShowNoteOff) => set({ midiShowNoteOff }),
  clearMidiLog: () => set({ midiLog: [] }),

  subscribeEvents: () => {
    return realtimeBus.onServerEvent((event) => {
      if (event.type === "backup") {
        const stage = typeof event.stage === "string" ? event.stage : "";
        const running = !["done", "failed", "cancelled"].includes(stage);
        set({
          backup: {
            ...event,
            running,
          },
          backupBusy: running,
        });
        if (stage === "failed") {
          studioToaster.error(typeof event.error === "string" ? event.error : "Device backup failed");
        } else if (stage === "done") {
          const msg = typeof event.message === "string" ? event.message : "Device backup complete";
          studioToaster.success(msg);
        }
        return;
      }
      if (event.type === "samples" && event.stage === "changed" && get().listing !== null) {
        void get().loadSamples(true);
        return;
      }
      if (event.type === "upload" && event.stage === "done" && get().listing !== null) {
        void get().loadSamples(true);
      }
    });
  },

  checkBackupStatus: async () => {
    try {
      const status = await command("backup_status", {});
      set({
        backup: status,
        backupBusy: Boolean(status.running),
        backupChecked: true,
      });
    } catch {
      set({ backupChecked: true });
    }
  },

  loadSamples: async (refresh = false) => {
    set({ loadingSamples: true, samplesError: null });
    try {
      const listing = await command("samples", { refresh });
      set({ listing, loadingSamples: false, samplesError: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      set({ loadingSamples: false, samplesError: message });
      studioToaster.error(message);
    }
  },

  setQuery: (query) => set({ query }),
  setOnlyOurs: (onlyOurs) => set({ onlyOurs }),

  selectSample: async (sound) => {
    set({
      selectedSlot: sound.slot,
      waveBuffer: null,
      waveMessage: "Reading from EP-133…",
      slotDesign: null,
    });

    const designPromise = command("design_for_slot", { slot: sound.slot }).catch(() => null);

    try {
      const response = await fetch(`/api/sample.wav?slot=${sound.slot}`);
      if (!response.ok) {
        let errText = `HTTP ${response.status}`;
        try {
          const body = (await response.json()) as { error?: string };
          if (body.error) errText = body.error;
        } catch {
          // Ignore invalid JSON.
        }
        throw new Error(errText);
      }
      const bytes = await response.arrayBuffer();
      const buffer = await decodeSampleWav(bytes);
      const slotDesign = await designPromise;
      if (get().selectedSlot !== sound.slot) return;
      set({ waveBuffer: buffer, waveMessage: "", slotDesign });
    } catch (err) {
      const slotDesign = await designPromise;
      if (get().selectedSlot !== sound.slot) return;
      const message = err instanceof Error ? err.message : String(err);
      set({ waveBuffer: null, waveMessage: `Couldn't read sample: ${message}`, slotDesign });
    }
  },

  playSample: async (slot) => {
    try {
      const message = await command("play_sample", { slot });
      studioToaster.info(message);
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  deleteUploadedSample: async (slot) => {
    try {
      const message = await command("delete_upload", { slot });
      studioToaster.success(message);
      if (get().selectedSlot === slot) {
        set({
          selectedSlot: null,
          waveBuffer: null,
          waveMessage: "Choose a sample to inspect",
          slotDesign: null,
        });
      }
      await get().loadSamples(true);
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  startBackup: async () => {
    try {
      const message = await command("backup", {});
      studioToaster.info(message);
      set({
        backupBusy: true,
        backup: { running: true, stage: "starting", done: 0, total: 0, message },
      });
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  cancelBackup: async () => {
    try {
      const message = await command("cancel_backup", {});
      studioToaster.info(message);
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },

  setAlias: async (name, target) => {
    const cleanName = name.trim();
    const cleanTarget = target.trim();
    if (!cleanName || !cleanTarget) {
      studioToaster.error("Give both an alias name and a target pad or channel.");
      return false;
    }
    try {
      const message = await command("set_alias", { name: cleanName, target: cleanTarget });
      await useStudioStore.getState().refreshState();
      studioToaster.success(message);
      return true;
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
      return false;
    }
  },

  removeAlias: async (name) => {
    try {
      const message = await command("remove_alias", { name });
      await useStudioStore.getState().refreshState();
      studioToaster.success(message);
    } catch (err) {
      studioToaster.error(err instanceof Error ? err.message : String(err));
    }
  },
}));
