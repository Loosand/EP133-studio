import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PatternList } from "@/components/beat/PatternList";
import { SongArranger } from "@/components/song/SongArranger";
import { SongExportPanel } from "@/components/song/SongExportPanel";
import { useEditorStore } from "@/stores/editor-store";
import { useSongStore } from "@/stores/song-store";
import { useStudioStore } from "@/stores/studio-store";

describe("M3 song view components", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    window.localStorage.clear();
    fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/state")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: useStudioStore.getState().server }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ ok: true, result: { sections: [], order: [], seconds: 4 } }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    useStudioStore.setState({
      server: {
        connection: { connected: false, port: null, channel: 1, simulated: false, listening: false },
        ports: [],
        port_error: null,
        playing: null,
        library: {
          patterns: [
            { name: "intro", text: "@bpm 120\n\nkick: x...\n", bpm: 120, beats: 4 },
            { name: "verse", text: "@bpm 120\n\nkick: x.x.\n", bpm: 120, beats: 4 },
          ],
          songs: [{ name: "set-one", arrangement: "intro x2, intro+verse", bpm: 120 }],
        },
        kit: { aliases: {}, custom: {}, pads: [] },
        activity: [],
        pass: null,
      },
      pass: null,
      playingMark: null,
      loop: true,
    });
    useEditorStore.setState({ name: "intro" });
    useSongStore.setState({
      name: "",
      arrangement: "",
      sections: [],
      lanes: [],
      issue: null,
    });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("adds patterns from PatternList +, edits SongArranger cells/repeats, and syncs text", async () => {
    render(
      <div>
        <PatternList />
        <SongArranger />
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add intro to song" }));
    fireEvent.click(screen.getByRole("button", { name: "Add verse to song" }));
    expect(useSongStore.getState().arrangement).toBe("intro, verse");

    // Layer verse in section 1
    fireEvent.click(screen.getByRole("button", { name: "Enable verse in section 1" }));
    expect(useSongStore.getState().arrangement).toBe("intro+verse, verse");

    // Step section 2 repeat +1
    fireEvent.click(screen.getByRole("button", { name: "Play section 2 more times" }));
    expect(useSongStore.getState().arrangement).toBe("intro+verse, verse x2");

    // Click Play song
    fireEvent.click(screen.getByRole("button", { name: "Play song" }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/play",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({ what: "intro+verse, verse x2", loop: true, now: true }),
        }),
      );
    });
  });

  it("opens a saved song from SongExportPanel and enables MIDI/MusicXML downloads", () => {
    render(
      <div>
        <SongArranger />
        <SongExportPanel />
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: "set-one" }));
    expect(useSongStore.getState().name).toBe("set-one");
    expect(useSongStore.getState().arrangement).toBe("intro x2, intro+verse");

    const midiLink = screen.getByRole("link", { name: /Download MIDI/i });
    expect(midiLink).toHaveAttribute("href", `/api/midi?what=${encodeURIComponent("intro x2, intro+verse")}`);
    const xmlLink = screen.getByRole("link", { name: /Download MusicXML/i });
    expect(xmlLink).toHaveAttribute(
      "href",
      `/api/musicxml?what=${encodeURIComponent("intro x2, intro+verse")}`,
    );
  });
});
