import { emptyModel, modelToText } from "@ep133/core/model";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { STORAGE_PREFIX } from "@/domain/storage";
import { useEditorStore } from "@/stores/editor-store";
import { useStudioStore } from "@/stores/studio-store";

describe("editor-store", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useEditorStore.setState({
      name: "",
      text: modelToText(emptyModel()),
      model: emptyModel(),
      pattern: null,
      issues: [],
      warnings: [],
      stale: false,
      tab: "grid",
      brush: "cycle",
      history: [],
      future: [],
    });
    useStudioStore.setState({
      server: null,
      playingMark: null,
      browserSound: false,
    });
  });

  it("loads saved draft on init and saves edits back to localStorage", () => {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}draft`,
      JSON.stringify({ name: "boom", text: "@bpm 88\n\nkick: x...|....|x...|....\n" }),
    );

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          result: {
            bpm: 88,
            swing: 50,
            grid: "1/16",
            steps_per_beat: 4,
            step_beats: 0.25,
            length: 16,
            beats: 4,
            maps: {},
            warnings: [],
            source: "@bpm 88\n\nkick: x...|....|x...|....\n",
            tracks: [],
            score: { bpm: 88, grid: "1/16", steps_per_beat: 4, beats: 4, staves: [] },
          },
        }),
      }),
    );

    useEditorStore.getState().init();
    expect(useEditorStore.getState().name).toBe("boom");
    expect(useEditorStore.getState().text).toContain("@bpm 88");

    useEditorStore.getState().setName("bap");
    const saved = JSON.parse(window.localStorage.getItem(`${STORAGE_PREFIX}draft`) || "{}");
    expect(saved.name).toBe("bap");
    vi.unstubAllGlobals();
  });

  it("supports editModel + undo + redo + stepTempo clamping", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          result: {
            bpm: 96,
            swing: 54,
            grid: "1/16",
            steps_per_beat: 4,
            step_beats: 0.25,
            length: 16,
            beats: 4,
            maps: {},
            warnings: [],
            source: "",
            tracks: [],
            score: { bpm: 96, grid: "1/16", steps_per_beat: 4, beats: 4, staves: [] },
          },
        }),
      }),
    );

    useEditorStore.getState().stepTempo(4); // 96 -> 100
    expect(useEditorStore.getState().model?.bpm).toBe(100);
    expect(useEditorStore.getState().history).toHaveLength(1);

    useEditorStore.getState().stepTempo(500); // clamped to 240
    expect(useEditorStore.getState().model?.bpm).toBe(240);

    useEditorStore.getState().undo();
    expect(useEditorStore.getState().text).toContain("@bpm 100");
    expect(useEditorStore.getState().future).toHaveLength(1);

    useEditorStore.getState().redo();
    expect(useEditorStore.getState().text).toContain("@bpm 240");
    vi.unstubAllGlobals();
  });

  it("captures check errors with issues and stale flag, and saves named patterns", async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/check")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: false,
            error: "syntax error",
            issues: [{ line: 3, column: 6, message: "bad step symbol" }],
          }),
        };
      }
      if (url.includes("/api/save_pattern")) {
        return { ok: true, status: 200, json: async () => ({ ok: true, result: "saved" }) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          result: {
            connection: { connected: false, port: null, channel: 1, simulated: false, listening: false },
            ports: [],
            port_error: null,
            playing: null,
            library: { patterns: [], songs: [] },
            kit: { aliases: {}, custom: {}, pads: [] },
            activity: [],
            pass: null,
          },
        }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    await useEditorStore.getState().checkText();
    expect(useEditorStore.getState().stale).toBe(true);
    expect(useEditorStore.getState().issues[0]?.message).toBe("bad step symbol");

    useEditorStore.getState().setName("groove");
    await useEditorStore.getState().savePattern();
    expect(fetchMock).toHaveBeenCalledWith("/api/save_pattern", expect.objectContaining({ method: "POST" }));
    vi.unstubAllGlobals();
  });
});
