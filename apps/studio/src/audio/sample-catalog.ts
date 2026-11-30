export type SampleCategory =
  | "kicks"
  | "snares"
  | "hats"
  | "toms"
  | "percussion"
  | "bass"
  | "keys"
  | "winds_strings"
  | "fx";

export const SAMPLE_CATEGORIES: readonly SampleCategory[] = [
  "kicks",
  "snares",
  "hats",
  "toms",
  "percussion",
  "bass",
  "keys",
  "winds_strings",
  "fx",
] as const;

export const ALL_PAD_LABELS: readonly string[] = (["A", "B", "C", "D"] as const).flatMap((group) =>
  [".", "0", "Enter", "1", "2", "3", "4", "5", "6", "7", "8", "9"].map((key) => `${group}${key}`),
);

export interface CatalogSample {
  id: string;
  name: string;
  category: SampleCategory;
  file: string;
  source: string;
  license: string;
  gain: number;
  duration: number;
  tags: string[];
  rootNote?: number;
  decay?: number;
  chokeGroup?: "hat" | "openhat";
}

export interface SampleKitPreset {
  id: string;
  name: string;
  nameZh: string;
  description: string;
  descriptionZh: string;
  roles: Record<string, string>;
  pads: Record<string, string>;
}

export interface SampleCatalog {
  version: number;
  samples: CatalogSample[];
  kits: SampleKitPreset[];
}
