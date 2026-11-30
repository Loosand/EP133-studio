import { Ep133Screen } from "@ep133/hardware/screen";
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "@/App";
import { TutorialWorkbench } from "@/components/learn/TutorialWorkbench";
import { useGuideStore } from "@/stores/guide-store";
import { useI18nStore } from "@/stores/i18n-store";
import { useLayoutStore } from "@/stores/layout-store";
import { useLearnStore } from "@/stores/learn-store";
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

const SAMPLE_CATALOG = [
  {
    id: "4",
    title: "Buttons and combos",
    zhTitle: "按键与组合键",
    source: "https://teenage.engineering/guides/ep-133/buttons-and-combos",
    parent: "",
    kind: "archive",
    path: "guides/04-buttons-and-combos/index.md",
    zhPath: "guides.zh-CN/04-buttons-and-combos/index.md",
  },
  {
    id: "7.1",
    title: "Make a beat from scratch!",
    zhTitle: "从零开始，实时录制一段节拍",
    source: "https://teenage.engineering/guides/ep-133/get-started#7.1-make-a-beat-from-scratch",
    parent: "7",
    kind: "archive",
    path: "guides/07-get-started/7.1-make-a-beat-from-scratch/index.md",
    zhPath: "guides.zh-CN/07-get-started/7.1-make-a-beat-from-scratch/index.md",
  },
  {
    id: "7.2",
    title: "Sequence a beat from scratch!",
    zhTitle: "从零开始，用步进音序写节拍",
    source: "https://teenage.engineering/guides/ep-133/get-started#7.2-sequencing-a-beat-from-scratch",
    parent: "7",
    kind: "archive",
    path: "guides/07-get-started/7.2-sequencing-a-beat-from-scratch/index.md",
    zhPath: "guides.zh-CN/07-get-started/7.2-sequencing-a-beat-from-scratch/index.md",
  },
  {
    id: "14.2",
    title: "Midi note map",
    zhTitle: "MIDI 音符映射",
    source: "https://teenage.engineering/guides/ep-133/system#14.2-midi-note-map",
    parent: "14",
    kind: "archive",
    path: "guides/14-system/14.2-midi-note-map/index.md",
    zhPath: "guides.zh-CN/14-system/14.2-midi-note-map/index.md",
  },
];

const SAMPLE_DOCS: Record<string, string> = {
  "guides.zh-CN/07-get-started/7.1-make-a-beat-from-scratch/index.md": `# 7.1 从零开始，实时录制一段节拍

[English](../../../guides/07-get-started/7.1-make-a-beat-from-scratch/index.md)

[教程目录](../../index.md) / [上一层](../index.md)

## 1. 选择一个空项目

![选择一个空项目 · 原图](../../../assets/07-get-started/demo.svg)

按住 \`MAIN\`，再按 1–9 中的一枚打击垫。也可以看 [按键与组合键](../../04-buttons-and-combos/index.md)。

## 2. 给打击垫装入音色

按 \`SOUND\` 进入音色浏览，再选 \`A\` 组和一枚打击垫。

## 5. 录下鼓点

点按 \`RECORD\` 与 \`PLAY\` 录制鼓点。
`,
  "guides/07-get-started/7.1-make-a-beat-from-scratch/index.md": `# 7.1 Make a beat from scratch!

## 1. Select an empty project

Hold \`MAIN\` and press a pad 1–9.

## 2. Assign sounds to pads

Press \`SOUND\` and select group \`A\`.
`,
  "guides.zh-CN/04-buttons-and-combos/index.md": `# 4 按键与组合键

使用 \`SHIFT\` 与各功能键组合。
`,
  "guides.zh-CN/07-get-started/7.2-sequencing-a-beat-from-scratch/index.md": `# 7.2 从零开始，用步进音序写节拍

## 1. 选择一个空项目

按住 \`MAIN\`，再按 6 号打击垫。

## 2. 步进录入

按住 \`RECORD\` 写入音符。
`,
  "guides.zh-CN/14-system/14.2-midi-note-map/index.md": `# 14.2 MIDI 音符映射

| MIDI 音符编号 | 音名 | 组 | 打击垫 |
| --- | --- | --- | --- |
| 36 | c2 | a | . |
| 44 | g#2 | a | 6 |
`,
};

