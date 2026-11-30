import { getStudioTransport } from "@/api/client";
import type { PadSetParams, SoundDesign } from "@/api/types";
import { useEditorStore } from "@/stores/editor-store";
import { useSampleBankStore } from "@/stores/sample-bank-store";
import { useStudioStore } from "@/stores/studio-store";

export interface RemoteMcpBridgeOptions {
  allowDeviceWrites?: boolean;
}

const HARDWARE_WRITE_TOOLS = new Set(["set_pad", "undo_pad_change", "open_project", "upload_design"]);

function asString(value: unknown, field: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Missing required string argument '${field}'.`);
  }
  return value;
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim().length > 0 ? value : undefined;
}

function asOptionalNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asOptionalArray(value: unknown): string[] | undefined {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : undefined;
}

function assertDeviceWritesAllowed(
  tool: string,
  args: Record<string, unknown>,
  options?: RemoteMcpBridgeOptions,
) {
  if (options?.allowDeviceWrites !== false) return;
  const isHardwareUploadKit = tool === "make_kit" && Boolean(args.upload);
  if (HARDWARE_WRITE_TOOLS.has(tool) || isHardwareUploadKit) {
    throw new Error(
      `Hardware write tool '${tool}' is blocked because Hardware Write Protection is off. Enable device writes in the Studio Remote MCP drawer to allow modifying connected EP-133 hardware.`,
    );
  }
}

export async function executeRemoteMcpTool(
  tool: string,
  args: Record<string, unknown> = {},
  options?: RemoteMcpBridgeOptions,
): Promise<unknown> {
  assertDeviceWritesAllowed(tool, args, options);

  const transport = getStudioTransport();

  switch (tool) {
    case "status": {
      const state = await transport.getState();
      const bank = useSampleBankStore.getState();
      return {
        connection: state.connection,
        ports: state.ports,
        playing: state.playing,
        pass: state.pass,
        library: {
          patterns: state.library.patterns.map((p) => p.name),
          songs: state.library.songs.map((s) => s.name),
        },
        sampleBank: {
          activeKitId: bank.activeKitId,
          overrideCount: Object.keys(bank.padOverrides).length,
          totalSamples: bank.catalog?.samples.length ?? null,
        },
      };
    }

    case "list_midi_ports": {
      const state = await transport.getState();
      return state.ports;
    }

    case "connect": {
      const res = await transport.command("connect", {
        port: typeof args.port === "string" ? args.port : null,
        channel: typeof args.channel === "number" ? args.channel : 1,
      });
      await useStudioStore.getState().refreshState();
      return res;
    }

    case "disconnect": {
      const res = await transport.command("disconnect", {});
      await useStudioStore.getState().refreshState();
      return res;
    }

    case "check_pattern":
      return transport.command("check", { text: asString(args.text, "text") });

    case "play":
      return transport.command("play", {
        what: asString(args.what, "what"),
        repeat: typeof args.repeat === "number" ? args.repeat : 1,
        loop: Boolean(args.loop),
        bpm: asOptionalNumber(args.bpm),
        now: Boolean(args.now),
      });

    case "stop":
      return transport.command("stop", {});

    case "audition":
      return transport.command("audition", {
        sound: asString(args.sound, "sound"),
        velocity: typeof args.velocity === "number" ? args.velocity : 100,
        note: asOptionalString(args.note) ?? null,
      });

    case "save_pattern": {
      const name = asString(args.name, "name");
      const text = asString(args.text, "text");
      const res = await transport.command("save_pattern", { name, text });
      useEditorStore.getState().loadPattern(name, text);
      await useStudioStore.getState().refreshState();
      return res;
    }

    case "save_song": {
      const res = await transport.command("save_song", {
        name: asString(args.name, "name"),
        arrangement: asString(args.arrangement, "arrangement"),
        bpm: asOptionalNumber(args.bpm),
      });
      await useStudioStore.getState().refreshState();
      return res;
    }

    case "show": {
      const target = asString(args.name, "name");
      const state = await transport.getState();
      const pattern = state.library.patterns.find((p) => p.name === target);
      if (pattern) {
        const parsed = await transport.command("check", { text: pattern.text });
        return { kind: "pattern", ...pattern, parsed };
      }
      const song = state.library.songs.find((s) => s.name === target);
      if (song) {
        const arrangement = await transport.command("arrangement", {
          arrangement: song.arrangement,
          bpm: song.bpm,
        });
        return { kind: "song", ...song, details: arrangement };
      }
      throw new Error(`No saved pattern or song named '${target}'.`);
    }

    case "list_library": {
      const state = await transport.getState();
      return state.library;
    }

    case "delete": {
      const res = await transport.command("delete", { name: asString(args.name, "name") });
      await useStudioStore.getState().refreshState();
      return res;
    }

    case "set_alias": {
      const res = await transport.command("set_alias", {
        name: asString(args.name, "name"),
        target: asString(args.target, "target"),
      });
      await useStudioStore.getState().refreshState();
      return res;
    }

    case "remove_alias": {
      const res = await transport.command("remove_alias", {
        name: asString(args.name, "name"),
      });
      await useStudioStore.getState().refreshState();
      return res;
    }

    case "show_kit": {
      const state = await transport.getState();
      return state.kit;
    }

    case "list_device_sounds": {
      const listing = await transport.command("samples", {
        refresh: Boolean(args.refresh),
      });
      const search = asOptionalString(args.search)?.toLowerCase();
      if (!search) return listing;
      return {
        ...listing,
        sounds: listing.sounds.filter(
          (s) => s.name.toLowerCase().includes(search) || String(s.slot) === search,
        ),
      };
    }

    case "get_pads":
      return transport.command("pads", {
        group: asOptionalString(args.group) ?? null,
        pad: asOptionalString(args.pad) ?? null,
      });

    case "set_pad": {
      const settings: PadSetParams = {};
      if (typeof args.sound === "number") settings.sound = args.sound;
      if (args.channel !== undefined) settings.channel = args.channel as PadSetParams["channel"];
      if (typeof args.mode === "string") settings.mode = args.mode as PadSetParams["mode"];
      if (typeof args.level === "number") settings.level = args.level;
      if (typeof args.attack === "number") settings.attack = args.attack;
      if (typeof args.release === "number") settings.release = args.release;
      if (typeof args.pan === "number") settings.pan = args.pan;
      return transport.command("pad_set", {
        pad: asString(args.pad, "pad"),
        settings,
        project: typeof args.project === "number" ? args.project : undefined,
      });
    }

    case "undo_pad_change":
      return transport.command("pad_undo", {});

    case "open_project":
      return transport.command("project_open", {
        project: typeof args.project === "number" ? args.project : Number(args.project),
      });

    case "play_sample":
      return transport.command("play_sample", {
        slot: typeof args.slot === "number" ? args.slot : Number(args.slot),
      });

    case "sound_presets": {
      const schema = await transport.command("design_schema", {});
      return { presets: schema.presets, kit_styles: schema.kit_styles };
    }

    case "sound_design_schema":
      return transport.command("design_schema", {});

    case "design_sound": {
      let baseDesign: SoundDesign;
      if (typeof args.preset === "string" && args.preset.trim()) {
        baseDesign = await transport.command("design_preset", { name: args.preset.trim() });
      } else if (typeof args.design === "string" && args.design.trim()) {
        baseDesign = await transport.command("design_get", { name: args.design.trim() });
      } else if (args.design && typeof args.design === "object") {
        baseDesign = args.design as SoundDesign;
      } else {
        baseDesign = await transport.command("design_new", {});
      }
      const preview = await transport.command("design_preview", {
        design: baseDesign,
        similar: true,
      });
      return {
        design: preview.design,
        analysis: {
          seconds: preview.analysis.seconds,
          channels: preview.analysis.channels,
          pitch: preview.analysis.pitch,
          peak_db: preview.analysis.peak_db,
          rms_db: preview.analysis.rms_db,
          brightness: preview.analysis.brightness,
          attack: preview.analysis.attack,
          decay: preview.analysis.decay,
        },
        device: preview.device,
        similar: preview.similar,
      };
    }

    case "vary_sound": {
      const design =
        typeof args.design === "string"
          ? await transport.command("design_get", { name: args.design })
          : (args.design as SoundDesign);
      return transport.command("design_vary", {
        design,
        amount: typeof args.amount === "number" ? args.amount : 0.3,
        locks: asOptionalArray(args.locks),
        count: typeof args.count === "number" ? args.count : 4,
        seed: asOptionalNumber(args.seed),
      });
    }

    case "morph_sounds": {
      const a =
        typeof args.a === "string"
          ? await transport.command("design_get", { name: args.a })
          : (args.a as SoundDesign);
      const b =
        typeof args.b === "string"
          ? await transport.command("design_get", { name: args.b })
          : (args.b as SoundDesign);
      return transport.command("design_morph", {
        a,
        b,
        t: typeof args.t === "number" ? args.t : 0.5,
      });
    }

    case "save_design":
      return transport.command("design_save", {
        design: args.design as SoundDesign,
        name: asOptionalString(args.name) ?? null,
      });

    case "list_designs":
      return transport.command("design_library", {});

    case "upload_design": {
      const design =
        typeof args.design === "string"
          ? await transport.command("design_get", { name: args.design })
          : (args.design as SoundDesign);
      return transport.command("design_upload", {
        design,
        slot: asOptionalNumber(args.slot),
      });
    }

    case "make_kit": {
      const style = typeof args.style === "string" && args.style.trim() ? args.style.trim() : "808";
      if (args.upload) {
        return transport.command("kit_upload", {
          style,
          first_slot: asOptionalNumber(args.first_slot),
        });
      }
      return transport.command("kit", { style });
    }

    case "kit_status":
      return transport.command("kit_status", {});

    case "list_sample_bank": {
      const store = useSampleBankStore.getState();
      await store.ensureLoaded();
      const updated = useSampleBankStore.getState();
      const catalog = updated.catalog;
      if (!catalog) {
        throw new Error("Built-in sample catalog failed to load.");
      }
      const categoryFilter = asOptionalString(args.category)?.toLowerCase();
      const searchFilter = asOptionalString(args.search)?.toLowerCase();
      const samples = catalog.samples.filter((s) => {
        if (categoryFilter && s.category.toLowerCase() !== categoryFilter) return false;
        if (searchFilter) {
          const haystack = `${s.id} ${s.name} ${s.category} ${s.tags.join(" ")}`.toLowerCase();
          if (!haystack.includes(searchFilter)) return false;
        }
        return true;
      });
      return {
        activeKitId: updated.activeKitId,
        padOverrides: updated.padOverrides,
        kits: catalog.kits.map((k) => ({ id: k.id, name: k.name, description: k.description })),
        totalSamples: samples.length,
        samples: samples.slice(0, 60).map((s) => ({
          id: s.id,
          name: s.name,
          category: s.category,
          tags: s.tags,
        })),
      };
    }

    case "select_kit": {
      const store = useSampleBankStore.getState();
      await store.ensureLoaded();
      const kitId = asString(args.kit_id, "kit_id");
      const catalog = useSampleBankStore.getState().catalog;
      if (catalog && !catalog.kits.some((k) => k.id === kitId)) {
        throw new Error(
          `Unknown kit '${kitId}'. Available kits: ${catalog.kits.map((k) => k.id).join(", ")}`,
        );
      }
      store.selectKit(kitId);
      return { activeKitId: useSampleBankStore.getState().activeKitId };
    }

    case "assign_pad_sample": {
      const store = useSampleBankStore.getState();
      await store.ensureLoaded();
      const pad = asString(args.pad, "pad");
      const sampleId = asOptionalString(args.sample_id);
      if (sampleId) {
        const catalog = useSampleBankStore.getState().catalog;
        if (catalog && !catalog.samples.some((s) => s.id === sampleId)) {
          throw new Error(`Unknown sample '${sampleId}' in built-in sample bank.`);
        }
        store.assignPadSample(pad, sampleId);
        return { pad, sampleId, activeOverrides: useSampleBankStore.getState().padOverrides };
      }
      store.clearPadOverride(pad);
      return { pad, sampleId: null, activeOverrides: useSampleBankStore.getState().padOverrides };
    }

    default:
      throw new Error(`Unsupported Remote MCP tool: '${tool}'.`);
  }
}
