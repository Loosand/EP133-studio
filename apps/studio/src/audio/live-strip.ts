const EP133_AUDIO_PATTERN = /ep-?133|k\.?o/i;
const MIN_FREQ_HZ = 25;
const MAX_FREQ_HZ = 18000;
const PEAK_HOLD_MS = 1200;

export interface LiveStripMetrics {
  listening: boolean;
  deviceLabel: string | null;
  peakDb: number | null;
  clipping: boolean;
}

export function findEp133AudioDevice(devices: MediaDeviceInfo[]): MediaDeviceInfo | null {
  return (
    devices.find((device) => device.kind === "audioinput" && EP133_AUDIO_PATTERN.test(device.label)) ?? null
  );
}

export async function isMicrophonePermissionGranted(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.permissions?.query) return false;
  try {
    const status = await navigator.permissions.query({ name: "microphone" as PermissionName });
    return status.state === "granted";
  } catch {
    return false;
  }
}

export async function openPermittedDeviceInput(): Promise<{
  stream: MediaStream;
  label: string;
} | null> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return null;
  const granted = await isMicrophonePermissionGranted();
  if (!granted) return null;

  const devices = await navigator.mediaDevices.enumerateDevices();
  const match = findEp133AudioDevice(devices);
  if (!match) return null;

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      deviceId: { exact: match.deviceId },
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
  return { stream, label: match.label || "EP-133 Audio" };
}

export async function openDeviceInput(): Promise<{
  stream: MediaStream;
  label: string;
}> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
    throw new Error("Browser audio input is unavailable in this environment.");
  }

  let devices = await navigator.mediaDevices.enumerateDevices();
  let match = findEp133AudioDevice(devices);

  if (!match && devices.some((d) => d.kind === "audioinput" && !d.label)) {
    // Labels are withheld before mic permission is granted once; probe then close if non-matching.
    const probe = await navigator.mediaDevices.getUserMedia({ audio: true });
    const probeTrack = probe.getAudioTracks()[0];
    const probeLabel = probeTrack?.label ?? "";
    if (EP133_AUDIO_PATTERN.test(probeLabel)) {
      return { stream: probe, label: probeLabel || "EP-133 Audio" };
    }
    for (const track of probe.getTracks()) track.stop();
    devices = await navigator.mediaDevices.enumerateDevices();
    match = findEp133AudioDevice(devices);
  }

  if (!match) {
    throw new Error("EP-133 USB audio input not found. Connect EP-133 over USB to monitor live audio.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      deviceId: { exact: match.deviceId },
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
  return { stream, label: match.label || "EP-133 Audio" };
}

export async function openMicrophoneInput(): Promise<{
  stream: MediaStream;
  label: string;
}> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("Browser audio input is unavailable in this environment.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
  const label = stream.getAudioTracks()[0]?.label || "Microphone";
  return { stream, label };
}

export async function openTabAudioInput(): Promise<{
  stream: MediaStream;
  label: string;
}> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) {
    throw new Error("Browser tab audio capture is unavailable in this browser.");
  }
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
  const audioTracks = stream.getAudioTracks();
  if (audioTracks.length === 0) {
    for (const track of stream.getTracks()) track.stop();
    throw new Error("No tab audio track shared. Pick a browser tab and enable 'Share tab audio'.");
  }
  for (const videoTrack of stream.getVideoTracks()) {
    videoTrack.stop();
    stream.removeTrack(videoTrack);
  }
  const label = audioTracks[0]?.label || "Browser tab";
  return { stream, label };
}

export class LiveStripEngine {
  private ctx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private splitter: ChannelSplitterNode | null = null;
  private leftAnalyser: AnalyserNode | null = null;
  private rightAnalyser: AnalyserNode | null = null;
  private spectrumAnalyser: AnalyserNode | null = null;
  private stream: MediaStream | null = null;
  private deviceLabel: string | null = null;
  private rafId = 0;
  private canvas: HTMLCanvasElement | null = null;
  private leftHold = 0;
  private rightHold = 0;
  private leftHoldUntil = 0;
  private rightHoldUntil = 0;
  private clipUntil = 0;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;
  private leftTime: Float32Array<ArrayBuffer> | null = null;
  private rightTime: Float32Array<ArrayBuffer> | null = null;
  private lastReportAt = 0;
  private onMetrics?: (metrics: LiveStripMetrics) => void;

