import { create } from "zustand";
import { command } from "@/api/client";
import type { PackInfo, PackStatus } from "@/api/types";
import { studioToaster } from "@/components/ui/toast";
import { FIRST_EMPTY_PROJECT, PROJECT_COUNT } from "@/stores/pads-store";
import { realtimeBus } from "@/stores/realtime-bus";

const EMPTY_PROJECTS = Array.from(
  { length: PROJECT_COUNT - FIRST_EMPTY_PROJECT + 1 },
  (_, i) => PROJECT_COUNT - i,
);

export function pickDefaultProject(packs: PackInfo[], pack: PackInfo): number {
  if (pack.installed) return pack.installed.project;
  const occupied = new Set(
    packs.map((p) => p.installed?.project).filter((n): n is number => typeof n === "number"),
  );
  return EMPTY_PROJECTS.find((n) => !occupied.has(n)) ?? EMPTY_PROJECTS[0] ?? 9;
}

export function findProjectOccupant(
  packs: PackInfo[],
  project: number,
  excludeName: string,
): PackInfo | null {
  return packs.find((p) => p.name !== excludeName && p.installed?.project === project) ?? null;
}

interface PacksStore {
  packs: PackInfo[];
  status: PackStatus | null;
  loading: boolean;
  busy: boolean;
  loaded: boolean;
  error: string | null;
  selectedProjects: Record<string, number>;

  subscribeEvents: () => () => void;
  refresh: () => Promise<void>;
  setPackProject: (name: string, project: number) => void;
  installPack: (name: string) => Promise<void>;
  removePack: (name: string) => Promise<void>;
}

export const usePacksStore = create<PacksStore>((set, get) => ({
  packs: [],
  status: null,
  loading: false,
  busy: false,
  loaded: false,
  error: null,
  selectedProjects: {},

  subscribeEvents: () => {
    return realtimeBus.onServerEvent((event) => {
      if (event.type !== "pack") return;
      set({
        status: event,
        busy: Boolean(event.running),
      });
      if (!event.running) {
        if (event.stage === "failed" || event.error) {
          studioToaster.error(`Pack failed: ${event.error ?? "unknown error"}`);
        } else if (event.message) {
          studioToaster.success(event.message);
        }
        void get().refresh();
      }
    });
  },

  refresh: async () => {
    set({ loading: true, error: null });
    try {
      const { packs, status } = await command("packs", {});
      set((state) => {
        const nextSelected: Record<string, number> = { ...state.selectedProjects };
        for (const pack of packs) {
          if (pack.installed) {
            nextSelected[pack.name] = pack.installed.project;
          } else if (nextSelected[pack.name] === undefined) {
            nextSelected[pack.name] = pickDefaultProject(packs, pack);
          }
        }
        return {
          packs,
          status,
          busy: Boolean(status.running),
          loading: false,
          loaded: true,
          error: null,
          selectedProjects: nextSelected,
        };
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      set({ loading: false, loaded: true, error: message });
    }
  },

  setPackProject: (name, project) => {
    set((state) => ({
      selectedProjects: { ...state.selectedProjects, [name]: project },
    }));
  },

  installPack: async (name) => {
    const state = get();
    if (state.busy) {
      studioToaster.error("Wait for the current pack operation to finish.");
      return;
    }
    const pack = state.packs.find((p) => p.name === name);
    const project = state.selectedProjects[name] ?? (pack ? pickDefaultProject(state.packs, pack) : 9);
    try {
      const status = await command("pack_install", { name, project });
      set({ status, busy: true });
      if (status.message) studioToaster.info(status.message);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      studioToaster.error(message);
    }
  },

  removePack: async (name) => {
    if (get().busy) {
      studioToaster.error("Wait for the current pack operation to finish.");
      return;
    }
    try {
      const status = await command("pack_remove", { name });
      set({ status, busy: true });
      if (status.message) studioToaster.info(status.message);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      studioToaster.error(message);
    }
  },
}));
