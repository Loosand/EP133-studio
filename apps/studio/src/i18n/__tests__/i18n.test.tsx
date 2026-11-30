import "@testing-library/jest-dom/vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { HoverTip } from "@/components/ui/hover-tip";
import { TermTip } from "@/components/ui/term-tip";
import { STORAGE_PREFIX } from "@/domain/storage";
import { LOCALE_OPTIONS, MESSAGES_BY_LOCALE } from "@/i18n";
import { enMessages } from "@/i18n/locales/en";
import { zhCNMessages } from "@/i18n/locales/zh-CN";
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

const PARTIAL_RECORD_PATHS = new Set([
  "sounds.controlGroups",
  "sounds.controlLabels",
  "sounds.engineLabels",
  "sounds.effectLabels",
]);

function collectKeyPaths(obj: unknown, prefix = ""): string[] {
  if (obj === null || typeof obj !== "object" || Array.isArray(obj)) {
    return prefix ? [prefix] : [];
  }
  if (PARTIAL_RECORD_PATHS.has(prefix)) {
    return [prefix];
  }
  const entries = Object.entries(obj as Record<string, unknown>);
  if (entries.length === 0) return prefix ? [prefix] : [];
  return entries.flatMap(([key, val]) => collectKeyPaths(val, prefix ? `${prefix}.${key}` : key));
}

describe("M6 i18n & beginner/pro mode", () => {
  let playError: string | null;

  beforeEach(() => {
    playError = null;
    window.localStorage.clear();
    window.location.hash = "";
    useI18nStore.getState().setLocale("en");
    useI18nStore.getState().setMode("beginner");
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
        if (url === "/api/play" && playError) {
          return { json: async () => ({ ok: false, error: playError }) };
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
                tracks: [],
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
              library: { patterns: [], songs: [] },
              kit: { aliases: {}, custom: {}, pads: [] },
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

  it("keeps full structural key parity between en and zh-CN catalogs", () => {
    const enPaths = collectKeyPaths(enMessages).sort();
    const zhPaths = collectKeyPaths(zhCNMessages).sort();
    expect(zhPaths).toEqual(enPaths);
    expect(LOCALE_OPTIONS.map((opt) => opt.id)).toEqual(["zh-CN", "en"]);
    expect(MESSAGES_BY_LOCALE["zh-CN"]).toBe(zhCNMessages);
    expect(MESSAGES_BY_LOCALE.en).toBe(enMessages);

    for (const tip of Object.values(zhCNMessages.hoverTips)) {
      expect(tip.title.trim().length).toBeGreaterThan(0);
      expect(tip.body.trim().length).toBeGreaterThan(0);
    }
    for (const term of Object.values(zhCNMessages.terms)) {
      expect(term.title.trim().length).toBeGreaterThan(0);
      expect(term.body.trim().length).toBeGreaterThan(0);
    }
  });

  it("switches language from EN to zh-CN in the topbar and persists selection", async () => {
    window.location.hash = "#beat";
    render(<App />);

    expect(screen.getByRole("tab", { name: enMessages.nav.beat })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: enMessages.topbar.playPattern })).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(enMessages.topbar.languageAria));
    const zhOption = await screen.findByText(zhCNMessages.meta.label);
    fireEvent.click(zhOption);

    await waitFor(() => {
      expect(useI18nStore.getState().locale).toBe("zh-CN");
      expect(document.documentElement.lang).toBe("zh-CN");
      expect(window.localStorage.getItem(`${STORAGE_PREFIX}locale`)).toBe("zh-CN");
      expect(screen.getByRole("tab", { name: zhCNMessages.nav.beat })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: zhCNMessages.topbar.playPattern })).toBeInTheDocument();
    });
  });

  it("shows HoverTip card and TermTip in Beginner mode and toggles cleanly to Pro mode", async () => {
    useI18nStore.getState().setLocale("zh-CN");
    window.location.hash = "#beat";

    render(
      <div>
        <HoverTip id="stop">
          <button type="button">{zhCNMessages.topbar.stop}</button>
        </HoverTip>
        <TermTip id="swing" />
      </div>,
    );

    const stop = screen.getByRole("button", { name: zhCNMessages.topbar.stop });
    const tooltip = screen.getByRole("tooltip", { hidden: true });
    expect(tooltip).toHaveAttribute("data-closed");
    fireEvent.keyDown(document.body, { key: "Tab" });
    act(() => stop.focus());
    await waitFor(() => expect(tooltip).toHaveAttribute("data-open"));
    expect(tooltip).toHaveTextContent(zhCNMessages.hoverTips.stop.title);
    expect(stop).toHaveAttribute("aria-describedby", tooltip.id);
    const termBtn = screen.getByLabelText(zhCNMessages.terms.swing.title);
    expect(termBtn).toBeInTheDocument();
    fireEvent.click(termBtn);
    expect(await screen.findByRole("dialog", { hidden: true })).toHaveTextContent("TIMING");

    cleanup();
    render(<App />);
    expect(screen.getByText(zhCNMessages.topbar.beginnerMode)).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText(zhCNMessages.topbar.modeAria));

    await waitFor(() => {
      expect(useI18nStore.getState().mode).toBe("pro");
      expect(window.localStorage.getItem(`${STORAGE_PREFIX}mode`)).toBe("pro");
      expect(screen.getByText(zhCNMessages.topbar.proMode)).toBeInTheDocument();
    });
  });

  it("localizes a playback error and updates its toast when the interface language changes", async () => {
    playError =
      "not connected to a MIDI device. Call connect() first (list_midi_ports() shows what's available)";
    useI18nStore.getState().setLocale("zh-CN");
    window.location.hash = "#beat";
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: zhCNMessages.topbar.playPattern }));
    const toast = () => document.querySelector('[data-slot="toast"]');
    await waitFor(() => expect(toast()).toHaveTextContent(zhCNMessages.notifications.playbackFailed));
    expect(toast()).toHaveTextContent(zhCNMessages.notifications.midiPlaybackDisconnected);
    expect(toast()).not.toHaveTextContent("list_midi_ports");

    fireEvent.click(screen.getByLabelText(zhCNMessages.topbar.languageAria));
    fireEvent.click(await screen.findByText(enMessages.meta.label));
    await waitFor(() => expect(toast()).toHaveTextContent(enMessages.notifications.midiPlaybackDisconnected));
    expect(toast()).toHaveTextContent(enMessages.notifications.playbackFailed);
    fireEvent.click(screen.getByLabelText(enMessages.notifications.dismiss));
  });
});
