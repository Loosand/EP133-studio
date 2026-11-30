import type { CatalogSample, SampleCatalog, SampleKitPreset } from "@/audio/sample-catalog";
import type { InstrumentRole } from "@/domain/roles";
import { STORAGE_PREFIX } from "@/domain/storage";

const midiToHz = (note: number): number => 440 * 2 ** ((note - 69) / 12);

const KIT_STORAGE_KEY = `${STORAGE_PREFIX}sampleKit`;
const PAD_OVERRIDES_STORAGE_KEY = `${STORAGE_PREFIX}padSamples`;
const DEFAULT_KIT_ID = "ep133-default";

interface FallbackSpec {
  gain: number;
  rootNote?: number;
  decay?: number;
  chokeGroup?: "hat" | "openhat";
}

const DEFAULT_ROLE_SPECS: Record<string, FallbackSpec> = {
  kick: { gain: 0.95 },
  snare: { gain: 0.95 },
  rim: { gain: 0.85 },
  clap: { gain: 0.9 },
  hat: { gain: 0.7, chokeGroup: "hat" },
  openhat: { gain: 0.7, chokeGroup: "openhat" },
  ride: { gain: 0.65 },
  crash: { gain: 0.7 },
  tom: { gain: 0.9 },
  perc: { gain: 0.75 },
  bass: { gain: 0.9, rootNote: 33, decay: 0.85 },
  keys: { gain: 0.75, rootNote: 48, decay: 1.1 },
};

function readStoredKitId(): string {
  if (typeof window === "undefined") return DEFAULT_KIT_ID;
  try {
    return window.localStorage.getItem(KIT_STORAGE_KEY) || DEFAULT_KIT_ID;
  } catch {
    return DEFAULT_KIT_ID;
  }
}

function readStoredPadOverrides(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PAD_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const clean: Record<string, string> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === "string" && v.length > 0) clean[k] = v;
      }
      return clean;
    }
  } catch {
    // Ignore invalid stored overrides.
  }
  return {};
}

function persistStorage(key: string, value: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage restrictions.
  }
}

export class BrowserSynth {
  context: AudioContext | null = null;
  enabled = false;
  private master: DynamicsCompressorNode | null = null;
  private output: GainNode | null = null;
  private noise: AudioBuffer | null = null;

  private catalog: SampleCatalog | null = null;
  private sampleById = new Map<string, CatalogSample>();
  private catalogPromise: Promise<SampleCatalog | null> | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private inFlight = new Map<string, Promise<AudioBuffer | null>>();
  private activeKitId: string = readStoredKitId();
  private padOverrides: Record<string, string> = readStoredPadOverrides();
  private activeOpenHat: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  enable(): void {
    this.ensureContext();
    if (this.context) {
      void this.context.resume();
    }
    this.enabled = true;
    void this.loadCatalog().then((catalog) => {
      if (catalog) {
        void this.preloadKit(this.activeKitId);
      }
    });
  }

  disable(): void {
    this.enabled = false;
  }

  tap(): { context: AudioContext; node: AudioNode } | null {
    return this.context && this.master ? { context: this.context, node: this.master } : null;
  }

  private ensureContext(): AudioContext | null {
    if (!this.context && typeof window !== "undefined") {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.context = new Ctor();
      this.master = this.context.createDynamicsCompressor();
      this.output = this.context.createGain();
      this.output.gain.value = 0.7;
      this.output.connect(this.master).connect(this.context.destination);
      this.noise = this.createNoiseBuffer(this.context);
    }
    return this.context;
  }

  private resolveAssetUrl(relativePath: string): string {
    const base = (import.meta.env?.BASE_URL ?? "/").replace(/\/?$/, "/");
    return `${base}samples/cc0/${relativePath.replace(/^\/+/, "")}`;
  }

  /** Register or override a decoded audio buffer for a given sample ID or legacy role. */
  setSampleBuffer(roleOrId: string, buffer: AudioBuffer): void {
    this.buffers.set(roleOrId, buffer);
  }

  getCatalog(): SampleCatalog | null {
    return this.catalog;
  }

  getActiveKitId(): string {
    return this.activeKitId;
  }

