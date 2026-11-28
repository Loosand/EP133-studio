import { openDeviceInput } from "@/audio/live-strip";

const TAP_PROCESSOR = `
class StudioTap extends AudioWorkletProcessor {
  process(inputs) {
    const input = inputs[0];
    if (input && input.length) this.port.postMessage(input.map((channel) => channel.slice(0)));
    return true;
  }
}
registerProcessor("koii-studio-tap", StudioTap);
`;

export class Ep133Recorder {
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private node: AudioWorkletNode | null = null;
  private chunks: Float32Array[][] = [];
  private startedAt = 0;
  private inputLabel = "EP-133 Audio";

  async start(): Promise<void> {
    const { stream, label } = await openDeviceInput();
    this.stream = stream;
    this.inputLabel = label;
    const context = new AudioContext();
    this.context = context;
    const url = URL.createObjectURL(new Blob([TAP_PROCESSOR], { type: "text/javascript" }));
    try {
      await context.audioWorklet.addModule(url);
    } finally {
      URL.revokeObjectURL(url);
    }
    this.chunks = [];
    const node = new AudioWorkletNode(context, "koii-studio-tap");
    node.port.onmessage = (message: MessageEvent<Float32Array[]>) => {
      if (Array.isArray(message.data)) {
        this.chunks.push(message.data);
      }
    };
    this.node = node;
    context.createMediaStreamSource(stream).connect(node);
    this.startedAt = performance.now();
  }

  get label(): string {
    return this.inputLabel;
  }

  get seconds(): number {
    return this.startedAt > 0 ? (performance.now() - this.startedAt) / 1000 : 0;
  }

  get frames(): number {
    return this.chunks.reduce((total, chunk) => total + (chunk[0]?.length ?? 0), 0);
  }

  get sampleRate(): number {
    return this.context?.sampleRate ?? 44100;
  }

  async stop(): Promise<AudioBuffer> {
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    this.node?.disconnect();
    this.node = null;
    const rate = this.context?.sampleRate ?? 44100;
    if (this.context) {
      await this.context.close();
      this.context = null;
    }
    const chunks = this.chunks;
    const channels = Math.max(1, ...chunks.map((c) => c.length));
    const totalFrames = Math.max(
      1,
      chunks.reduce((total, chunk) => total + (chunk[0]?.length ?? 0), 0),
    );
    const buffer = new AudioBuffer({
      length: totalFrames,
      numberOfChannels: channels,
      sampleRate: rate,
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
    this.startedAt = 0;
    return buffer;
  }
}
