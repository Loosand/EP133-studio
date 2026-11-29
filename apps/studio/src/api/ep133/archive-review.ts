export interface ArchiveSample {
  slot: number;
  name: string;
  pcmBytes: number;
  crc32: number;
  channels: number;
  sampleRate: number;
}

export interface ArchiveSummary {
  kind: "project" | "system";
  device: string;
  firmware: string | null;
  samples: ArchiveSample[];
  projects: { project: number; bytes: number; crc32: number }[];
}

export type ArchiveReview = { summary: ArchiveSummary } | { error: string };
