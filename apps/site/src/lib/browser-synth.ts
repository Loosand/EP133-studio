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

export function createWhiteNoiseBuffer(context: BaseAudioContext): AudioBuffer {
  const length = context.sampleRate;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function makeEnv(context: BaseAudioContext, dest: AudioNode, level: number, decay: number, start: number): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(Math.max(0.001, level), start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + Math.max(0.02, decay));
  gain.connect(dest);
  return gain;
}

function playNoise(
  context: BaseAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  filterType: BiquadFilterType,
  frequency: number,
  level: number,
  decay: number,
  start: number,
  q = 0.8,
): void {
  const source = context.createBufferSource();
  source.buffer = noiseBuf;
  const filter = context.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  source.connect(filter).connect(makeEnv(context, dest, level, decay, start));
  source.start(start);
  source.stop(start + decay + 0.05);
}

function playTone(
  context: BaseAudioContext,
  dest: AudioNode,
  type: OscillatorType,
  from: number,
  to: number,
  level: number,
  decay: number,
  start: number,
  glide = decay,
): void {
  const oscillator = context.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(Math.max(20, from), start);
  if (to !== from) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + Math.max(0.015, glide));
  }
  oscillator.connect(makeEnv(context, dest, level, decay, start));
  oscillator.start(start);
  oscillator.stop(start + decay + 0.05);
}

function playSustainedTone(
  context: BaseAudioContext,
  dest: AudioNode,
  type: OscillatorType,
  hz: number,
  level: number,
  duration: number,
  start: number,
  filterHz?: number,
  detuneCents = 0,
): void {
  const dur = Math.max(0.05, duration);
  const atk = Math.min(0.008, dur * 0.15);
  const rel = Math.min(0.06, Math.max(0.02, dur * 0.25));
  const osc = context.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(20, hz), start);
  if (detuneCents !== 0) osc.detune.setValueAtTime(detuneCents, start);

  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(Math.max(0.002, level), start + atk);
  const sustainEnd = Math.max(start + atk + 0.01, start + dur - rel * 0.35);
  gain.gain.setValueAtTime(Math.max(0.002, level * 0.92), sustainEnd);
  gain.gain.exponentialRampToValueAtTime(0.0001, sustainEnd + rel);

  if (filterHz) {
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(filterHz, start);
    filter.Q.value = 0.7;
    osc.connect(filter).connect(gain).connect(dest);
  } else {
    osc.connect(gain).connect(dest);
  }

  osc.start(start);
  osc.stop(sustainEnd + rel + 0.03);
}

/**
 * Shared deterministic scheduler used by both real-time AudioContext and offline WAV OfflineAudioContext.
 */
