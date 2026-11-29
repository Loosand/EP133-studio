import { CommandError, type SampleReadOptions, type StudioTransport } from "./transport";
import type { ApiFailure, ApiResponse, CommandMap, CommandName, FullState, StudioEvent } from "./types";

async function readAsset(url: string, fallback: { filename: string; mime: string }, signal?: AbortSignal) {
  const response = await (signal ? fetch(url, { signal }) : fetch(url));
  if (!response.ok) {
    const failure = (await response.json().catch(() => null)) as ApiFailure | null;
    throw new CommandError(failure?.error ?? `HTTP ${response.status}`, failure?.issues);
  }
  const disposition = response.headers?.get("Content-Disposition");
  return {
    bytes: await response.arrayBuffer(),
    filename: disposition?.match(/\bfilename="([^"]+)"/i)?.[1] ?? fallback.filename,
    mime: response.headers?.get("Content-Type") ?? fallback.mime,
  };
}

export const httpTransport: StudioTransport = {
  mode: "http",

  async command<K extends CommandName>(
    name: K,
    body: CommandMap[K]["req"] = {} as CommandMap[K]["req"],
  ): Promise<CommandMap[K]["res"]> {
    const response = await fetch(`/api/${name}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Koii-Studio": "1" },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as ApiResponse<CommandMap[K]["res"]>;
    if (!data.ok) throw new CommandError(data.error, data.issues);
    return data.result;
  },

  async getState(): Promise<FullState> {
    const response = await fetch("/api/state", { cache: "no-store" });
    const data = (await response.json()) as ApiResponse<FullState>;
    if (!data.ok) throw new CommandError(data.error, data.issues);
    return data.result;
  },

  listenEvents(onEvent, onStatus) {
    const source = new EventSource("/api/events");
    source.onopen = () => onStatus(true);
    source.onerror = () => onStatus(false);
    source.onmessage = (message) => {
      try {
        onEvent(JSON.parse(message.data) as StudioEvent);
      } catch (error) {
        console.error("bad event", error, message.data);
      }
    };
    return () => source.close();
  },

  exportScore(format, what) {
    const fallback =
      format === "midi"
        ? { filename: "pattern.mid", mime: "audio/midi" }
        : { filename: "pattern.musicxml", mime: "application/vnd.recordare.musicxml+xml" };
    return readAsset(`/api/${format}?what=${encodeURIComponent(what)}`, fallback);
  },

  fetchSampleWav(slot: number, { preview, signal }: SampleReadOptions = {}) {
    const suffix = preview ? "&preview=1" : "";
    return readAsset(
      `/api/sample.wav?slot=${encodeURIComponent(String(slot))}${suffix}`,
      {
        filename: `${String(slot).padStart(3, "0")}.wav`,
        mime: "audio/wav",
      },
      signal,
    );
  },
};
