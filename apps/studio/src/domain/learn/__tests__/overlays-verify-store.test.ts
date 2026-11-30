import { parsePatternNotation } from "@ep133/core/pattern-parser";
import { beforeEach, describe, expect, it } from "vitest";
import { BUILTIN_GUIDE_CATALOG, getBuiltInTutorialMarkdown } from "@/domain/learn/builtin-curriculum";
import { CHAPTER_OVERLAYS, getChapterOverlay } from "@/domain/learn/chapter-overlays";
import { compileTutorialDocument } from "@/domain/learn/compiler";
import { ALL_HARDWARE_CONTROL_IDS } from "@/domain/learn/control-registry";
import type { GuideCatalogEntry, PageArchetype } from "@/domain/learn/types";
import { createVerificationEvaluator, type VerificationSnapshot } from "@/domain/learn/verify-engine";
import { useLearnStore } from "@/stores/learn-store";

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

const BASE_SNAPSHOT: VerificationSnapshot = {
  project: 1,
  group: "A",
  selectedPad: "A.",
  padSounds: { "A.": 101 },
  transportPlaying: false,
  transportBpm: 96,
};

describe("chapter-overlays", () => {
  it("contains valid @ep133/core pattern-parser notation for every audio demo", () => {
    let demoCount = 0;
    for (const overlay of Object.values(CHAPTER_OVERLAYS)) {
      for (const step of overlay.steps ?? []) {
        for (const demo of step.demos ?? []) {
          demoCount += 1;
          const parsed = parsePatternNotation(demo.notationText);
          expect(parsed.error).toBeNull();
          expect(parsed.tracks.length).toBeGreaterThan(0);
          expect(parsed.bpm).toBe(demo.bpm);
          if (demo.swing !== undefined) {
            expect(parsed.swing).toBe(demo.swing);
          }
        }
      }
    }
    expect(demoCount).toBeGreaterThanOrEqual(8);
  });

  it("matches every 7.1 and 7.2 stepAnchor against the real compiled official docs", async () => {
    const local = await loadLocalGuideCorpus();
    if (!local) return;
    const { fs, rootPath } = local;

    const catalog = JSON.parse(
      fs.readFileSync(`${rootPath}/guides/catalog.json`, "utf8"),
    ) as GuideCatalogEntry[];

    for (const chapterId of ["7.1", "7.2"] as const) {
      const entry = catalog.find((e) => e.id === chapterId);
      expect(entry).toBeDefined();
      if (!entry) continue;
      const overlay = getChapterOverlay(chapterId);
      expect(overlay).toBeDefined();

      const raw = fs.readFileSync(`${rootPath}/${entry.zhPath}`, "utf8");
      const compiled = compileTutorialDocument(raw, entry, [], overlay, entry.zhPath);
      const sectionAnchors = new Set(compiled.sections.map((s) => s.anchor));
      for (const step of overlay?.steps ?? []) {
        expect(sectionAnchors.has(step.stepAnchor)).toBe(true);
      }
    }
  });
});

describe("builtin-curriculum (production P4 fallback)", () => {
  it("compiles all built-in chapters in zh-CN and en, covers all 5 archetypes, and matches overlays 7.1–12", () => {
    const archetypes = new Set<PageArchetype>();

    for (const entry of BUILTIN_GUIDE_CATALOG) {
      const children = BUILTIN_GUIDE_CATALOG.filter((c) => c.parent === entry.id);
      const overlay = getChapterOverlay(entry.id);

      for (const docPath of [entry.zhPath, entry.path]) {
        const md = getBuiltInTutorialMarkdown(docPath);
        expect(md).not.toBeNull();
        if (!md) continue;

        const compiled = compileTutorialDocument(md, entry, children, overlay, docPath);
        archetypes.add(compiled.archetype);
        expect(compiled.assets).toEqual([]);

        if (overlay?.steps) {
          const anchors = new Set(compiled.sections.map((s) => s.anchor));
          for (const step of overlay.steps) {
            expect(anchors.has(step.stepAnchor)).toBe(true);
          }
        }
      }
    }

    expect(archetypes).toEqual(new Set(["hub", "step-flow", "table-ref", "topic-cards", "simple-note"]));
  });

  it("resolves all 40 hardware controls in reverse lookup against BUILTIN_GUIDE_CATALOG", () => {
    useLearnStore.getState().resetLearnState();
    const store = useLearnStore.getState();
    store.setAvailableChapterIds(BUILTIN_GUIDE_CATALOG.map((e) => e.id));
    store.setReverseLookup(true);

    const catalogIds = new Set(BUILTIN_GUIDE_CATALOG.map((e) => e.id));
    for (const controlId of ALL_HARDWARE_CONTROL_IDS) {
      useLearnStore.getState().handleHardwareControlClick(controlId);
      const resolved = useLearnStore.getState().selectedId;
      expect(catalogIds.has(resolved)).toBe(true);
    }
  });
});