  getActiveKit(): SampleKitPreset | null {
    if (!this.catalog || this.catalog.kits.length === 0) return null;
    return this.catalog.kits.find((kit) => kit.id === this.activeKitId) ?? this.catalog.kits[0] ?? null;
  }

  getPadOverrides(): Record<string, string> {
    return { ...this.padOverrides };
  }

  setKit(kitId: string): void {
    this.activeKitId = kitId;
    persistStorage(KIT_STORAGE_KEY, kitId);
    if (this.catalog) {
      void this.preloadKit(kitId);
    }
  }

  setPadSample(pad: string, sampleId: string | null): void {
    if (sampleId === null) {
      delete this.padOverrides[pad];
    } else {
      this.padOverrides[pad] = sampleId;
      if (this.context) {
        void this.ensureSampleLoaded(sampleId);
      }
    }
    persistStorage(PAD_OVERRIDES_STORAGE_KEY, JSON.stringify(this.padOverrides));
  }

  resetPadOverrides(): void {
    this.padOverrides = {};
    persistStorage(PAD_OVERRIDES_STORAGE_KEY, "{}");
  }

  /** Lazily fetch and index catalog.json once; safe when fetch is unavailable. */
  loadCatalog(): Promise<SampleCatalog | null> {
    if (this.catalog) return Promise.resolve(this.catalog);
    if (this.catalogPromise) return this.catalogPromise;
    if (typeof fetch !== "function") return Promise.resolve(null);

    this.catalogPromise = fetch(this.resolveAssetUrl("catalog.json"))
      .then(async (res) => {
        if (!res.ok) return null;
        const parsed = (await res.json()) as SampleCatalog;
        if (!parsed || !Array.isArray(parsed.samples) || !Array.isArray(parsed.kits)) {
          return null;
        }
        this.catalog = parsed;
        this.sampleById.clear();
        for (const sample of parsed.samples) {
          this.sampleById.set(sample.id, sample);
        }
        if (!parsed.kits.some((k) => k.id === this.activeKitId) && parsed.kits[0]) {
          this.activeKitId = parsed.kits[0].id;
        }
        return parsed;
      })
      .catch(() => null);

    return this.catalogPromise;
  }

  /** Fetch and decode a single sample on demand, deduplicated across concurrent callers. */
  ensureSampleLoaded(sampleId: string): Promise<AudioBuffer | null> {
    const existing = this.buffers.get(sampleId);
    if (existing) return Promise.resolve(existing);

    const pending = this.inFlight.get(sampleId);
    if (pending) return pending;

    const context = this.ensureContext();
    const spec = this.sampleById.get(sampleId);
    if (!context || !spec || typeof fetch !== "function" || typeof context.decodeAudioData !== "function") {
      return Promise.resolve(null);
    }

    const promise = fetch(this.resolveAssetUrl(spec.file))
      .then(async (res) => {
        if (!res.ok) return null;
        const raw = await res.arrayBuffer();
        const decoded = await context.decodeAudioData(raw);
        this.buffers.set(sampleId, decoded);
        return decoded;
      })
      .catch(() => null)
      .finally(() => {
        this.inFlight.delete(sampleId);
      });

    this.inFlight.set(sampleId, promise);
    return promise;
  }

  /** Preload only the active kit's pads, role defaults, and any user pad overrides. */
  async preloadKit(kitId = this.activeKitId): Promise<void> {
    const catalog = this.catalog ?? (await this.loadCatalog());
    if (!catalog) return;
    const kit = catalog.kits.find((k) => k.id === kitId) ?? catalog.kits[0];
    if (!kit) return;

    const ids = new Set<string>([
      ...Object.values(kit.pads),
      ...Object.values(kit.roles),
      ...Object.values(this.padOverrides),
    ]);
    await Promise.allSettled(Array.from(ids, (id) => this.ensureSampleLoaded(id)));
  }

