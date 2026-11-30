import { describe, expect, it, vi } from "vitest";
import { compileTutorialDocument, stripGuideBoilerplate } from "@/domain/learn/compiler";
import {
  ALL_HARDWARE_CONTROL_IDS,
  CONTROL_TO_CHAPTER_MAP,
  extractControlsFromMarkdown,
  formatControlGuideText,
  resolveBacktickControl,
} from "@/domain/learn/control-registry";
import {
  extractGuideAssets,
  fetchGuideCatalog,
  fetchGuideMarkdown,
  resolveRelativePosixPath,
  rewriteGuideAssetUrl,
} from "@/domain/learn/guide-client";
import type { ChapterOverlay, GuideCatalogEntry } from "@/domain/learn/types";

interface NodeFsLike {
  existsSync: (filePath: string) => boolean;
  readFileSync: (filePath: string, encoding: "utf8") => string;
}

async function loadLocalGuideCorpus(): Promise<{ fs: NodeFsLike; rootPath: string } | null> {
  const fsModuleId = "node:fs";
  try {
    const fs = (await import(/* @vite-ignore */ fsModuleId)) as NodeFsLike;
    const candidate = decodeURIComponent(
      new URL("../../../../../../docs/.local/ep133-reference", import.meta.url).pathname,
    );
    if (fs.existsSync(`${candidate}/guides/catalog.json`)) {
      return { fs, rootPath: candidate };
    }
  } catch {
    // Skip local corpus checks in non-Node environments.
  }
  return null;
}

const SAMPLE_ENTRY: GuideCatalogEntry = {
  id: "7.1",
  title: "Make a beat from scratch!",
  zhTitle: "从零开始，实时录制一段节拍",
  source: "https://teenage.engineering/guides/ep-133/get-started#7.1",
  parent: "7",
  kind: "archive",
  path: "guides/07-get-started/7.1-make-a-beat-from-scratch/index.md",
  zhPath: "guides.zh-CN/07-get-started/7.1-make-a-beat-from-scratch/index.md",
};

describe("guide-client & asset resolution", () => {
  it("resolves relative POSIX paths and rewrites local assets URLs", () => {
    const docPath = "guides.zh-CN/07-get-started/7.1-make-a-beat-from-scratch/index.md";
    expect(resolveRelativePosixPath(docPath, "../../../assets/07-get-started/demo.svg")).toBe(
      "assets/07-get-started/demo.svg",
    );
    expect(rewriteGuideAssetUrl(docPath, "../../../assets/07-get-started/demo.svg")).toBe(
      "/__local-guide/assets/07-get-started/demo.svg",
    );
    expect(rewriteGuideAssetUrl(docPath, "https://example.com/a.svg")).toBe("https://example.com/a.svg");
  });

  it("extracts unique assets outside fenced code blocks", () => {
    const docPath = "guides.zh-CN/07-get-started/7.1/index.md";
    const md = `
![图1](../../../assets/a.svg)
\`\`\`md
![ignore](../../../assets/ignored.svg)
\`\`\`
![图1重复](../../../assets/a.svg)
![图2](../../../assets/b.webp)
`;
    const assets = extractGuideAssets(md, docPath);
    expect(assets.map((a) => a.resolvedPath)).toEqual(["assets/a.svg", "assets/b.webp"]);
    expect(assets.map((a) => a.url)).toEqual(["/__local-guide/assets/a.svg", "/__local-guide/assets/b.webp"]);
  });

  it("validates strict catalog and markdown fetch responses", async () => {
    const fakeInvalidCatalogFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true, result: {} }),
    }) as unknown as typeof fetch;
    expect(await fetchGuideCatalog(fakeInvalidCatalogFetch)).toBeNull();

    const fakeValidFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("catalog.json")) {
        return { ok: true, json: async () => [SAMPLE_ENTRY] } as Response;
      }
      return { ok: true, text: async () => "# Hello" } as Response;
    }) as unknown as typeof fetch;

    const catalog = await fetchGuideCatalog(fakeValidFetch);
    expect(catalog).toHaveLength(1);
    expect(await fetchGuideMarkdown(SAMPLE_ENTRY.zhPath, fakeValidFetch)).toBe("# Hello");
  });
});

