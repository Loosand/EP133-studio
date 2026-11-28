const midiToHz = (note: number): number => 440 * 2 ** ((note - 69) / 12);

export type CustomSynthEngine = "Analog" | "FM" | "Noise" | "Pluck";

export interface CustomSynthParams {
  engine: CustomSynthEngine;
  pitchHz: number;
  decay: number;
  cutoff: number;
  drive: number;
  velocity?: number;
}

export class BrowserSynth {
  context: AudioContext | null = null;
  enabled = true;
  private master: DynamicsCompressorNode | null = null;
  private output: GainNode | null = null;
  private lpf: BiquadFilterNode | null = null;
  private delay: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private delayWet: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  private volumePct = 82;
  private cutoffHz = 16000;
  private fxOn = false;

  enable(): void {
    if (typeof window === "undefined") return;
    if (!this.context) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.context = new Ctor();
      this.master = this.context.createDynamicsCompressor();
      this.output = this.context.createGain();
      this.lpf = this.context.createBiquadFilter();
      this.lpf.type = "lowpass";
      this.lpf.frequency.value = this.cutoffHz;
      this.lpf.Q.value = 0.7;

      this.delay = this.context.createDelay(1.0);
      this.delay.delayTime.value = 0.185;
      this.delayFeedback = this.context.createGain();
      this.delayFeedback.gain.value = 0.28;
      this.delayWet = this.context.createGain();
      this.delayWet.gain.value = this.fxOn ? 0.22 : 0;

      this.output.gain.value = (this.volumePct / 100) * 0.78;
      this.output.connect(this.lpf);
      this.lpf.connect(this.master);
      this.lpf.connect(this.delay);
      this.delay.connect(this.delayFeedback).connect(this.delay);
      this.delay.connect(this.delayWet).connect(this.master);
      this.master.connect(this.context.destination);

      this.noise = this.createNoiseBuffer(this.context);
    }
    if (this.context.state === "suspended") {
      void this.context.resume();
    }
    this.enabled = true;
  }

  disable(): void {
    this.enabled = false;
  }

  setMasterVolume(pct: number): void {
    this.volumePct = Math.max(0, Math.min(100, pct));
    if (this.context && this.output) {
      this.output.gain.setTargetAtTime((this.volumePct / 100) * 0.78, this.context.currentTime, 0.015);
    }
  }

  setFilterCutoff(hz: number): void {
    this.cutoffHz = Math.max(200, Math.min(18000, hz));
    if (this.context && this.lpf) {
      this.lpf.frequency.setTargetAtTime(this.cutoffHz, this.context.currentTime, 0.02);
    }
  }

  setFxSend(enabled: boolean): void {
    this.fxOn = enabled;
    if (this.context && this.delayWet) {
      this.delayWet.gain.setTargetAtTime(enabled ? 0.22 : 0, this.context.currentTime, 0.02);
    }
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
    gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(0.02, decay));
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
    oscillator.frequency.setValueAtTime(Math.max(20, from), start);
    if (to !== from) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + glide);
    }
    oscillator.connect(this.envelope(level, decay, start));
    oscillator.start(start);
    oscillator.stop(start + decay + 0.05);
  }

  trigger(role: string, velocity: number, note?: number): void {
    this.enable();
    if (!this.enabled || !this.context) return;
    const now = this.context.currentTime + 0.005;
    const level = Math.max(0.05, (Math.max(1, Math.min(127, velocity)) / 127) ** 1.3);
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
        this.triggerTone("triangle", hz * 1.498, hz * 1.498, level * 0.18, 0.6, now);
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

  triggerCustomSynth({ engine, pitchHz, decay, cutoff, drive, velocity = 112 }: CustomSynthParams): void {
    this.enable();
    if (!this.context || !this.output) return;
    const now = this.context.currentTime + 0.005;
    const level = Math.max(0.08, (velocity / 127) ** 1.1) * (0.65 + drive * 0.4);
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.max(180, cutoff), now);
    filter.Q.value = 1 + drive * 4.5;
    const env = this.envelope(Math.min(0.95, level), Math.max(0.04, decay), now);
    filter.connect(env);

    if (engine === "Noise") {
      if (!this.noise) return;
      const src = this.context.createBufferSource();
      src.buffer = this.noise;
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(Math.max(250, cutoff * 0.7), now);
      src.connect(filter);
      src.start(now);
      src.stop(now + decay + 0.05);
      return;
    }

    if (engine === "FM") {
      const mod = this.context.createOscillator();
      const modGain = this.context.createGain();
      const carrier = this.context.createOscillator();
      mod.frequency.setValueAtTime(pitchHz * 1.5, now);
      modGain.gain.setValueAtTime(pitchHz * (0.8 + drive * 2.5), now);
      modGain.gain.exponentialRampToValueAtTime(10, now + Math.max(0.03, decay * 0.6));
      carrier.type = "sine";
      carrier.frequency.setValueAtTime(pitchHz, now);
      mod.connect(modGain).connect(carrier.frequency);
      carrier.connect(filter);
      mod.start(now);
      carrier.start(now);
      mod.stop(now + decay + 0.05);
      carrier.stop(now + decay + 0.05);
      return;
    }

    const osc = this.context.createOscillator();
    osc.type = engine === "Pluck" ? "triangle" : "sawtooth";
    osc.frequency.setValueAtTime(pitchHz * (engine === "Analog" ? 1.45 : 1.0), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(32, pitchHz * (engine === "Analog" ? 0.55 : 0.99)), now + Math.min(decay, 0.14));
    osc.connect(filter);
    osc.start(now);
    osc.stop(now + decay + 0.05);
  }
}

let sharedSynth: BrowserSynth | null = null;

export function getDemoSynth(): BrowserSynth {
  if (!sharedSynth) {
    sharedSynth = new BrowserSynth();
  }
  return sharedSynth;
}
