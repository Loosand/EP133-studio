import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { STORAGE_PREFIX } from "@/domain/storage";
import { useEditorStore } from "@/stores/editor-store";
import { useGuideStore } from "@/stores/guide-store";
import { useI18nStore } from "@/stores/i18n-store";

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

describe("M8 GuideDrawer (interactive lessons & official manual)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = "";
    useI18nStore.getState().setLocale("en");
    useI18nStore.getState().setMode("beginner");
    useGuideStore.setState({
      open: false,
      tab: "lessons",
      activeLessonId: "l1-beat",
      completedLessons: [],
    });

    vi.stubGlobal("EventSource", FakeEventSource);
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.stubGlobal("CSS", { supports: () => false });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    if (!Element.prototype.getAnimations) {
      Element.prototype.getAnimations = () => [];
    }
    if (!Element.prototype.scrollIntoView) {
      Element.prototype.scrollIntoView = () => {};
    }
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
        if (url.includes("/api/check")) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              ok: true,
              result: {
                bpm: 118,
                swing: 50,
                grid: "1/16",
                steps_per_beat: 4,
                step_beats: 0.25,
                length: 16,
                beats: 4,
                maps: {},
                warnings: [],
                source: "",
                tracks: [],
                score: { bpm: 118, grid: "1/16", steps_per_beat: 4, beats: 4, staves: [] },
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
                connected: false,
                port: null,
                channel: 1,
                simulated: true,
                listening: false,
              },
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
      }),
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("opens from topbar ?, loads lesson demo into editor, persists progress, lights screen icon, and filters manual", async () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Open EP-133 lessons and official guide (?)" }));
    await waitFor(() => {
      expect(screen.getByText("EP-133 Interactive Lessons & Official Manual")).toBeInTheDocument();
    });

    // Load lesson 01 demo into editor and mark done
    fireEvent.click(screen.getByRole("button", { name: "Load lesson demo & try it" }));
    expect(useEditorStore.getState().name).toBe("lesson01_four_on_floor");
    expect(useEditorStore.getState().text).toContain("@bpm 118");

    fireEvent.click(screen.getByRole("button", { name: "Mark done" }));
    expect(useGuideStore.getState().completedLessons).toContain("l1-beat");
    expect(window.localStorage.getItem(`${STORAGE_PREFIX}lessonsDone`)).toContain("l1-beat");

    // Workflow tab -> Commit callout visible
    fireEvent.click(screen.getByRole("tab", { name: "Workflow" }));
    await waitFor(() => {
      expect(screen.getByText("Why Official EP-133 Guides Emphasize Commit")).toBeInTheDocument();
    });

    // Screen Atlas tab -> click LOOP chip lights data-layer="loopIcon"
    fireEvent.click(screen.getByRole("tab", { name: "Screen Atlas" }));
    const loopBtn = await screen.findByRole("button", { name: "LOOP Active" });
    fireEvent.click(loopBtn);
    const svg = screen.getByRole("img", { name: "EP-133 Super Segment interactive icon map" });
    const loopLayer = svg.querySelector('[data-layer="loopIcon"]');
    expect(loopLayer).toHaveStyle({ opacity: "1" });

    // Manual tab -> filter by "301" and "Reverb"
    fireEvent.click(screen.getByRole("tab", { name: "Manual" }));
    const searchInput = await screen.findByRole("searchbox", { name: /Search combos/i });
    fireEvent.change(searchInput, { target: { value: "301" } });
    expect(screen.getByText("System Code: Pad Velocity On")).toBeInTheDocument();
    expect(screen.queryByText("Master Send FX 2: Reverb")).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: "Reverb" } });
    expect(screen.getByText("Master Send FX 2: Reverb")).toBeInTheDocument();

    // Shortcut ? closes drawer
    act(() => {
      fireEvent.keyDown(window, { key: "?" });
    });
    expect(useGuideStore.getState().open).toBe(false);
  }, 15000);
});
