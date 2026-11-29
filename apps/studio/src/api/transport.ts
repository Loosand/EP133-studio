import type { CommandMap, CommandName, FullState, NotationIssue, StudioEvent } from "./types";

export class CommandError extends Error {
  readonly issues: NotationIssue[];

  constructor(message: string, issues?: NotationIssue[]) {
    super(message);
    this.name = "CommandError";
    this.issues = issues ?? [];
  }
}

export type ScoreFormat = "midi" | "musicxml";

export interface BinaryAsset {
  bytes: ArrayBuffer;
  filename: string;
  mime: string;
}

export interface SampleReadOptions {
  preview?: boolean;
  signal?: AbortSignal;
}

export interface StudioTransport {
  readonly mode: "http" | "browser";
  command<K extends CommandName>(name: K, body?: CommandMap[K]["req"]): Promise<CommandMap[K]["res"]>;
  getState(): Promise<FullState>;
  // Status describes the runtime event stream. Device status comes from state and events.
  listenEvents(onEvent: (event: StudioEvent) => void, onStatus: (online: boolean) => void): () => void;
  exportScore(format: ScoreFormat, what: string): Promise<BinaryAsset>;
  fetchSampleWav(slot: number, options?: SampleReadOptions): Promise<BinaryAsset>;
}