function stubGuideFetch(localGuideAvailable = true) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/__local-guide/catalog.json") {
        if (!localGuideAvailable) {
          return { ok: false, status: 404, json: async () => ({ error: "not found" }) };
        }
        return { ok: true, status: 200, json: async () => SAMPLE_CATALOG };
      }
      if (url.startsWith("/__local-guide/doc")) {
        if (!localGuideAvailable) {
          return { ok: false, status: 404, text: async () => "" };
        }
        const parsed = new URL(url, "http://127.0.0.1");
        const docPath = parsed.searchParams.get("path") ?? "";
        const content = SAMPLE_DOCS[docPath];
        if (!content) return { ok: false, status: 404, text: async () => "" };
        return { ok: true, status: 200, text: async () => content };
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
    }),
  );
}

describe("Learn view & Interactive Tutorial UI", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = "";
    useI18nStore.getState().setLocale("zh-CN");
    useGuideStore.setState({ open: false, tab: "lessons" });
    useLayoutStore.getState().resetView("learn");
    useLearnStore.getState().resetLearnState();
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
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("switches to #learn, renders 50/50 split with LCD PREVIEW and bidirectional MAIN hold highlight", async () => {
    stubGuideFetch();
    render(<App />);

    const learnTab = await screen.findByRole("tab", { name: "教程" });
    fireEvent.click(learnTab);

    expect(window.location.hash).toBe("#learn");
    expect(await screen.findByText("1. 选择一个空项目")).toBeInTheDocument();

    // Sparse overlay injects P.06 LCD PREVIEW badge on left hardware screen
    const previewBadge = document.querySelector('[data-slot="screen-preview-badge"]');
    expect(previewBadge).toBeInTheDocument();
    expect(previewBadge).toHaveTextContent("PREVIEW");

    // Left hardware MAIN key is highlighted with hold intent
    const mainControl = document.querySelector('[data-control-id="MAIN"]');
    expect(mainControl).toHaveAttribute("data-tutorial-intent", "hold");

    // Reverse lookup: toggle on and click SHIFT on left panel -> jumps to chapter 4 while staying on #learn
    fireEvent.click(screen.getByRole("button", { name: "点左侧按键查章节" }));
    const shiftControl = document.querySelector('[data-control-id="SHIFT"]');
    expect(shiftControl).toBeTruthy();
    if (shiftControl) fireEvent.click(shiftControl);

    expect(await screen.findByText("4 按键与组合键")).toBeInTheDocument();
    expect(window.location.hash).toBe("#learn");
  });

  it("supports step-flow navigation, full-page mode, done toggle, theory disclosure, and audio demo playback", async () => {
    stubGuideFetch();
    const playSpy = vi.spyOn(useStudioStore.getState(), "playWhat").mockResolvedValue();

    render(<TutorialWorkbench />);

    expect(await screen.findByText("1. 选择一个空项目")).toBeInTheDocument();
    expect(screen.getAllByText("MAIN").some((el) => el.tagName === "KBD")).toBe(true);
    const img = screen.getByAltText("选择一个空项目 · 原图") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("/__local-guide/assets/07-get-started/demo.svg");

    // Mark step 1 done manually
    fireEvent.click(screen.getByRole("button", { name: "我已完成" }));
    expect(useLearnStore.getState().completedSteps["7.1"]).toContain("7.1#step-1");

    // Step to next step ("2. 给打击垫装入音色") then jump to step 5 (with AudioDemoSpec)
    fireEvent.click(screen.getByRole("button", { name: "下一步" }));
    expect(await screen.findByText("2. 给打击垫装入音色")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "下一步" }));
    expect(await screen.findByText("5. 录下鼓点")).toBeInTheDocument();

    // Audio demo triggers Studio playWhat
    const demoBtn = screen.getByRole("button", { name: /示范：经典四踩/ });
    fireEvent.click(demoBtn);
    await waitFor(() => {
      expect(playSpy).toHaveBeenCalledTimes(1);
    });

    // Switch to Full Page view and back
    fireEvent.click(screen.getByText("整页长文"));
    expect(await screen.findByText("选择一个空项目")).toBeInTheDocument();
    expect(screen.getByText("给打击垫装入音色")).toBeInTheDocument();
  });

  it("filters table-ref (14.2) rows and highlights GROUP_A + PAD_6 on row click", async () => {
    stubGuideFetch();
    useLearnStore.getState().selectChapter("14.2");
    render(<TutorialWorkbench />);

    expect(await screen.findByText("14.2 MIDI 音符映射")).toBeInTheDocument();
    const filterInput = screen.getByPlaceholderText("按关键字筛选表格行…");
    fireEvent.change(filterInput, { target: { value: "g#2" } });

    expect(screen.queryByText("c2")).not.toBeInTheDocument();
    const rowCell = screen.getByText("g#2");
    fireEvent.click(rowCell);

    expect(useLearnStore.getState().baseHighlights).toEqual([
      { id: "GROUP_A", intent: "press" },
      { id: "PAD_6", intent: "press" },
    ]);
  });

  it("renders Ep133Screen previewOverlay and restores live display when cleared", () => {
    const { rerender } = render(
      <Ep133Screen
        activeGroup="A"
        playing={false}
        loop={true}
        connected={false}
        browserSound={true}
        activeMode="main"
        swingActive={false}
        faderActive={false}
        dialXActive={false}
        dialYActive={false}
        previewOverlay={{ digits: "P.06", activeMode: "main", caption: "Empty project 6" }}
      />,
    );

    expect(document.querySelector('[data-slot="screen-preview-badge"]')).toBeInTheDocument();
    expect(screen.getByText("Empty project 6")).toBeInTheDocument();

    rerender(
      <Ep133Screen
        activeGroup="A"
        playing={false}
        loop={true}
        connected={false}
        browserSound={true}
        activeMode="main"
        swingActive={false}
        faderActive={false}
        dialXActive={false}
        dialYActive={false}
        previewOverlay={null}
      />,
    );

    expect(document.querySelector('[data-slot="screen-preview-badge"]')).not.toBeInTheDocument();
  });

  it("loads original bilingual built-in interactive curriculum when local guide mirror returns 404", async () => {
    stubGuideFetch(false);

    render(<App />);

    const learnTab = await screen.findByRole("tab", { name: "教程" });
    fireEvent.click(learnTab);

    // Built-in curriculum defaults to 7.1 with LCD PREVIEW and hardware highlight
    expect(await screen.findByText("1. 选一个空白工程（P.06–P.09）")).toBeInTheDocument();
    expect(document.querySelector('[data-slot="screen-preview-badge"]')).toBeInTheDocument();
    expect(document.querySelector('[data-control-id="MAIN"]')).toHaveAttribute(
      "data-tutorial-intent",
      "hold",
    );

    // Language switch toggles built-in course to English
    fireEvent.click(screen.getByRole("radio", { name: "EN" }));
    expect(await screen.findByText("1. Select an Empty Project (P.06–P.09)")).toBeInTheDocument();

    // Reverse lookup resolves hardware click to built-in chapter 4
    fireEvent.click(screen.getByRole("button", { name: "点左侧按键查章节" }));
    const shiftControl = document.querySelector('[data-control-id="SHIFT"]');
    expect(shiftControl).toBeTruthy();
    if (shiftControl) fireEvent.click(shiftControl);
    expect(await screen.findAllByText("Panel Zones, Keys & Modifiers")).not.toHaveLength(0);

    // Open TOC -> jump to 14.1 Essential Key Combos -> clicking a row highlights its keys
    fireEvent.click(screen.getByRole("button", { name: "目录" }));
    expect(await screen.findByText(/EP-133 互动课程/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /14\.1.*Essential Key Combos/ }));
    const commitRowCell = await screen.findByText("COMMIT Scene");
    fireEvent.click(commitRowCell);
    expect(useLearnStore.getState().baseHighlights).toEqual([
      { id: "SHIFT", intent: "press" },
      { id: "MAIN", intent: "press" },
    ]);
  });
});
