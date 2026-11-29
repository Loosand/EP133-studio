import { afterEach, describe, expect, it } from "vitest";
import {
  createBrowserStudioTransport,
  type WasmStudioInstance,
  type WasmStudioModule,
} from "../browser-studio-transport";
import type { StudioEvent } from "../types";

function memoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
  };
}

function fakeWasmModule(): WasmStudioModule {
  class FakeWasmStudio implements WasmStudioInstance {
    private patterns: Record<string, { text: string; saved: string }> = {};
    private songs: Record<string, { arrangement: string; bpm: number | null; saved: string }> = {};
    private aliases: Record<string, string> = {};

    constructor(snapshot?: string) {
      if (snapshot) {
        const parsed = JSON.parse(snapshot) as {
          patterns?: Record<string, { text: string; saved: string }>;
          songs?: Record<string, { arrangement: string; bpm: number | null; saved: string }>;
          aliases?: Record<string, string>;
        };
        this.patterns = parsed.patterns ?? {};
        this.songs = parsed.songs ?? {};
        this.aliases = parsed.aliases ?? {};
      }
    }

    snapshot_json() {
      return JSON.stringify({
        version: 1,
        patterns: this.patterns,
        songs: this.songs,
        aliases: this.aliases,
      });
    }

    library_json() {
      return JSON.stringify({
        patterns: Object.entries(this.patterns).map(([name, entry]) => ({
          name,
          text: entry.text,
          bpm: 120,
          length: 4,
          beats: 1,
          tracks: ["kick"],
        })),
        songs: Object.entries(this.songs).map(([name, entry]) => ({
          name,
          arrangement: entry.arrangement,
          bpm: entry.bpm,
        })),
      });
    }

    kit_json() {
      return JSON.stringify({
        aliases: { kick: "A.", ...this.aliases },
        custom: { ...this.aliases },
        pads: [{ pad: "A.", note: 36, project_1_sound: "MICRO KICK", aliases: ["kick"] }],
      });
    }

    check(text: string) {
      if (text.includes("v")) {
        throw new Error(
          JSON.stringify({
            error: "line 1, col 9: unexpected 'v'",
            issues: [{ line: 1, column: 9, message: "unexpected 'v'" }],
          }),
        );
      }
      return JSON.stringify({
        bpm: 96,
        swing: 50,
        grid: "1/16",
        length: 4,
        beats: 1,
        warnings: [],
        tracks: [],
        score: {
          bpm: 96,
          grid: "1/16",
          steps_per_beat: 4,
          beats: 1,
          staves: [{ kind: "drums", name: "drums", clef: "percussion", octave_shift: 0, bars: [[]] }],
        },
      });
    }

    arrangement(text: string) {
      return JSON.stringify({
        sections: [{ label: text, bpm: 120, beats: 4, seconds: 2, patterns: [] }],
        order: [0],
        seconds: 2,
      });
    }

    compile_play(what: string) {
      return JSON.stringify({
        label: what.includes(":") ? "pattern" : what,
        info: {
          sections: [{ label: what, bpm: 120, beats: 4, seconds: 2, patterns: [] }],
          order: [0],
          seconds: 2,
        },
        events: [
          { seconds: 0, kind: "note_on", note: 36, velocity: 100, channel: 0 },
          { seconds: 0.25, kind: "note_off", note: 36, velocity: 0, channel: 0 },
        ],
        duration: 2,
        message: "1 pattern",
      });
    }

    audition(sound: string, velocity: number) {
      return JSON.stringify({
        notes: [{ channel: 1, note: 36, velocity }],
        message: `played ${sound}`,
      });
    }

    save_pattern(name: string, text: string, saved_at: string) {
      this.patterns[name] = { text, saved: saved_at };
      return `saved pattern '${name}'`;
    }

    save_song(name: string, arrangement: string, bpm_json: string | undefined, saved_at: string) {
      this.songs[name] = {
        arrangement,
        bpm: bpm_json ? (JSON.parse(bpm_json) as number) : null,
        saved: saved_at,
      };
      return `saved song '${name}'`;
    }

    delete_entry(name: string) {
      delete this.patterns[name];
      delete this.songs[name];
      return `deleted '${name}'`;
    }

    set_alias(name: string, target: string) {
      this.aliases[name] = target;
      return `'${name}' now plays ${target}`;
    }

    remove_alias(name: string) {
      delete this.aliases[name];
      return `removed '${name}'`;
    }

    export_midi_for() {
      return new Uint8Array([0x4d, 0x54, 0x68, 0x64]);
    }

    export_musicxml_for() {
      return '<score-partwise version="4.0"/>';
    }
  }

  return {
    WasmStudio: FakeWasmStudio,
    design_schema: () => JSON.stringify({ kit_styles: ["808", "909"] }),
    design_new: () => JSON.stringify({ name: "new sound", layers: [] }),
    design_preset: (name: string) => JSON.stringify({ name, layers: [] }),
    design_preview: (designJson: string) =>
      JSON.stringify({
        design: JSON.parse(designJson),
        wav: "UklGRg==",
        analysis: {},
        device: {},
        similar: [],
        fingerprints: {},
      }),
    design_vary: (designJson: string) => JSON.stringify([JSON.parse(designJson)]),
    design_morph: (aJson: string) => aJson,
    make_kit: (style: string) => JSON.stringify([{ pad: "A.", role: "kick", design: { name: style } }]),
  };
}