describe("control-registry", () => {
  it("resolves primary & secondary controls and rejects FMT / TE032AS001", () => {
    expect(resolveBacktickControl("MAIN")).toBe("MAIN");
    expect(resolveBacktickControl("CHOP")).toBe("SAMPLE");
    expect(resolveBacktickControl("−")).toBe("MINUS");
    expect(resolveBacktickControl("-")).toBe("MINUS");
    expect(resolveBacktickControl("+")).toBe("PLUS");
    expect(resolveBacktickControl(".")).toBe("PAD_DOT");
    expect(resolveBacktickControl("ENTER")).toBe("PAD_ENTER");
    expect(resolveBacktickControl("FMT")).toBeNull();
    expect(resolveBacktickControl("TE032AS001")).toBeNull();
  });

  it("extracts controls with zh/en verb intents and avoids range explosion", () => {
    const controls = extractControlsFromMarkdown(
      "按住 `MAIN`，再按 1–9 中的一枚打击垫。按 `TIMING` 后转动橙色旋钮 `X`，再推高推子。忽略 `FMT` 和 `TE032AS001`。",
    );
    expect(controls).toEqual([
      { id: "MAIN", intent: "hold" },
      { id: "TIMING", intent: "press" },
      { id: "KNOB_X", intent: "turn" },
      { id: "FADER_SLIDER", intent: "slide" },
    ]);

    const enControls = extractControlsFromMarkdown(
      "Hold `SHIFT` and press `−`. Turn the grey knob `Y` and slide fader.",
    );
    expect(enControls).toEqual([
      { id: "SHIFT", intent: "hold" },
      { id: "MINUS", intent: "press" },
      { id: "KNOB_Y", intent: "turn" },
      { id: "FADER_SLIDER", intent: "slide" },
    ]);

    expect(formatControlGuideText(controls.slice(0, 2), "zh-CN")).toBe("按住 MAIN + 点按 TIMING");
    expect(formatControlGuideText(controls.slice(0, 2), "en")).toBe("HOLD MAIN + PRESS TIMING");
  });

  it("maps every single HardwareControlId in CONTROL_TO_CHAPTER_MAP", () => {
    for (const id of ALL_HARDWARE_CONTROL_IDS) {
      expect(CONTROL_TO_CHAPTER_MAP[id]).toBeTruthy();
    }
  });
});

describe("4-stage tutorial compiler", () => {
  it("strips mirror boilerplate and ignores ## headings inside fenced code blocks", () => {
    const md = `# 4.4 Shift
[English](../../../guides/04-buttons-and-combos/4.4-shift/index.md)

[教程目录](../../index.md) / [上一层](../index.md)

\`\`\`md
## Not a section
\`\`\`

按住 \`SHIFT\` 查看次级功能。

[官方页面](https://teenage.engineering/guides/ep-133)
`;
    const cleaned = stripGuideBoilerplate(md);
    expect(cleaned).not.toContain("[English]");
    expect(cleaned).not.toContain("[官方页面]");

    const compiled = compileTutorialDocument(md, { ...SAMPLE_ENTRY, id: "4.4", parent: "4" }, []);
    expect(compiled.archetype).toBe("simple-note");
    expect(compiled.sections).toHaveLength(0);
    expect(compiled.introControls).toEqual([{ id: "SHIFT", intent: "hold" }]);
  });

  it("classifies all 5 page archetypes deterministically", () => {
    const child = { ...SAMPLE_ENTRY, id: "7.1", parent: "7" };

    const hubDoc = compileTutorialDocument(
      "# 7 上手练习\n\n## 本章小节\n\n- [7.1](7.1/index.md)\n",
      { ...SAMPLE_ENTRY, id: "7", parent: "" },
      [child],
    );
    expect(hubDoc.archetype).toBe("hub");

    const stepDoc = compileTutorialDocument(
      "# 7.1\n\n## 1. 第一步\n\n按 `MAIN`。\n\n## 2. 第二步\n\n按 `PLAY`。\n",
      SAMPLE_ENTRY,
      [],
    );
    expect(stepDoc.archetype).toBe("step-flow");
    expect(stepDoc.sections.map((s) => s.stepNumber)).toEqual([1, 2]);

    const tableDoc = compileTutorialDocument(
      "# 14.2 MIDI Note Map\n\n| Note | Pad |\n| --- | --- |\n| 36 | . |\n",
      { ...SAMPLE_ENTRY, id: "14.2", parent: "14" },
      [],
    );
    expect(tableDoc.archetype).toBe("table-ref");

    const topicsDoc = compileTutorialDocument(
      "# 8.1 Sound\n\n## 音色选择\n\n按 `SOUND`。\n\n## 音色编辑\n\n按 `SHIFT`。\n",
      { ...SAMPLE_ENTRY, id: "8.1", parent: "8" },
      [],
    );
    expect(topicsDoc.archetype).toBe("topic-cards");

    const noteDoc = compileTutorialDocument("# 4.4 Shift\n\n按住 `SHIFT`。", SAMPLE_ENTRY, []);
    expect(noteDoc.archetype).toBe("simple-note");
  });

  it("merges sparse ChapterOverlay metadata onto matching sections", () => {
    const overlay: ChapterOverlay = {
      chapterId: "7.1",
      steps: [
        {
          stepAnchor: "step-1",
          controlsOverride: [
            { id: "MAIN", intent: "hold" },
            { id: "PAD_6", intent: "press" },
          ],
          screenPreview: { digits: "P.06", activeMode: "main", caption: "空项目 6" },
          theoryNote: { title: "原理", body: "说明" },
          verify: { kind: "device_project", min: 6, max: 9 },
        },
      ],
    };

    const doc = compileTutorialDocument(
      "# 7.1\n\n## 1. 选空项目\n\n按住 `MAIN`。\n\n## 2. 换音色\n\n按 `SOUND`。\n",
      SAMPLE_ENTRY,
      [],
      overlay,
    );
    expect(doc.sections[0]?.controls).toEqual([
      { id: "MAIN", intent: "hold" },
      { id: "PAD_6", intent: "press" },
    ]);
    expect(doc.sections[0]?.screenPreview?.digits).toBe("P.06");
    expect(doc.sections[0]?.verify).toEqual({ kind: "device_project", min: 6, max: 9 });
    expect(doc.sections[1]?.controls).toEqual([{ id: "SOUND", intent: "press" }]);
  });
});

