import type { InstrumentRole } from "@/domain/roles";

const midiToHz = (note: number): number => 440 * 2 ** ((note - 69) / 12);

export class BrowserSynth {
  context: AudioContext | null = null;
  enabled = false;
  private master: DynamicsCompressorNode | null = null;
  private output: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  enable(): void {
    if (!this.context) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.context = new Ctor();
      this.master = this.context.createDynamicsCompressor();
      this.output = this.context.createGain();
      this.output.gain.value = 0.7;
      this.output.connect(this.master).connect(this.context.destination);
      this.noise = this.createNoiseBuffer(this.context);
    }
    void this.context.resume();
    this.enabled = true;
  }

  disable(): void {
    this.enabled = false;
  }

  tap(): { context: AudioContext; node: AudioNode } | null {
    return this.context && this.master ? { context: this.context, node: this.master } : null;
  }

  private createNoiseBuffer(context: AudioContext): AudioBuffer {
    const length = context.sampleRate;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private envelope(level: number, decay: number, start: number): GainNode {
    const context = this.context;
    const output = this.output;
    if (!context || !output) {
      throw new Error("BrowserSynth not initialized");
    }
    const gain = context.createGain();
    gain.gain.setValueAtTime(level, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    gain.connect(output);
    return gain;
  }

  private triggerNoise(
    filterType: BiquadFilterType,
    frequency: number,
    level: number,
    decay: number,
    start: number,
    q = 0.8,
  ): void {
    if (!this.context || !this.noise) return;
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    source.connect(filter).connect(this.envelope(level, decay, start));
    source.start(start);
    source.stop(start + decay + 0.05);
  }

  private triggerTone(
    type: OscillatorType,
    from: number,
    to: number,
    level: number,
    decay: number,
    start: number,
    glide = decay,
  ): void {
    if (!this.context) return;
    const oscillator = this.context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    if (to !== from) {
      oscillator.frequency.exponentialRampToValueAtTime(to, start + glide);
    }
    oscillator.connect(this.envelope(level, decay, start));
    oscillator.start(start);
    oscillator.stop(start + decay + 0.05);
  }

  trigger(role: InstrumentRole | string, velocity: number, note?: number): void {
    if (!this.enabled || !this.context) return;
    const now = this.context.currentTime + 0.005;
    const level = Math.max(0.05, (velocity / 127) ** 1.3);
    switch (role) {
      case "kick":
        this.triggerTone("sine", 155, 46, level, 0.42, now, 0.09);
        break;
      case "snare":
        this.triggerNoise("bandpass", 1900, level * 0.9, 0.2, now, 0.7);
        this.triggerTone("triangle", 200, 170, level * 0.5, 0.11, now);
        break;
      case "clap":
        for (const offset of [0, 0.011, 0.023]) {
          this.triggerNoise("bandpass", 1300, level * 0.7, 0.03, now + offset, 1.2);
        }
        this.triggerNoise("bandpass", 1200, level * 0.6, 0.18, now + 0.03, 1);
        break;
      case "rim":
        this.triggerTone("square", 1750, 1700, level * 0.25, 0.035, now);
        this.triggerNoise("bandpass", 3000, level * 0.4, 0.03, now, 2);
        break;
      case "hat":
        this.triggerNoise("highpass", 8000, level * 0.5, 0.055, now);
        break;
      case "openhat":
        this.triggerNoise("highpass", 7500, level * 0.45, 0.36, now);
        break;
      case "ride":
        this.triggerNoise("highpass", 6200, level * 0.25, 0.9, now);
        this.triggerTone("square", 3150, 3150, level * 0.04, 0.5, now);
        this.triggerTone("square", 4730, 4730, level * 0.03, 0.4, now);
        break;
      case "crash":
        this.triggerNoise("highpass", 4200, level * 0.5, 1.5, now);
        break;
      case "tom":
        this.triggerTone("sine", 190, 105, level, 0.32, now, 0.25);
        break;
      case "perc":
        this.triggerTone("sine", 430, 260, level * 0.8, 0.17, now, 0.08);
        break;
      case "bass":
        this.triggerBass(note ?? 36, level, now);
        break;
      case "keys": {
        const hz = midiToHz(note ?? 60);
        this.triggerTone("triangle", hz, hz, level * 0.35, 0.7, now);
        this.triggerTone("triangle", hz * 1.004, hz * 1.004, level * 0.25, 0.7, now);
        break;
      }
      default: {
        const hz = midiToHz(note ?? 60);
        this.triggerTone("triangle", hz, hz, level * 0.3, 0.2, now);
      }
    }
  }

  private triggerBass(note: number, level: number, start: number): void {
    if (!this.context) return;
    const oscillator = this.context.createOscillator();
    oscillator.type = "sawtooth";
    oscillator.frequency.value = midiToHz(note);
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1100, start);
    filter.frequency.exponentialRampToValueAtTime(220, start + 0.3);
    oscillator.connect(filter).connect(this.envelope(level * 0.6, 0.5, start));
    oscillator.start(start);
    oscillator.stop(start + 0.55);
  }
}
