import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LibraryState } from "@/api/types";
import { formatSeconds, measureSection } from "@/domain/arranger";
import { STORAGE_PREFIX } from "@/domain/storage";
import { useSongStore } from "@/stores/song-store";
import { useStudioStore } from "@/stores/studio-store";

const SAMPLE_LIBRARY: LibraryState = {
  patterns: [
    { name: "intro", text: "", bpm: 120, beats: 4 },
    { name: "verse", text: "", bpm: 100, beats: 8 },
    { name: "bass", text: "", bpm: 120, beats: 4 },
    { name: "odd", text: "", bpm: 120, beats: 6 },
  ],
  songs: [{ name: "bridge", arrangement: "intro x2, bass", bpm: null }],
};

describe("arranger timing & song-store", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useSongStore.setState({
      name: "",
      arrangement: "",
      sections: [],
      lanes: [],
      issue: null,
    });
    useStudioStore.setState({
      server: {
        connection: { connected: false, port: null, channel: 1, simulated: false, listening: false },
        ports: [],
        port_error: null,
        playing: null,
        library: SAMPLE_LIBRARY,
        kit: { aliases: {}, custom: {}, pads: [] },
        activity: [],
        pass: null,
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url.includes("/api/state")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({ ok: true, result: useStudioStore.getState().server }),
          };
        }
        return { ok: true, status: 200, json: async () => ({ ok: true, result: "ok" }) };
      }),
    );
  });

  it("measures layered patterns, beat mismatches, and nested songs", () => {
    const ok = measureSection(["verse", "bass"], 2, SAMPLE_LIBRARY, ["verse", "bass"]);
    // verse (top lane) sets BPM 100, longest beats = 8 => 8 * 60 / 100 * 2 = 9.6s
    expect(ok.bpm).toBe(100);
    expect(ok.beats).toBe(8);
    expect(ok.seconds).toBeCloseTo(9.6, 4);
    expect(formatSeconds(ok.seconds ?? 0)).toBe("9.6s");
    expect(formatSeconds(75)).toBe("1:15");

    const misfit = measureSection(["verse", "odd"], 1, SAMPLE_LIBRARY, ["verse", "odd"]);
    expect(misfit.problem).toContain("doesn't fit 8 beats evenly");

    const nested = measureSection(["bridge"], 2, SAMPLE_LIBRARY, ["bridge"]);
    // intro x2 (4s) + bass (2s) = 6s * 2 = 12s
    expect(nested.song).toBe(true);
    expect(nested.seconds).toBeCloseTo(12, 4);
  });

  it("adds sections, toggles layered cells, steps repeats, reorders, and removes lanes", () => {
    const song = useSongStore.getState();
    song.addSection(["intro"]);
    song.addSection(["verse"]);
    expect(useSongStore.getState().arrangement).toBe("intro, verse");

    useSongStore.getState().toggleCell("bass", 1);
    expect(useSongStore.getState().arrangement).toBe("intro, verse+bass");

    useSongStore.getState().stepRepeat(1, 2);
    expect(useSongStore.getState().arrangement).toBe("intro, verse+bass x3");

    useSongStore.getState().moveSection(1, 0);
    expect(useSongStore.getState().arrangement).toBe("verse+bass x3, intro");

    useSongStore.getState().duplicateSection(1);
    expect(useSongStore.getState().arrangement).toBe("verse+bass x3, intro, intro");

    useSongStore.getState().removeLane("bass");
    expect(useSongStore.getState().arrangement).toBe("verse x3, intro, intro");
  });

  it("persists draft, saves song via POST /api/save_song, and deletes", async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/state")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: useStudioStore.getState().server }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true, result: "saved" }) };
    });
    vi.stubGlobal("fetch", fetchMock);

    useSongStore.getState().setName("demo");
    useSongStore.getState().setText("intro x2, bass", { fresh: true });
    const draft = JSON.parse(window.localStorage.getItem(`${STORAGE_PREFIX}song-draft`) || "{}");
    expect(draft).toEqual({ name: "demo", arrangement: "intro x2, bass" });

    await useSongStore.getState().saveSong();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/save_song",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "demo", arrangement: "intro x2, bass" }),
      }),
    );

    await useSongStore.getState().deleteSong("demo");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/delete",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ name: "demo" }) }),
    );
    expect(useSongStore.getState().name).toBe("");
    vi.unstubAllGlobals();
  });
});