export function scheduleVoiceOnContext(
  context: BaseAudioContext,
  dest: AudioNode,
  noiseBuf: AudioBuffer,
  role: string,
  velocity: number,
  note: number | undefined,
  start: number,
  customBuffer?: AudioBuffer,
  durationSec?: number,
  chord?: readonly number[],
): void {
  const level = Math.max(0.05, (Math.max(1, Math.min(127, velocity)) / 127) ** 1.3);

  if (customBuffer) {
    const src = context.createBufferSource();
    src.buffer = customBuffer;
    const gain = context.createGain();
    gain.gain.setValueAtTime(Math.min(1.1, level), start);
    src.connect(gain).connect(dest);
    src.start(start);
    return;
  }

  switch (role) {
    case "kick":
      playTone(context, dest, "sine", 155, 46, level, 0.4, start, 0.085);
      playTone(context, dest, "triangle", 520, 110, level * 0.28, 0.022, start, 0.018);
      break;
    case "snare":
      playNoise(context, dest, noiseBuf, "bandpass", 1900, level * 0.9, 0.2, start, 0.7);
      playTone(context, dest, "triangle", 200, 170, level * 0.5, 0.11, start);
      break;
    case "clap":
      for (const offset of [0, 0.011, 0.023]) {
        playNoise(context, dest, noiseBuf, "bandpass", 1300, level * 0.7, 0.03, start + offset, 1.2);
      }
      playNoise(context, dest, noiseBuf, "bandpass", 1200, level * 0.6, 0.18, start + 0.03, 1);
      break;
    case "rim":
      playTone(context, dest, "square", 1750, 1700, level * 0.25, 0.035, start);
      playNoise(context, dest, noiseBuf, "bandpass", 3000, level * 0.4, 0.03, start, 2);
      break;
    case "hat":
      playNoise(context, dest, noiseBuf, "highpass", 8000, level * 0.5, 0.055, start);
      break;
    case "openhat":
      playNoise(context, dest, noiseBuf, "highpass", 7500, level * 0.45, 0.36, start);
      break;
    case "ride":
      playNoise(context, dest, noiseBuf, "highpass", 6200, level * 0.25, 0.9, start);
      playTone(context, dest, "square", 3150, 3150, level * 0.04, 0.5, start);
      playTone(context, dest, "square", 4730, 4730, level * 0.03, 0.4, start);
      break;
    case "crash":
      playNoise(context, dest, noiseBuf, "highpass", 4200, level * 0.5, 1.5, start);
      break;
    case "tom":
      playTone(context, dest, "sine", 190, 105, level, 0.32, start, 0.25);
      break;
    case "perc":
      playTone(context, dest, "sine", 430, 260, level * 0.8, 0.17, start, 0.08);
      break;
    case "bass": {
      const hz = midiToHz(note ?? 36);
      const dur = Math.max(0.14, (durationSec ?? 0.36) * 0.95);
      const osc = context.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(hz, start);
      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(1250, start);
      filter.frequency.exponentialRampToValueAtTime(230, start + Math.min(0.32, dur));
      osc.connect(filter).connect(makeEnv(context, dest, level * 0.52, dur, start));
      osc.start(start);
      osc.stop(start + dur + 0.05);
      playSustainedTone(context, dest, "sine", hz, level * 0.45, dur, start);
      break;
    }
    case "keys": {
      const notes =
        chord && chord.length > 0 ? chord : [note ?? 60, (note ?? 60) + 4, (note ?? 60) + 7];
      const dur = Math.max(0.45, (durationSec ?? 0.7) * 1.05);
      const voiceGain = (level * 0.46) / Math.sqrt(Math.max(1, notes.length));
      for (const midi of notes) {
        const hz = midiToHz(midi);
        const osc1 = context.createOscillator();
        osc1.type = "triangle";
        osc1.frequency.setValueAtTime(hz, start);

        const osc2 = context.createOscillator();
        osc2.type = "sine";
        osc2.frequency.setValueAtTime(hz, start);
        osc2.detune.setValueAtTime(6, start);

        const filter = context.createBiquadFilter();
        filter.type = "lowpass";
        filter.Q.value = 0.7;
        filter.frequency.setValueAtTime(2200, start);
        filter.frequency.exponentialRampToValueAtTime(680, start + Math.min(0.45, dur));

        const env = context.createGain();
        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(voiceGain, start + 0.012);
        env.gain.setValueAtTime(voiceGain * 0.85, start + Math.max(0.04, dur * 0.65));
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(env).connect(dest);
        osc1.start(start);
        osc2.start(start);
        osc1.stop(start + dur + 0.04);
        osc2.stop(start + dur + 0.04);
      }
      break;
    }
    case "arp": {
      const hz = midiToHz(note ?? 60);
      const dur = Math.max(0.09, Math.min(0.42, durationSec ?? 0.22));
      const osc1 = context.createOscillator();
      osc1.type = "sawtooth";
      osc1.frequency.setValueAtTime(hz, start);

      const osc2 = context.createOscillator();
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(hz * 2, start);

      const mix2 = context.createGain();
      mix2.gain.value = 0.28;

      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = 1.6;
      filter.frequency.setValueAtTime(3400, start);
      filter.frequency.exponentialRampToValueAtTime(420, start + Math.min(0.28, dur));

      osc1.connect(filter);
      osc2.connect(mix2).connect(filter);
      filter.connect(makeEnv(context, dest, level * 0.34, dur, start));
      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + dur + 0.04);
      osc2.stop(start + dur + 0.04);
      break;
    }
    case "chipBass": {
      const hz = midiToHz(note ?? 36);
      const dur = Math.max(0.09, (durationSec ?? 0.2) * 0.9);
      playSustainedTone(context, dest, "triangle", hz, level * 0.68, dur, start);
      playSustainedTone(context, dest, "square", hz * 2, level * 0.1, Math.min(0.14, dur), start, 850);
      break;
    }
    case "chipHarmony": {
      const hz = midiToHz(note ?? 60);
      const dur = Math.max(0.08, (durationSec ?? 0.22) * 0.9);
      playSustainedTone(context, dest, "square", hz, level * 0.2, dur, start, 2500);
      break;
    }
    case "chipLead": {
      const hz = midiToHz(note ?? 64);
      const dur = Math.max(0.08, (durationSec ?? 0.22) * 0.92);
      playSustainedTone(context, dest, "square", hz, level * 0.28, dur, start, 4600);
      break;
    }
    case "coin":
      playTone(context, dest, "square", 987.77, 987.77, level * 0.3, 0.08, start);
      playTone(context, dest, "square", 1318.51, 1318.51, level * 0.32, 0.24, start + 0.075);
      break;
    case "jump":
      playTone(context, dest, "square", 210, 680, level * 0.3, 0.16, start, 0.15);
      break;
    case "laser":
      playTone(context, dest, "sawtooth", 1100, 140, level * 0.34, 0.18, start, 0.16);
      break;
    case "explosion":
      playNoise(context, dest, noiseBuf, "lowpass", 620, level * 0.95, 0.52, start, 0.9);
      playTone(context, dest, "sine", 95, 28, level * 0.7, 0.35, start, 0.28);
      break;
    case "uiClick":
      playTone(context, dest, "sine", 1450, 720, level * 0.4, 0.035, start, 0.03);
      break;
    case "lofiLead": {
      const hz = midiToHz(note ?? 60);
      const dur = Math.max(0.18, (durationSec ?? 0.35) * 1.15);
      const osc1 = context.createOscillator();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(hz, start);

      const osc2 = context.createOscillator();
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(hz, start);
      osc2.detune.setValueAtTime(5, start);

      const mix2 = context.createGain();
      mix2.gain.value = 0.35;

      const filter = context.createBiquadFilter();
      filter.type = "lowpass";
      filter.Q.value = 0.7;
      filter.frequency.setValueAtTime(1650, start);
      filter.frequency.exponentialRampToValueAtTime(520, start + Math.min(0.45, dur));

      const env = context.createGain();
      const atk = Math.min(0.016, dur * 0.15);
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(level * 0.34, start + atk);
      env.gain.setValueAtTime(level * 0.28, start + Math.max(atk + 0.02, dur * 0.6));
      env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

      osc1.connect(filter);
      osc2.connect(mix2).connect(filter);
      filter.connect(env).connect(dest);
      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + dur + 0.04);
      osc2.stop(start + dur + 0.04);
      break;
    }
    case "shaker":
      playNoise(context, dest, noiseBuf, "bandpass", 3600, level * 0.22, 0.045, start, 1.4);
      break;
    case "lofiPluck": {
      const notes =
        chord && chord.length > 0 ? chord : [note ?? 60, (note ?? 60) + 4, (note ?? 60) + 7];
      const dur = Math.min(0.65, Math.max(0.22, durationSec ?? 0.42));
      const voiceGain = (level * 0.42) / Math.sqrt(Math.max(1, notes.length));
      notes.forEach((midi, idx) => {
        const t = start + idx * 0.012;
        const hz = midiToHz(midi);
        const osc1 = context.createOscillator();
        osc1.type = "triangle";
        osc1.frequency.setValueAtTime(hz, t);

        const osc2 = context.createOscillator();
        osc2.type = "sine";
        osc2.frequency.setValueAtTime(hz, t);

        const mix2 = context.createGain();
        mix2.gain.value = 0.45;

        const filter = context.createBiquadFilter();
        filter.type = "lowpass";
        filter.Q.value = 0.8;
        filter.frequency.setValueAtTime(2400, t);
        filter.frequency.exponentialRampToValueAtTime(420, t + Math.min(0.18, dur));

        const env = context.createGain();
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(voiceGain, t + 0.004);
        env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        osc1.connect(filter);
        osc2.connect(mix2).connect(filter);
        filter.connect(env).connect(dest);
        osc1.start(t);
        osc2.start(t);
        osc1.stop(t + dur + 0.04);
        osc2.stop(t + dur + 0.04);
      });
      break;
    }
    case "lofiStab": {
      const notes =
        chord && chord.length > 0 ? chord : [note ?? 60, (note ?? 60) + 3, (note ?? 60) + 7];
      const dur = Math.max(0.14, Math.min(0.32, durationSec ?? 0.22));
      const voiceGain = (level * 0.36) / Math.sqrt(Math.max(1, notes.length));
      for (const midi of notes) {
        const hz = midiToHz(midi);
        const osc1 = context.createOscillator();
        osc1.type = "sawtooth";
        osc1.frequency.setValueAtTime(hz, start);
        osc1.detune.setValueAtTime(-9, start);

        const osc2 = context.createOscillator();
        osc2.type = "triangle";
        osc2.frequency.setValueAtTime(hz, start);
        osc2.detune.setValueAtTime(9, start);

        const filter = context.createBiquadFilter();
        filter.type = "lowpass";
        filter.Q.value = 1.6;
        filter.frequency.setValueAtTime(1950, start);
        filter.frequency.exponentialRampToValueAtTime(320, start + Math.min(0.17, dur));

        const env = context.createGain();
        env.gain.setValueAtTime(0.0001, start);
        env.gain.linearRampToValueAtTime(voiceGain, start + 0.005);
        env.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(env).connect(dest);
        osc1.start(start);
        osc2.start(start);
        osc1.stop(start + dur + 0.04);
        osc2.stop(start + dur + 0.04);
      }
      break;
    }
    case "vinyl":
      playNoise(context, dest, noiseBuf, "bandpass", 2800, level * 0.08, 0.018, start, 2.5);
      break;
    default: {
      const hz = midiToHz(note ?? 60);
      playTone(context, dest, "triangle", hz, hz, level * 0.3, 0.2, start);
    }
  }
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

  private customSamples = new Map<string, { buffer: AudioBuffer; name: string }>();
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

      this.noise = createWhiteNoiseBuffer(this.context);
    }
    if (this.context.state === "suspended") {
      void this.context.resume();
    }
    this.enabled = true;
  }

  disable(): void {
    this.enabled = false;
  }

  async loadCustomSampleFile(padId: string, file: File): Promise<{ name: string; duration: number }> {
    this.enable();
    if (!this.context) throw new Error("AudioContext unavailable");
    const arr = await file.arrayBuffer();
    const buffer = await this.context.decodeAudioData(arr);
    const shortName = file.name.replace(/\.[^.]+$/, "").slice(0, 14) || "sample";
    this.customSamples.set(padId, { buffer, name: shortName });
    return { name: shortName, duration: buffer.duration };
  }

  clearCustomSample(padId: string): void {
    this.customSamples.delete(padId);
  }

  getCustomSampleName(padId: string): string | null {
    return this.customSamples.get(padId)?.name ?? null;
  }

  getCustomSampleMap(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of this.customSamples.entries()) {
      out[k] = v.name;
    }
    return out;
  }

  getAllCustomBuffers(): Map<string, AudioBuffer> {
    const out = new Map<string, AudioBuffer>();
    for (const [k, v] of this.customSamples.entries()) {
      out.set(k, v.buffer);
    }
    return out;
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

  trigger(
    role: string,
    velocity: number,
    note?: number,
    padId?: string,
    durationSec?: number,
    chord?: readonly number[],
  ): void {
    this.enable();
    if (!this.enabled || !this.context || !this.output || !this.noise) return;
    const now = this.context.currentTime + 0.005;
    const customBuf = padId ? this.customSamples.get(padId)?.buffer : undefined;
    scheduleVoiceOnContext(
      this.context,
      this.output,
      this.noise,
      role,
      velocity,
      note,
      now,
      customBuf,
      durationSec,
      chord,
    );
  }

  triggerCustomSynth({ engine, pitchHz, decay, cutoff, drive, velocity = 112 }: CustomSynthParams): void {
    this.enable();
    if (!this.context || !this.output || !this.noise) return;
    const now = this.context.currentTime + 0.005;
    const level = Math.max(0.08, (velocity / 127) ** 1.1) * (0.65 + drive * 0.4);
    const filter = this.context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(Math.max(180, cutoff), now);
    filter.Q.value = 1 + drive * 4.5;
    const env = makeEnv(this.context, this.output, Math.min(0.95, level), Math.max(0.04, decay), now);
    filter.connect(env);

    if (engine === "Noise") {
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
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(32, pitchHz * (engine === "Analog" ? 0.55 : 0.99)),
      now + Math.min(decay, 0.14),
    );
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
