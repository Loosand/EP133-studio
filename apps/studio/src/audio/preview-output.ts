import { STORAGE_PREFIX } from "@/domain/storage";

const DEVICE_LABEL = /ep-?133|k\.?o\.? ?ii|teenage/i;
const STORAGE_KEY = `${STORAGE_PREFIX}designer.output`;

export interface AudioOutputDevice {
  id: string;
  label: string;
  isDevice: boolean;
}

export interface LoopRange {
  start: number;
  end: number;
}

export interface ActivePlayback {
  source: AudioBufferSourceNode;
  buffer: AudioBuffer;
  startedAt: number;
  looping: boolean;
}

type SinkCapableAudioContext = AudioContext & {
  setSinkId?: (sinkId: string) => Promise<void>;
};

export function base64ToBytes(encoded: string): Uint8Array<ArrayBuffer> {
  const binary = atob(encoded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

/** Encode an AudioBuffer as a 16-bit PCM WAV file for upload/analysis on the server. */
export function bufferToWav(buffer: AudioBuffer): Uint8Array<ArrayBuffer> {
  const channels = buffer.numberOfChannels;
  const frames = buffer.length;
  const view = new DataView(new ArrayBuffer(44 + frames * channels * 2));
  const writeAscii = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };
  writeAscii(0, "RIFF");
  view.setUint32(4, 36 + frames * channels * 2, true);
  writeAscii(8, "WAVE");
  writeAscii(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeAscii(36, "data");
  view.setUint32(40, frames * channels * 2, true);
  const data = Array.from({ length: channels }, (_, c) => buffer.getChannelData(c));
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const sample = data[c]?.[i] ?? 0;
      view.setInt16(offset, Math.round(Math.max(-1, Math.min(1, sample)) * 32767), true);
      offset += 2;
    }
  }
  return new Uint8Array(view.buffer);
}

export class PreviewOutput {
  private context: SinkCapableAudioContext | null = null;
  private current: ActivePlayback | null = null;
  private sinkId: string;

  constructor() {
    this.sinkId = this.readRememberedSink();
  }

  get canChooseOutput(): boolean {
    return typeof AudioContext !== "undefined" && "setSinkId" in AudioContext.prototype;
  }

  getSinkId(): string {
    return this.sinkId;
  }

  isPlaying(): boolean {
    return this.current !== null;
  }

  private ensureContext(): SinkCapableAudioContext {
    if (!this.context) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx({ latencyHint: "interactive" }) as SinkCapableAudioContext;
      this.context = ctx;
      if (this.sinkId && ctx.setSinkId) {
        ctx.setSinkId(this.sinkId).catch(() => {});
      }
    }
    return this.context;
  }

  async decode(encodedWav: string): Promise<AudioBuffer> {
    const ctx = this.ensureContext();
    const bytes = base64ToBytes(encodedWav);
    return ctx.decodeAudioData(bytes.buffer.slice(0));
  }

  async outputs(): Promise<AudioOutputDevice[]> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === "audiooutput")
      .map((d) => ({
        id: d.deviceId === "default" ? "" : d.deviceId,
        label: d.label || "output",
        isDevice: DEVICE_LABEL.test(d.label),
      }));
  }

  async useOutput(sinkId: string): Promise<void> {
    this.sinkId = sinkId || "";
    try {
      window.localStorage.setItem(STORAGE_KEY, this.sinkId);
    } catch {
      // Convenience only.
    }
    if (this.context?.setSinkId) {
      await this.context.setSinkId(this.sinkId);
    }
  }

  private readRememberedSink(): string {
    if (typeof window === "undefined") return "";
    try {
      return window.localStorage.getItem(STORAGE_KEY) || "";
    } catch {
      return "";
    }
  }

  play(
    buffer: AudioBuffer,
    options: { loop?: LoopRange | null; onEnd?: () => void; from?: number; to?: number } = {},
  ): ActivePlayback {
    this.stop();
    const context = this.ensureContext();
    void context.resume();
    const source = context.createBufferSource();
    source.buffer = buffer;
    const { loop, onEnd, from = 0, to } = options;
    if (loop && loop.start >= 0 && loop.end > loop.start) {
      source.loop = true;
      source.loopStart = loop.start / buffer.sampleRate;
      source.loopEnd = loop.end / buffer.sampleRate;
    }
    source.connect(context.destination);
    const offset = from / buffer.sampleRate;
    if (to !== undefined && !source.loop) {
      source.start(0, offset, Math.max(0.001, (to - from) / buffer.sampleRate));
    } else {
      source.start(0, offset);
    }
    const startedAt = context.currentTime - offset;
    const active: ActivePlayback = { source, buffer, startedAt, looping: source.loop };
    this.current = active;
    source.onended = () => {
      if (this.current?.source === source) this.current = null;
      onEnd?.();
    };
    return active;
  }

  position(): number | null {
    if (!this.current || !this.context) return null;
    const { source, buffer, startedAt } = this.current;
    let seconds = this.context.currentTime - startedAt;
    if (source.loop && seconds > source.loopEnd) {
      const span = Math.max(0.0001, source.loopEnd - source.loopStart);
      seconds = source.loopStart + ((seconds - source.loopStart) % span);
    }
    return Math.min(buffer.length, Math.max(0, Math.round(seconds * buffer.sampleRate)));
  }

  stop(): void {
    if (!this.current) return;
    const { source } = this.current;
    this.current = null;
    try {
      source.stop();
    } catch {
      // Already stopped.
    }
  }
}

let previewOutputInstance: PreviewOutput | null = null;

export function getPreviewOutput(): PreviewOutput {
  if (!previewOutputInstance) {
    previewOutputInstance = new PreviewOutput();
  }
  return previewOutputInstance;
}
