/// <reference lib="webworker" />

import init, { wav_for_ep133 } from "@/api/ep133/generated/koii_wasm.js";

const worker = globalThis as unknown as DedicatedWorkerGlobalScope;

worker.onmessage = async ({ data }: MessageEvent<Uint8Array<ArrayBuffer>>) => {
  try {
    await init();
    const bytes = new Uint8Array(wav_for_ep133(data, true));
    worker.postMessage({ bytes }, [bytes.buffer]);
  } catch {
    worker.postMessage({ bytes: null });
  }
};