  constructor(onMetrics?: (metrics: LiveStripMetrics) => void) {
    this.onMetrics = onMetrics;
  }

  setMetricsListener(cb?: (metrics: LiveStripMetrics) => void): void {
    this.onMetrics = cb;
  }

  attachCanvas(canvas: HTMLCanvasElement | null): void {
    this.canvas = canvas;
    if (canvas && this.stream && !this.rafId) {
      this.startLoop();
    } else if (!canvas && !this.stream) {
      this.stopLoop();
    }
  }

  isListening(): boolean {
    return this.stream !== null;
  }

  async autoStartIfPermitted(): Promise<boolean> {
    if (this.stream) return true;
    const opened = await openPermittedDeviceInput();
    if (!opened) return false;
    this.connectStream(opened.stream, opened.label);
    return true;
  }

  async start(): Promise<string> {
    if (this.stream) return this.deviceLabel ?? "EP-133 Audio";
    const opened = await openDeviceInput();
    this.connectStream(opened.stream, opened.label);
    return opened.label;
  }

  stop(): void {
    this.stopLoop();
    if (this.source) {
      this.source.disconnect();
      this.source = null;
    }
    if (this.splitter) {
      this.splitter.disconnect();
      this.splitter = null;
    }
    if (this.stream) {
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.leftAnalyser = null;
    this.rightAnalyser = null;
    this.spectrumAnalyser = null;
    this.deviceLabel = null;
    this.leftHold = 0;
    this.rightHold = 0;
    this.emitMetrics(null, false);
    this.drawIdle();
  }

  private connectStream(stream: MediaStream, label: string): void {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const source = ctx.createMediaStreamSource(stream);
    const splitter = ctx.createChannelSplitter(2);
    const left = ctx.createAnalyser();
    const right = ctx.createAnalyser();
    const spec = ctx.createAnalyser();

    left.fftSize = 1024;
    right.fftSize = 1024;
    spec.fftSize = 2048;
    spec.smoothingTimeConstant = 0.72;

    source.connect(splitter);
    source.connect(spec);
    splitter.connect(left, 0);
    splitter.connect(right, 1);

    this.ctx = ctx;
    this.stream = stream;
    this.deviceLabel = label;
    this.source = source;
    this.splitter = splitter;
    this.leftAnalyser = left;
    this.rightAnalyser = right;
    this.spectrumAnalyser = spec;
    this.freqBins = new Uint8Array(new ArrayBuffer(spec.frequencyBinCount));
    this.leftTime = new Float32Array(new ArrayBuffer(left.fftSize * Float32Array.BYTES_PER_ELEMENT));
    this.rightTime = new Float32Array(new ArrayBuffer(right.fftSize * Float32Array.BYTES_PER_ELEMENT));

    for (const track of stream.getAudioTracks()) {
      track.addEventListener("ended", () => {
        this.stop();
      });
    }

    this.emitMetrics(null, false);
    this.startLoop();
  }

  private startLoop(): void {
    if (this.rafId || typeof requestAnimationFrame === "undefined") return;
    const tick = () => {
      if (!this.stream) {
        this.rafId = 0;
        return;
      }
      this.renderFrame(performance.now());
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId && typeof cancelAnimationFrame !== "undefined") {
      cancelAnimationFrame(this.rafId);
    }
    this.rafId = 0;
  }

  private renderFrame(now: number): void {
    const left = this.leftAnalyser;
    const right = this.rightAnalyser;
    const spec = this.spectrumAnalyser;
    if (!left || !right || !spec || !this.freqBins || !this.leftTime || !this.rightTime || !this.ctx) return;

    left.getFloatTimeDomainData(this.leftTime);
    right.getFloatTimeDomainData(this.rightTime);
    spec.getByteFrequencyData(this.freqBins);

    const lPeak = peakAmplitude(this.leftTime);
    const rPeak = peakAmplitude(this.rightTime);
    const maxPeak = Math.max(lPeak, rPeak);

    if (lPeak >= this.leftHold || now > this.leftHoldUntil) {
      this.leftHold = lPeak;
      this.leftHoldUntil = now + PEAK_HOLD_MS;
    }
    if (rPeak >= this.rightHold || now > this.rightHoldUntil) {
      this.rightHold = rPeak;
      this.rightHoldUntil = now + PEAK_HOLD_MS;
    }
    if (maxPeak >= 0.98) {
      this.clipUntil = now + PEAK_HOLD_MS;
    }

    const clipping = now < this.clipUntil;
    const peakDb = maxPeak > 1e-4 ? 20 * Math.log10(maxPeak) : -60;

    if (now - this.lastReportAt >= 120) {
      this.lastReportAt = now;
      this.emitMetrics(peakDb, clipping);
    }

    this.drawCanvas(lPeak, rPeak, clipping);
  }

  private drawIdle(): void {
    const canvas = this.canvas;
    if (!canvas) return;
    const g = canvas.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = "#141313";
    g.fillRect(0, 0, canvas.width, canvas.height);
  }

  private drawCanvas(lPeak: number, rPeak: number, clipping: boolean): void {
    const canvas = this.canvas;
    const ctx = this.ctx;
    const bins = this.freqBins;
    if (!canvas || !ctx || !bins) return;
    const g = canvas.getContext("2d");
    if (!g) return;

    const w = canvas.width;
    const h = canvas.height;
    g.fillStyle = "#141313";
    g.fillRect(0, 0, w, h);

    // Spectrum region on the left 72%, L/R meters on the right 28%
    const specW = Math.floor(w * 0.7);
    const barCount = 32;
    const gap = 2;
    const barW = Math.max(2, Math.floor((specW - gap * (barCount - 1)) / barCount));
    const nyquist = ctx.sampleRate / 2;

    for (let i = 0; i < barCount; i++) {
      const f0 = MIN_FREQ_HZ * (MAX_FREQ_HZ / MIN_FREQ_HZ) ** (i / barCount);
      const f1 = MIN_FREQ_HZ * (MAX_FREQ_HZ / MIN_FREQ_HZ) ** ((i + 1) / barCount);
      const b0 = Math.max(0, Math.floor((f0 / nyquist) * bins.length));
      const b1 = Math.min(bins.length - 1, Math.max(b0, Math.floor((f1 / nyquist) * bins.length)));
      let peak = 0;
      for (let b = b0; b <= b1; b++) {
        const val = bins[b] ?? 0;
        if (val > peak) peak = val;
      }
      const norm = peak / 255;
      const barH = Math.max(2, Math.round(norm * (h - 6)));
      const x = i * (barW + gap);
      const y = h - 3 - barH;
      g.fillStyle = norm > 0.85 ? "#f15a22" : "#ebe8de";
      g.fillRect(x, y, barW, barH);
    }

    const meterX = specW + 8;
    const meterW = Math.max(24, w - meterX - 4);
    const laneH = Math.floor((h - 10) / 2);

    this.drawMeterRow(g, meterX, 3, meterW, laneH, lPeak, this.leftHold, clipping);
    this.drawMeterRow(g, meterX, 7 + laneH, meterW, laneH, rPeak, this.rightHold, clipping);
  }

  private drawMeterRow(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    peak: number,
    hold: number,
    clipping: boolean,
  ): void {
    g.fillStyle = "#262424";
    g.fillRect(x, y, w, h);

    const fillW = Math.round(Math.min(1, peak) * w);
    g.fillStyle = clipping ? "#e52817" : "#3fa96b";
    g.fillRect(x, y, fillW, h);

    const holdX = x + Math.min(w - 2, Math.round(Math.min(1, hold) * w));
    g.fillStyle = "#f15a22";
    g.fillRect(holdX, y, 2, h);
  }

  private emitMetrics(peakDb: number | null, clipping: boolean): void {
    this.onMetrics?.({
      listening: this.stream !== null,
      deviceLabel: this.deviceLabel,
      peakDb,
      clipping,
    });
  }
}

function peakAmplitude(samples: Float32Array): number {
  let max = 0;
  for (let i = 0; i < samples.length; i++) {
    const abs = Math.abs(samples[i] ?? 0);
    if (abs > max) max = abs;
  }
  return max;
}
