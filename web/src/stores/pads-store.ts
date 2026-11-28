import { create } from "zustand";
import { command } from "@/api/client";
import type { PadChangeResponse, PadSetParams, PadSettings } from "@/api/types";
import { studioToaster } from "@/components/ui/toast";
import { GROUPS, type GroupId, PAD_KEYS } from "@/domain/device";
import { realtimeBus } from "@/stores/realtime-bus";

export const PROJECT_COUNT = 9;
export const FIRST_EMPTY_PROJECT = 6;
export { GROUPS, PAD_KEYS };

interface PadsStore {
  project: number | null;
  group: GroupId;
  pads: Record<string, PadSettings>;
  selectedPad: string;
  loading: boolean;
  saving: boolean;
  loaded: boolean;
  status: string;
  statusError: boolean;

  subscribeEvents: () => () => void;
  setGroup: (group: GroupId) => void;
  selectPad: (pad: string, options?: { read?: boolean }) => void;
  loadMap: () => Promise<void>;
  readProject: () => Promise<void>;
  openProject: (project: number) => Promise<void>;
  readPad: (pad?: string) => Promise<void>;
  applyPad: (pad: string, settings: PadSetParams) => Promise<boolean>;
  undoPad: () => Promise<void>;
}

let inFlightMapLoad: Promise<void> | null = null;
let selectReadTimer: number | null = null;

function extractChangedPad(res: PadChangeResponse): PadSettings | null {
  if (res.after) return res.after;
  if (typeof res.pad === "object" && res.pad !== null) return res.pad;
  return null;
}

function summarizePad(pad: PadSettings, project: number | null): string {
  const what = pad.sound ? (pad.name ? `${pad.name} (slot ${pad.sound})` : `sound ${pad.sound}`) : "empty";
  const ch = pad.channel ? ` · ch ${pad.channel}` : "";
  return `${pad.pad} in project ${project ?? "?"}: ${what}${ch}`;
}

export const usePadsStore = create<PadsStore>((set, get) => ({
  project: null,
  group: "A",
  pads: {},
  selectedPad: "A.",
  loading: false,
  saving: false,
  loaded: false,
  status: "",
  statusError: false,

  subscribeEvents: () => {
    const unsub = realtimeBus.onServerEvent((event) => {
      if (event.type === "project") {
        set({ project: event.project });
        if (get().loaded) {
          void get().loadMap();
        }
        return;
      }
      if (event.type === "pad") {
        set((state) => ({
          project: event.project,
          pads: {
            ...state.pads,
            [event.pad]: {
              ...state.pads[event.pad],
              ...event.settings,
            },
          },
          status:
            event.pad === state.selectedPad ? summarizePad(event.settings, event.project) : state.status,
          statusError: false,
        }));
      }
    });
    return () => {
      unsub();
      if (selectReadTimer !== null) {
        window.clearTimeout(selectReadTimer);
        selectReadTimer = null;
      }
    };
  },

  setGroup: (group) => {
    const current = get().selectedPad;
    const nextPad = current.startsWith(group) ? current : `${group}.`;
    set({ group, selectedPad: nextPad });
  },

  selectPad: (pad, options) => {
    const nextGroup = pad[0] as GroupId | undefined;
    const validGroup = nextGroup && GROUPS.includes(nextGroup) ? nextGroup : get().group;
    const existing = get().pads[pad];
    set({
      group: validGroup,
      selectedPad: pad,
      status: existing ? summarizePad(existing, get().project) : get().status,
      statusError: false,
    });
    if (options?.read) {
      if (selectReadTimer !== null) window.clearTimeout(selectReadTimer);
      selectReadTimer = window.setTimeout(() => {
        selectReadTimer = null;
        void get().readPad(pad);
      }, 280);
    }
  },

  loadMap: async () => {
    if (inFlightMapLoad) return inFlightMapLoad;
    set({ loading: true, statusError: false });
    inFlightMapLoad = (async () => {
      try {
        const res = await command("pads", {});
        const nextPads: Record<string, PadSettings> = {};
        for (const pad of res.pads) {
          nextPads[pad.pad] = pad;
        }
        const selected = nextPads[get().selectedPad];
        set({
          project: res.project,
          pads: nextPads,
          loading: false,
          loaded: true,
          status: selected
            ? summarizePad(selected, res.project)
            : `Project ${res.project} · ${res.pads.length} pads`,
          statusError: false,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        set({
          loading: false,
          loaded: true,
          status: `Couldn't read pads: ${message}`,
          statusError: true,
        });
      } finally {
        inFlightMapLoad = null;
      }
    })();
    return inFlightMapLoad;
  },

  readProject: async () => {
    try {
      const { project } = await command("project", {});
      set({ project });
    } catch {
      // Device may not be connected over USB yet.
    }
  },

  openProject: async (project) => {
    set({ loading: true, status: `Opening project ${project} on EP-133…`, statusError: false });
    try {
      const res = await command("project_open", { project });
      studioToaster.success(res.message);
      set({ project: res.project, loaded: false });
      await get().loadMap();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      set({
        loading: false,
        status: `Project not changed: ${message}`,
        statusError: true,
      });
      void get().readProject();
    }
  },

  readPad: async (pad) => {
    const target = pad ?? get().selectedPad;
    set({ status: `Reading ${target}…`, statusError: false });
    try {
      const res = await command("pads", { pad: target });
      const first = res.pads[0];
      if (!first) return;
      set((state) => ({
        project: res.project,
        pads: {
          ...state.pads,
          [first.pad]: { ...state.pads[first.pad], ...first },
        },
        status: summarizePad(first, res.project),
        statusError: false,
      }));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      set({ status: `Couldn't read ${target}: ${message}`, statusError: true });
    }
  },

  applyPad: async (pad, settings) => {
    if (Object.keys(settings).length === 0) {
      set({ status: `${pad} is already set like that`, statusError: false });
      return true;
    }
    set({ saving: true, status: `Writing ${pad}…`, statusError: false });
    try {
      const res = await command("pad_set", { pad, settings });
      const updated = extractChangedPad(res);
      const nextProject = res.project ?? get().project;
      set((state) => ({
        saving: false,
        project: nextProject,
        pads: updated
          ? {
              ...state.pads,
              [pad]: { ...state.pads[pad], ...updated },
            }
          : state.pads,
        status: updated ? summarizePad(updated, nextProject) : res.message,
        statusError: false,
      }));
      studioToaster.success(res.message.split("\n")[0] || `Updated ${pad}`);
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      set({ saving: false, status: `${pad} not changed: ${message}`, statusError: true });
      studioToaster.error(message);
      return false;
    }
  },

  undoPad: async () => {
    set({ saving: true, status: "Undoing last pad change…", statusError: false });
    try {
      const res = await command("pad_undo", {});
      const updated = extractChangedPad(res);
      const padLabel = typeof res.pad === "string" ? res.pad : updated?.pad;
      set((state) => ({
        saving: false,
        pads:
          updated && padLabel
            ? {
                ...state.pads,
                [padLabel]: { ...state.pads[padLabel], ...updated },
              }
            : state.pads,
        status: res.message,
        statusError: false,
      }));
      studioToaster.success(res.message);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      set({ saving: false, status: message, statusError: true });
      studioToaster.error(message);
    }
  },
}));
