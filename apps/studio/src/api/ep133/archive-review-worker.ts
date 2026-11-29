/// <reference lib="webworker" />

import type { ArchiveReview, ArchiveSummary } from "./archive-review";
import init, { inspect_ep_archive } from "./generated/koii_wasm.js";

const scope = globalThis as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = async ({ data }: MessageEvent<File>) => {
  try {
    await init();
    const archive = new Uint8Array(await data.arrayBuffer());
    const summary = JSON.parse(inspect_ep_archive(archive)) as ArchiveSummary;
    scope.postMessage({ summary } satisfies ArchiveReview);
  } catch (error) {
    scope.postMessage({
      error: error instanceof Error ? error.message : String(error),
    } satisfies ArchiveReview);
  }
};
