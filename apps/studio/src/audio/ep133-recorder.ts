import { openDeviceInput } from "@/audio/live-strip";

const TAP_PROCESSOR = `
class StudioTap extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.remaining = processorOptions.maxFrames;
  }

  process(inputs) {
    if (this.remaining === 0) return false;
    const input = inputs[0];
    if (!input?.length) return true;
    const frames = Math.min(input[0].length, this.remaining);
    const channels = input.map((channel) => channel.slice(0, frames));
    this.remaining -= frames;
    this.port.postMessage({ channels, done: this.remaining === 0 }, channels.map((channel) => channel.buffer));
    return this.remaining > 0;
  }
}
registerProcessor("koii-studio-tap", StudioTap);
`;

export class Ep133Recorder {
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;
  private chunks: Float32Array[][] = [];
  private recordedFrames = 0;
  private channelCount = 1;
  private closed = false;
  private startedAt = 0;
  private inputLabel = "EP-133 Audio";

  constructor(
    private readonly openInput = openDeviceInput,
    private readonly options: { maxSeconds?: number; onEnd?: () => void } = {},
  ) {}

  private readonly onEnd = () => this.options.onEnd?.();

  async start(): Promise<void> {
    const { stream, label } = await this.openInput();
    if (this.closed) {
      for (const track of stream.getTracks()) track.stop();
      return;
    }
    this.stream = stream;
    this.inputLabel = label;
    try {
      const context = new AudioContext();
      this.context = context;
      const url = URL.createObjectURL(new Blob([TAP_PROCESSOR], { type: "text/javascript" }));
      try {
        await context.audioWorklet.addModule(url);
      } finally {
        URL.revokeObjectURL(url);
      }
      if (this.closed) return;
      const { maxSeconds } = this.options;
      const node = new AudioWorkletNode(context, "koii-studio-tap", {
        channelCount: 2,
        channelCountMode: "clamped-max",
        processorOptions: { maxFrames: maxSeconds ? Math.floor(maxSeconds * context.sampleRate) : Infinity },
      });
      node.port.onmessage = ({ data }: MessageEvent<{ channels: Float32Array[]; done: boolean }>) => {
        const { channels, done } = data;
        this.chunks.push(channels);
        this.recordedFrames += channels[0]?.length ?? 0;
        this.channelCount = Math.max(this.channelCount, channels.length);
        if (done) this.onEnd();
      };
      this.node = node;
      // The processor leaves its output silent.
      context.createMediaStreamSource(stream).connect(node).connect(context.destination);
      for (const track of stream.getTracks()) track.addEventListener("ended", this.onEnd);
      if (stream.getTracks().some((track) => track.readyState === "ended")) {
        throw new Error("The audio source ended before recording started.");
      }
      await context.resume();
      this.startedAt = performance.now();
    } catch (error) {
      this.cancel();
      throw error;
    }
  }

  get label(): string {
    return this.inputLabel;
  }

  get seconds(): number {
    return this.startedAt > 0 ? (performance.now() - this.startedAt) / 1000 : 0;
  }

  get frames(): number {
    return this.recordedFrames;
  }

  get sampleRate(): number {
    return this.context?.sampleRate ?? 44100;
  }

  private async close(): Promise<void> {
    this.closed = true;
    this.startedAt = 0;
    if (this.stream) {
      for (const track of this.stream.getTracks()) {
        track.removeEventListener("ended", this.onEnd);
        track.stop();
      }
      this.stream = null;
    }
    this.node?.port.close();
    this.node?.disconnect();
    this.node = null;
    const context = this.context;
    this.context = null;
    if (context && context.state !== "closed") await context.close();
  }

  cancel(): void {
    this.chunks = [];
    void this.close().catch(() => {});
  }

  async stop(): Promise<AudioBuffer> {
    const sampleRate = this.sampleRate;
    await this.close();
    const chunks = this.chunks;
    this.chunks = [];
    const channels = this.channelCount;
    const buffer = new AudioBuffer({
      length: Math.max(1, this.frames),
      numberOfChannels: channels,
      sampleRate,
    });
    let offset = 0;
    for (const chunk of chunks) {
      const len = chunk[0]?.length ?? 0;
      if (len === 0) continue;
      for (let c = 0; c < channels; c++) {
        const channelData = chunk[Math.min(c, chunk.length - 1)];
        if (channelData) buffer.getChannelData(c).set(channelData, offset);
      }
      offset += len;
    }
    return buffer;
  }
}
