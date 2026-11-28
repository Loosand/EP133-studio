import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { useLayoutStore } from "@/stores/layout-store";
import { useStudioStore } from "@/stores/studio-store";

class FakeEventSource {
  onopen: ((ev: Event) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  close() {}
}

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

describe("M1 studio shell", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = "";
    vi.stubGlobal("EventSource", FakeEventSource);
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    if (!Element.prototype.getAnimations) {
      Element.prototype.getAnimations = () => [];
    }
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => {};
    }
    vi.stubGlobal("CSS", { supports: () => false });
    if (!window.matchMedia) {
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }));
    }
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
        const url = String(input);
        if (url === "/api/sample_directory") {
          return {
            ok: true,
            json: async () => ({ ok: true, result: { sounds: [], occupied: 0, empty: 999, bytes: 0 } }),
          };
        }
        if (url.includes("/api/check")) {
          return {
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
                tracks: [
                  {
                    name: "kick",
                    target: { kind: "pad", label: "A.", note: 36, channel: null },
                    symbols: [..."x.....x...x....."],
                    notes: [],
                    midi_notes: [],
                    line: 1,
                  },
                ],
                score: { bpm: 96, grid: "1/16", steps_per_beat: 4, beats: 4, staves: [] },
              },
            }),
          };
        }
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            result: {
              connection: {
                connected: true,
                port: "EP-133 MIDI",
                channel: 1,
                simulated: false,
                listening: true,
              },
              ports: ["EP-133 MIDI"],
              port_error: null,
              playing: null,
              library: {
                patterns: [
                  { name: "main", text: "@bpm 120\n\nkick: x...|....|....|....\n", bpm: 120, beats: 4 },
                ],
                songs: [],
              },
              kit: {
                aliases: {},
                custom: {},
                pads: [{ pad: "A1", note: 39, project_1_sound: "kick-808", aliases: [] }],
              },
              activity: [
                {
                  type: "activity",
                  time: 1700000000,
                  source: "claude",
                  action: "connect",
                  arguments: {},
                  result: "Connected EP-133 MIDI",
                  error: null,
                },
              ],
              pass: null,
            },
          }),
        };
      }),
    );

    useStudioStore.setState({
      server: null,
      online: false,
      loading: true,
      error: null,
      view: "beat",
      pass: null,
      queued: null,
      focus: false,
      loop: true,
      playingMark: null,
      browserSound: false,
      activity: [],
      unreadLog: 0,
      logOpen: false,
      pendingPatternLoad: 0,
    });
    useLayoutStore.getState().setEditing(false);
    useLayoutStore.getState().resetView("beat");
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders topbar, loads state, switches views, and opens/closes log drawer", async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText(/1 bar · 120 BPM/i)).toBeInTheDocument();
    });

    const soundsTab = screen.getByRole("tab", { name: "Sounds" });
    fireEvent.click(soundsTab);
    expect(window.location.hash).toBe("#sounds");
    expect(screen.getByText("Pad Map")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "l" });
    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Activity Log" })).toBeInTheDocument();
    });
    expect(screen.getByText("Connected EP-133 MIDI")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Open in editor/i }));
    await waitFor(() => {
      expect(window.location.hash).toBe("#beat");
    });
    expect(screen.getByText("EP-133 K.O. II")).toBeInTheDocument();
  });

  it("enters layout edit mode and hides/restores a module card", async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText("Pattern Grid")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Customize layout/i }));
    expect(screen.getByText(/Layout Edit/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hide Patterns" }));
    expect(screen.queryByRole("heading", { name: "Patterns" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /\+ Patterns/i }));
    expect(screen.getByRole("heading", { name: "Patterns" })).toBeInTheDocument();
  });

  it("opens the hardware connection menu and shows the available MIDI port", async () => {
    render(<App />);
    await screen.findByText(/1 bar · 120 BPM/i);
    const trigger = screen.getByRole("button", { name: /^Hardware connection:/ });

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(await screen.findByRole("menu", { hidden: true })).toHaveTextContent("EP-133 MIDI");
  });
});