  /** Audition any sample from the 200+ catalog immediately, fetching it on demand if needed. */
  async auditionSample(sampleId: string, velocity = 100, note?: number): Promise<void> {
    this.ensureContext();
    if (this.context) {
      void this.context.resume();
    }
    this.enabled = true;
    await this.loadCatalog();
    const buffer = await this.ensureSampleLoaded(sampleId);
    if (!buffer || !this.context) return;
    const spec = this.sampleById.get(sampleId);
    const now = this.context.currentTime + 0.005;
    this.playSampleBuffer(buffer, spec ?? { gain: 0.85 }, velocity, note, now);
  }

  private resolveTargetSampleId(role: InstrumentRole | string, padLabel?: string): string | null {
    const kit = this.getActiveKit();
    if (padLabel) {
      const override = this.padOverrides[padLabel];
      if (override) return override;
      const fromKit = kit?.pads[padLabel];
      if (fromKit) return fromKit;
    }
    if (kit) {
      const roleKey = role === "other" ? "keys" : role;
      const fromRole = kit.roles[roleKey];
      if (fromRole) return fromRole;
    }
    return null;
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

  private playSampleBuffer(
    buffer: AudioBuffer,
    spec: FallbackSpec,
    velocity: number,
    note: number | undefined,
    start: number,
  ): void {
    const context = this.context;
    const output = this.output;
    if (!context || !output) return;

    if (spec.chokeGroup === "hat" && this.activeOpenHat) {
      const openHat = this.activeOpenHat;
      this.activeOpenHat = null;
      try {
        openHat.gain.gain.cancelScheduledValues?.(start);
        openHat.gain.gain.setValueAtTime(Math.max(0.0001, openHat.gain.gain.value || 0.5), start);
        openHat.gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.025);
        openHat.source.stop(start + 0.03);
      } catch {
        // Ignore nodes that have already stopped.
      }
    }

    const source = context.createBufferSource();
    source.buffer = buffer;
    if (spec.rootNote !== undefined && note !== undefined) {
      const rate = 2 ** ((note - spec.rootNote) / 12);
      source.playbackRate.value = Math.max(0.25, Math.min(4, rate));
    }

    const gain = context.createGain();
    const level = Math.max(0.05, (velocity / 127) ** 1.2) * spec.gain;
    gain.gain.setValueAtTime(level, start);
    source.connect(gain).connect(output);

    if (spec.decay !== undefined) {
      const holdUntil = start + Math.min(0.06, spec.decay * 0.15);
      gain.gain.setValueAtTime(level, holdUntil);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + spec.decay);
      source.start(start);
      source.stop(start + spec.decay + 0.05);
    } else {
      source.start(start);
    }

    if (spec.chokeGroup === "openhat") {
      this.activeOpenHat = { source, gain };
      source.onended = () => {
        if (this.activeOpenHat?.source === source) {
          this.activeOpenHat = null;
        }
      };
    }
  }

  trigger(role: InstrumentRole | string, velocity: number, note?: number, padLabel?: string): void {
    if (!this.enabled || !this.context) return;
    const now = this.context.currentTime + 0.005;

    const targetId = this.resolveTargetSampleId(role, padLabel);
    if (targetId) {
      const buffer = this.buffers.get(targetId);
      if (buffer) {
        const spec = this.sampleById.get(targetId) ?? DEFAULT_ROLE_SPECS[role] ?? { gain: 0.85 };
        // Only pitch-shift melodic hits when no explicit padLabel is locking a drum/pad one-shot,
        // or when the pad itself is a pitched bass/keys/winds sample played via chromatic note.
        const pitchNote =
          spec.rootNote !== undefined
            ? padLabel
              ? spec.rootNote
              : (note ?? (role === "bass" ? 36 : 60))
            : undefined;
        this.playSampleBuffer(buffer, spec, velocity, pitchNote, now);
        return;
      }
      void this.ensureSampleLoaded(targetId);
    }

    const legacyBuffer = this.buffers.get(role);
    if (legacyBuffer) {
      const fallbackSpec = DEFAULT_ROLE_SPECS[role] ?? { gain: 0.85 };
      const pitchNote =
        fallbackSpec.rootNote !== undefined ? (note ?? (role === "bass" ? 36 : 60)) : undefined;
      this.playSampleBuffer(legacyBuffer, fallbackSpec, velocity, pitchNote, now);
      return;
    }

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
