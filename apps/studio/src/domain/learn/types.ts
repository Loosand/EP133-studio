import type {
  ControlActionIntent,
  ControlHighlight,
  HardwareControlId,
  ScreenPreviewOverlay,
} from "@ep133/hardware/tutorial-types";

export type { ControlActionIntent, ControlHighlight, HardwareControlId, ScreenPreviewOverlay };

export type PageArchetype = "hub" | "step-flow" | "table-ref" | "topic-cards" | "simple-note";

export interface GuideCatalogEntry {
  id: string;
  title: string;
  source: string;
  parent: string;
  kind: string;
  path: string;
  zhPath: string;
  zhTitle?: string;
}

export interface GuideAssetRef {
  rawSrc: string;
  resolvedPath: string;
  url: string;
  alt: string;
}

export interface AudioDemoSpec {
  id: string;
  label: string;
  bpm: number;
  swing?: number;
  notationText: string;
}

export type VerificationRule =
  | { kind: "manual" }
  | { kind: "device_project"; min: number; max: number }
  | { kind: "device_group"; group: "A" | "B" | "C" | "D" }
  | { kind: "device_pad_selection"; pad: string }
  | { kind: "device_pad_sound_changed"; pad: string }
  | { kind: "device_pad_hit"; pad?: string; count: number; minVelocitySpread?: number }
  | { kind: "device_transport_bpm"; min: number; max: number; requirePlaying?: boolean }
  | { kind: "virtual_control_action"; controls: HardwareControlId[] };

export interface StepOverlay {
  /** Matches `## <stepNumber>.` anchor (`step-<n>`), numeric string (`"1"`), or full `section.id`. */
  stepAnchor: string;
  controlsOverride?: ControlHighlight[];
  screenPreview?: ScreenPreviewOverlay;
  theoryNote?: { title: string; body: string };
  demos?: AudioDemoSpec[];
  verify?: VerificationRule;
}

export interface ChapterOverlay {
  chapterId: string;
  steps?: StepOverlay[];
}

export interface TutorialSection {
  id: string;
  anchor: string;
  stepNumber: number | null;
  heading: string;
  rawMarkdown: string;
  controls: ControlHighlight[];
  assets: GuideAssetRef[];
  screenPreview?: ScreenPreviewOverlay;
  theoryNote?: { title: string; body: string };
  demos?: AudioDemoSpec[];
  verify?: VerificationRule;
}

export interface TutorialDocument {
  id: string;
  archetype: PageArchetype;
  title: string;
  docPath: string;
  sourceUrl: string;
  introMarkdown: string;
  introControls: ControlHighlight[];
  assets: GuideAssetRef[];
  sections: TutorialSection[];
  children: GuideCatalogEntry[];
}