describe("real 89-page OS 2.5 guide corpus & 1040 asset integrity", () => {
  it("compiles all 89 zh-CN and en docs, validates archetypes, control links, and verifies every image asset exists", async () => {
    const local = await loadLocalGuideCorpus();
    if (!local) return;
    const { fs, rootPath } = local;

    const catalog = JSON.parse(
      fs.readFileSync(`${rootPath}/guides/catalog.json`, "utf8"),
    ) as GuideCatalogEntry[];

    expect(catalog).toHaveLength(89);

    const catalogIds = new Set(catalog.map((e) => e.id));
    for (const ctrlId of ALL_HARDWARE_CONTROL_IDS) {
      expect(catalogIds.has(CONTROL_TO_CHAPTER_MAP[ctrlId])).toBe(true);
    }

    const archetypeCounts = {
      hub: 0,
      "step-flow": 0,
      "table-ref": 0,
      "topic-cards": 0,
      "simple-note": 0,
    };

    const byId = new Map<string, ReturnType<typeof compileTutorialDocument>>();
    let verifiedAssetCount = 0;

    for (const entry of catalog) {
      const children = catalog.filter((c) => c.parent === entry.id);

      const zhRaw = fs.readFileSync(`${rootPath}/${entry.zhPath}`, "utf8");
      const zhDoc = compileTutorialDocument(zhRaw, entry, children, undefined, entry.zhPath);
      archetypeCounts[zhDoc.archetype] += 1;
      byId.set(entry.id, zhDoc);

      const enRaw = fs.readFileSync(`${rootPath}/${entry.path}`, "utf8");
      const enDoc = compileTutorialDocument(enRaw, entry, children, undefined, entry.path);
      expect(enDoc.id).toBe(entry.id);

      for (const doc of [zhDoc, enDoc]) {
        for (const asset of doc.assets) {
          if (asset.resolvedPath.startsWith("assets/")) {
            const diskPath = `${rootPath}/${asset.resolvedPath}`;
            expect(fs.existsSync(diskPath)).toBe(true);
            verifiedAssetCount += 1;
          }
        }
      }
    }

    expect(archetypeCounts).toEqual({
      hub: 7,
      "step-flow": 16,
      "table-ref": 5,
      "topic-cards": 35,
      "simple-note": 26,
    });
    expect(verifiedAssetCount).toBeGreaterThanOrEqual(1000);

    expect(byId.get("7")?.archetype).toBe("hub");
    expect(byId.get("7.1")?.archetype).toBe("step-flow");
    expect(byId.get("7.1")?.sections).toHaveLength(16);
    expect(byId.get("7.2")?.archetype).toBe("step-flow");
    expect(byId.get("7.2")?.sections).toHaveLength(19);
    expect(byId.get("14.2")?.archetype).toBe("table-ref");
    expect(byId.get("8.1")?.archetype).toBe("topic-cards");
    expect(byId.get("4.4")?.archetype).toBe("simple-note");
  });
});