describe("BrowserStudioTransport", () => {
  const cleanups: Array<() => void> = [];

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()?.();
    }
  });

  it("starts connected to Browser simulator and exposes kit aliases", async () => {
    const transport = createBrowserStudioTransport({
      loadWasm: async () => fakeWasmModule(),
      storage: memoryStorage(),
    });
    const state = await transport.getState();
    expect(state.connection.connected).toBe(true);
    expect(state.connection.simulated).toBe(true);
    expect(state.connection.port).toBe("Browser simulator");
    expect(state.kit.aliases.kick).toBe("A.");
    expect(state.library.patterns).toEqual([]);
  });

  it("checks patterns, parses structured notation issues, and exports MIDI + MusicXML", async () => {
    const transport = createBrowserStudioTransport({
      loadWasm: async () => fakeWasmModule(),
      storage: memoryStorage(),
    });

    const parsed = await transport.command("check", { text: "@bpm 96\nkick: x..x" });
    expect(parsed.bpm).toBe(96);
    expect(parsed.score.staves).toHaveLength(1);

    await expect(transport.command("check", { text: "kick: x.v." })).rejects.toMatchObject({
      name: "CommandError",
      issues: [{ line: 1, column: 9 }],
    });

    const midi = await transport.exportScore("midi", "@bpm 120\nkick: x...");
    expect(new TextDecoder().decode(new Uint8Array(midi.bytes).slice(0, 4))).toBe("MThd");

    const xml = await transport.exportScore("musicxml", "@bpm 120\nkick: x...");
    expect(new TextDecoder().decode(xml.bytes)).toContain("<score-partwise");
  });

  it("persists patterns, songs, aliases, and sound designs and emits playback events", async () => {
    const storage = memoryStorage();
    const transport = createBrowserStudioTransport({
      loadWasm: async () => fakeWasmModule(),
      storage,
    });
    const events: StudioEvent[] = [];
    const unsub = transport.listenEvents(
      (event) => events.push(event),
      () => {},
    );
    cleanups.push(unsub);

    await transport.command("save_pattern", { name: "verse", text: "@bpm 120\nkick: x..x" });
    await transport.command("save_song", { name: "demo", arrangement: "verse x2" });
    await transport.command("set_alias", { name: "cowbell", target: "A7" });

    const reopened = createBrowserStudioTransport({
      loadWasm: async () => fakeWasmModule(),
      storage,
    });
    const reopenedState = await reopened.getState();
    expect(reopenedState.library.patterns.map((p) => p.name)).toEqual(["verse"]);
    expect(reopenedState.library.songs.map((s) => s.name)).toEqual(["demo"]);
    expect(reopenedState.kit.custom.cowbell).toBe("A7");

    const schema = await transport.command("design_schema", {});
    expect(schema.kit_styles).toContain("808");
    const preset = await transport.command("design_preset", { name: "kick_808" });
    const preview = await transport.command("design_preview", { design: preset });
    expect(preview.wav).toBe("UklGRg==");
    await transport.command("design_save", { design: preset, name: "my_808" });
    expect((await transport.command("design_library", {})).designs.map((d) => d.name)).toEqual(["my_808"]);

    await transport.command("play", { what: "verse", loop: false, now: true });
    expect(events.some((e) => e.type === "pass" && e.label === "verse")).toBe(true);
    expect(events.some((e) => e.type === "note" && e.on === true && e.note === 36)).toBe(true);

    await transport.command("stop", {});
    expect(events.some((e) => e.type === "stopped")).toBe(true);
  });
});
