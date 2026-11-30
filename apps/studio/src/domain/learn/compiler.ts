import { extractControlsFromMarkdown } from "@/domain/learn/control-registry";
import { extractGuideAssets } from "@/domain/learn/guide-client";
import type {
  ChapterOverlay,
  GuideCatalogEntry,
  PageArchetype,
  StepOverlay,
  TutorialDocument,
  TutorialSection,
} from "@/domain/learn/types";

const BOILERPLATE_LINE_RE =
  /^\s*(?:\[(?:English|中文|简体中文)\]\([^)]+\)|\[(?:教程目录|Guide index|官方页面|Official page)\]\([^)]+\)(?:\s*\/\s*\[[^\]]+\]\([^)]+\))?)\s*$/i;

const PIPE_TABLE_SEP_RE = /^\s*\|?\s*:?-{2,}:?\s*(?:\|\s*:?-{2,}:?\s*)+\|?\s*$/m;
const H2_RE = /^##\s+(.+)$/;
const STEP_NUM_RE = /^(\d+)\.\s*(.+)$/;

export function stripGuideBoilerplate(rawMarkdown: string): string {
  const normalized = rawMarkdown.replace(/\r\n?/g, "\n");
  return normalized
    .split("\n")
    .filter((line) => !BOILERPLATE_LINE_RE.test(line))
    .join("\n");
}

function slugifyHeading(heading: string, fallbackIndex: number): string {
  const ascii = heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return ascii || `sec-${fallbackIndex + 1}`;
}

interface RawSplitResult {
  title: string | null;
  introMarkdown: string;
  sections: Array<{
    heading: string;
    stepNumber: number | null;
    anchor: string;
    rawMarkdown: string;
  }>;
}

function splitMarkdownSections(cleanedMarkdown: string): RawSplitResult {
  const lines = cleanedMarkdown.split("\n");
  let title: string | null = null;
  const introLines: string[] = [];
  const rawSections: Array<{ heading: string; lines: string[] }> = [];
  let inFence = false;
  let current: { heading: string; lines: string[] } | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("```")) {
      inFence = !inFence;
      if (current) current.lines.push(line);
      else introLines.push(line);
      continue;
    }

    if (!inFence) {
      if (title === null && rawSections.length === 0 && /^#\s+(.+)$/.test(trimmed)) {
        const h1Match = /^#\s+(.+)$/.exec(trimmed);
        if (h1Match) {
          title = h1Match[1]?.trim() ?? null;
          continue;
        }
      }

      const h2Match = H2_RE.exec(trimmed);
      if (h2Match) {
        if (current) rawSections.push(current);
        current = { heading: h2Match[1]?.trim() ?? "", lines: [] };
        continue;
      }
    }

    if (current) current.lines.push(line);
    else introLines.push(line);
  }

  if (current) rawSections.push(current);

  const usedAnchors = new Set<string>();
  const sections = rawSections.map((sec, idx) => {
    const stepMatch = STEP_NUM_RE.exec(sec.heading);
    const stepNumber = stepMatch ? Number.parseInt(stepMatch[1] ?? "", 10) : null;
    let baseAnchor = stepNumber !== null ? `step-${stepNumber}` : slugifyHeading(sec.heading, idx);
    if (usedAnchors.has(baseAnchor)) {
      baseAnchor = `${baseAnchor}-${idx + 1}`;
    }
    usedAnchors.add(baseAnchor);

    return {
      heading: sec.heading,
      stepNumber: Number.isFinite(stepNumber) ? stepNumber : null,
      anchor: baseAnchor,
      rawMarkdown: sec.lines.join("\n").trim(),
    };
  });

  return {
    title,
    introMarkdown: introLines.join("\n").trim(),
    sections,
  };
}

function classifyArchetype(
  children: readonly GuideCatalogEntry[],
  introMarkdown: string,
  sections: ReadonlyArray<{ stepNumber: number | null; rawMarkdown: string }>,
): PageArchetype {
  // R1: Chapter hub page (has children and <= 2 H2 sections)
  if (children.length > 0 && sections.length <= 2) {
    return "hub";
  }

  // R2: Numbered step-flow tutorial (>= 2 numbered ## <n>. sections)
  const numberedCount = sections.filter((s) => s.stepNumber !== null).length;
  if (numberedCount >= 2) {
    return "step-flow";
  }

  // R3: Pipe table reference page
  const hasTable =
    PIPE_TABLE_SEP_RE.test(introMarkdown) || sections.some((sec) => PIPE_TABLE_SEP_RE.test(sec.rawMarkdown));
  if (hasTable) {
    return "table-ref";
  }

  // R4: Multi-topic section cards (>= 2 H2 sections)
  if (sections.length >= 2) {
    return "topic-cards";
  }

  // R5: Single focused note
  return "simple-note";
}

function findMatchingOverlay(
  overlay: ChapterOverlay | undefined,
  sectionId: string,
  anchor: string,
  stepNumber: number | null,
): StepOverlay | undefined {
  if (!overlay?.steps?.length) return undefined;
  return overlay.steps.find(
    (s) =>
      s.stepAnchor === anchor ||
      s.stepAnchor === sectionId ||
      (stepNumber !== null && s.stepAnchor === String(stepNumber)),
  );
}

export function compileTutorialDocument(
  rawMarkdown: string,
  entry: GuideCatalogEntry,
  children: GuideCatalogEntry[],
  overlay?: ChapterOverlay,
  docPath?: string,
): TutorialDocument {
  const effectiveDocPath = docPath ?? entry.zhPath ?? entry.path;
  const cleaned = stripGuideBoilerplate(rawMarkdown);
  const split = splitMarkdownSections(cleaned);

  const archetype = classifyArchetype(children, split.introMarkdown, split.sections);
  const introControls = extractControlsFromMarkdown(split.introMarkdown);
  const allAssets = extractGuideAssets(cleaned, effectiveDocPath);

  const sections: TutorialSection[] = split.sections.map((sec) => {
    const id = `${entry.id}#${sec.anchor}`;
    const matchedOverlay = findMatchingOverlay(overlay, id, sec.anchor, sec.stepNumber);
    const extractedControls = extractControlsFromMarkdown(`${sec.heading}\n${sec.rawMarkdown}`);
    const sectionAssets = extractGuideAssets(sec.rawMarkdown, effectiveDocPath);

    return {
      id,
      anchor: sec.anchor,
      stepNumber: sec.stepNumber,
      heading: sec.heading,
      rawMarkdown: sec.rawMarkdown,
      controls: matchedOverlay?.controlsOverride ?? extractedControls,
      assets: sectionAssets,
      screenPreview: matchedOverlay?.screenPreview,
      theoryNote: matchedOverlay?.theoryNote,
      demos: matchedOverlay?.demos,
      verify: matchedOverlay?.verify,
    };
  });

  return {
    id: entry.id,
    archetype,
    title: split.title ?? entry.zhTitle ?? entry.title,
    docPath: effectiveDocPath,
    sourceUrl: entry.source,
    introMarkdown: split.introMarkdown,
    introControls,
    assets: allAssets,
    sections,
    children,
  };
}