describe("verify-engine evaluator", () => {
  it("verifies device project, group, pad sound delta, transport, hits with velocity spread, and virtual controls", () => {
    const projectEval = createVerificationEvaluator(
      { kind: "device_project", min: 6, max: 9 },
      BASE_SNAPSHOT,
    );
    expect(projectEval.getState().passed).toBe(false);
    expect(projectEval.onSnapshot({ ...BASE_SNAPSHOT, project: 6 }).passed).toBe(true);

    const soundEval = createVerificationEvaluator(
      { kind: "device_pad_sound_changed", pad: "A." },
      BASE_SNAPSHOT,
    );
    expect(soundEval.getState().passed).toBe(false);
    expect(soundEval.onSnapshot({ ...BASE_SNAPSHOT, padSounds: { "A.": 101 } }).passed).toBe(false);
    expect(soundEval.onSnapshot({ ...BASE_SNAPSHOT, padSounds: { "A.": 205 } }).passed).toBe(true);

    const hitEval = createVerificationEvaluator(
      { kind: "device_pad_hit", pad: "A.", count: 2, minVelocitySpread: 30 },
      BASE_SNAPSHOT,
    );
    // Note 36 is A. ; note 39 is A1 (should be ignored)
    hitEval.onDeviceNote({ type: "device_note", time: 100, note: 39, channel: 1, velocity: 120, on: true });
    expect(hitEval.getState().hitCount).toBe(0);
    hitEval.onDeviceNote({ type: "device_note", time: 200, note: 36, channel: 1, velocity: 45, on: true });
    expect(hitEval.getState().passed).toBe(false);
    hitEval.onDeviceNote({ type: "device_note", time: 300, note: 36, channel: 1, velocity: 110, on: true });
    expect(hitEval.getState().passed).toBe(true);
    expect(hitEval.getState().velocitySpread).toBe(65);

    const virtualEval = createVerificationEvaluator(
      { kind: "virtual_control_action", controls: ["SHIFT", "MAIN"] },
      BASE_SNAPSHOT,
    );
    expect(virtualEval.onVirtualControl("SHIFT").passed).toBe(false);
    expect(virtualEval.onVirtualControl("MAIN").passed).toBe(true);

    const manualEval = createVerificationEvaluator({ kind: "manual" }, BASE_SNAPSHOT);
    expect(manualEval.getState().passed).toBe(false);
    expect(manualEval.markManualComplete().passed).toBe(true);
  });
});

describe("useLearnStore", () => {
  beforeEach(() => {
    window.localStorage.clear();
    useLearnStore.getState().resetLearnState();
  });

  it("persists chapter selection, step completion, and resolves reverse lookup with fallback", () => {
    const store = useLearnStore.getState();
    store.setAvailableChapterIds(["4", "7", "7.1", "8.3"]);
    store.setReverseLookup(true);

    // Direct match ("8.3" is available)
    store.handleHardwareControlClick("MAIN");
    expect(useLearnStore.getState().selectedId).toBe("8.3");
    expect(useLearnStore.getState().reverseLookupNotice).toEqual({
      controlId: "MAIN",
      chapterId: "8.3",
    });

    // Parent fallback ("SHIFT" maps to "4.4", falls back to "4")
    useLearnStore.getState().handleHardwareControlClick("SHIFT");
    expect(useLearnStore.getState().selectedId).toBe("4");

    // Step completion toggles & persists to localStorage
    useLearnStore.getState().toggleStepCompleted("7.1", "7.1#step-1");
    expect(useLearnStore.getState().completedSteps["7.1"]).toEqual(["7.1#step-1"]);
    const savedCompleted = JSON.parse(
      window.localStorage.getItem("koii-studio.learn.completedSteps") ?? "{}",
    ) as Record<string, string[]>;
    expect(savedCompleted["7.1"]).toEqual(["7.1#step-1"]);
  });
});
