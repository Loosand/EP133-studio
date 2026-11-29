import {
  CommandError,
  type CommandError as CommandErrorType,
  type ScoreFormat,
  type StudioTransport,
} from "./transport";
import type {
  ActivityEntry,
  CheckPatternResult,
  CommandMap,
  CommandName,
  ConnectionState,
  DesignLibrary,
  DesignLibraryEntry,
  DesignPreview,
  DesignSchema,
  FullState,
  KitItem,
  KitState,
  LibraryState,
  NotationIssue,
  PlaybackInfo,
  PlaybackPass,
  SoundDesign,
  StudioEvent,
} from "./types";

const LIBRARY_STORAGE_KEY = "ep133.browser.library.v1";
const DESIGNS_STORAGE_KEY = "ep133.browser.designs.v1";
const SIMULATOR_PORT = "Browser simulator";
const EP133_PORT_PATTERN = /ep[\s–-]*133|k\.o|ko[\s-]*ii|teenage/i;
const MAX_ACTIVITY = 80;
const LOOKAHEAD_MS = 100;
const SCHEDULER_TICK_MS = 20;

interface WasmTimedEvent {
  seconds: number;
  kind: "note_on" | "note_off";
  note: number;
  velocity: number;
  channel: number;
}

interface CompiledPlay {
  label: string;
  info: PlaybackInfo;
  events: WasmTimedEvent[];
  duration: number;
  message: string;
}

interface WasmAuditionResult {
  notes: Array<{ channel: number; note: number; velocity: number }>;
  message: string;
}

export interface WasmStudioInstance {
  snapshot_json(): string;
  library_json(): string;
  kit_json(): string;
  check(text: string): string;
  arrangement(text: string, bpm_json?: string): string;
  compile_play(what: string, repeat: number, bpm_json: string | undefined, channel: number): string;
  audition(
    sound: string,
    velocity: number,
    note_name_arg: string | undefined,
    default_channel: number,
  ): string;
  save_pattern(name: string, text: string, saved_at: string): string;
  save_song(name: string, arrangement: string, bpm_json: string | undefined, saved_at: string): string;
  delete_entry(name: string): string;
  set_alias(name: string, target: string): string;
  remove_alias(name: string): string;
  export_midi_for(what: string, bpm_json: string | undefined, channel: number): Uint8Array;
  export_musicxml_for(what: string): string;
}

export interface WasmStudioModule {
  WasmStudio: new (snapshot_json?: string) => WasmStudioInstance;
  design_schema(): string;
  design_new(): string;
  design_preset(name: string): string;
  design_preview(design_json: string): string;
  design_vary(
    design_json: string,
    amount: number,
    locks_json: string,
    count: number,
    seed: bigint | undefined,
    entropy_bytes: Uint8Array,
  ): string;
  design_morph(a_json: string, b_json: string, t: number): string;
  make_kit(style: string): string;
}

export interface BrowserStudioOptions {
  loadWasm?: () => Promise<WasmStudioModule>;
  storage?: Pick<Storage, "getItem" | "setItem"> | null;
}

interface StoredDesigns {
  designs: Record<string, { design: SoundDesign; saved: string | null }>;
}

function nowSeconds(): number {
  return Date.now() / 1000;
}

function defaultStorage(): Pick<Storage, "getItem" | "setItem"> | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function readJson<T>(storage: Pick<Storage, "getItem"> | null, key: string): T | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeStorage(storage: Pick<Storage, "setItem"> | null, key: string, value: string): void {
  if (!storage) return;
  try {
    storage.setItem(key, value);
  } catch {
    // Ignore storage quota errors in private browsing.
  }
}

function parseError(err: unknown): CommandErrorType {
  if (err instanceof CommandError) return err;
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: unknown; issues?: unknown };
    if (typeof parsed.error === "string") {
      const issues = Array.isArray(parsed.issues) ? (parsed.issues as NotationIssue[]) : undefined;
      return new CommandError(parsed.error, issues);
    }
  } catch {
    // Not structured JSON; fall through to plain message.
  }
  return new CommandError(raw);
}

function requireString(body: Record<string, unknown>, key: string): string {
  const value = body[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new CommandError(`'${key}' is required`);
  }
  return value;
}

function optionalBpmJson(value: unknown): string | undefined {
  return value === undefined || value === null ? undefined : JSON.stringify(value);
}

function randomEntropy32(): Uint8Array {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytes;
}

class ClockTracker {
  private ticks: number[] = [];
  private playing = false;
  private lastBpm: number | null = null;
  private lastEmitMs = 0;

  handle(nowMs: number, statusByte: number): { playing: boolean; bpm: number | null } | null {
    if (statusByte === 0xfa || statusByte === 0xfb) {
      this.playing = true;
      this.ticks = [];
      this.lastBpm = null;
      this.lastEmitMs = nowMs;
      return { playing: true, bpm: null };
    }
    if (statusByte === 0xfc) {
      this.playing = false;
      this.ticks = [];
      this.lastBpm = null;
      this.lastEmitMs = nowMs;
      return { playing: false, bpm: null };
    }
    if (statusByte === 0xf8) {
      const prev = this.ticks.at(-1);
      if (prev !== undefined && nowMs - prev > 1500) {
        this.ticks = [];
      }
      this.ticks.push(nowMs);
      while (this.ticks.length > 24) this.ticks.shift();
      if (this.ticks.length < 6) return null;
      const spanMs = nowMs - (this.ticks[0] ?? nowMs);
      if (spanMs <= 0) return null;
      const rawBpm = ((this.ticks.length - 1) * 60_000) / (24 * spanMs);
      if (rawBpm < 20 || rawBpm > 300) return null;
      const bpm = Math.round(rawBpm * 10) / 10;
      const changed = this.lastBpm === null || Math.abs(this.lastBpm - bpm) >= 0.4;
      const elapsed = this.lastBpm === null || nowMs - this.lastEmitMs >= 250;
      if (changed && elapsed) {
        this.lastBpm = bpm;
        this.lastEmitMs = nowMs;
        return { playing: this.playing, bpm };
      }
    }
    return null;
  }
}

async function defaultLoadWasm(): Promise<WasmStudioModule> {
  const mod = await import("./ep133/generated/koii_wasm.js");
  await mod.default();
  return mod as unknown as WasmStudioModule;
}

export function createBrowserStudioTransport(options: BrowserStudioOptions = {}): StudioTransport {
  const loadWasm = options.loadWasm ?? defaultLoadWasm;
  const storage = options.storage === undefined ? defaultStorage() : options.storage;

  let wasmModPromise: Promise<{ mod: WasmStudioModule; studio: WasmStudioInstance }> | null = null;
  const listeners = new Set<{ onEvent: (e: StudioEvent) => void; onStatus: (online: boolean) => void }>();
  const activityLog: ActivityEntry[] = [];

  let connection: ConnectionState = {
    connected: true,
    port: SIMULATOR_PORT,
    channel: 1,
    simulated: true,
    listening: false,
  };
  let discoveredPorts: string[] = [];
  let midiAccess: MIDIAccess | null = null;
  let midiInput: MIDIInput | null = null;
  let midiOutput: (MIDIOutput & { clear?: () => void }) | null = null;
  const clockTracker = new ClockTracker();

  const storedDesigns: StoredDesigns = readJson<StoredDesigns>(storage, DESIGNS_STORAGE_KEY) ?? {
    designs: {},
  };

  interface PlayRequest {
    compiled: CompiledPlay;
    loop: boolean;
    repeat: number;
  }

  let activePass: PlaybackPass | null = null;
  let activePlay: PlayRequest | null = null;
  let pendingPlay: PlayRequest | null = null;
  let passTimer: ReturnType<typeof setInterval> | null = null;
  let passStartPerfMs = 0;
  let eventCursor = 0;
  let passNumber = 0;
  const activeNotes = new Set<string>();
  const auditionTimers = new Set<ReturnType<typeof setTimeout>>();

  function emit(event: StudioEvent): void {
    for (const sub of listeners) {
      sub.onEvent(event);
    }
  }

  function recordActivity(
    action: string,
    args: Record<string, unknown>,
    result: string | null,
    error: string | null,
  ): void {
    const entry: ActivityEntry = {
      type: "activity",
      time: nowSeconds(),
      source: "browser",
      action,
      arguments: args,
      result: result ? (result.split("\n")[0] ?? result) : null,
      error,
    };
    activityLog.push(entry);
    if (activityLog.length > MAX_ACTIVITY) {
      activityLog.splice(0, activityLog.length - MAX_ACTIVITY);
    }
    emit(entry);
  }

  async function ensureWasm(): Promise<{ mod: WasmStudioModule; studio: WasmStudioInstance }> {
    if (!wasmModPromise) {
      wasmModPromise = loadWasm().then((mod) => {
        const savedSnapshot = storage?.getItem(LIBRARY_STORAGE_KEY) ?? undefined;
        let studio: WasmStudioInstance;
        try {
          studio = new mod.WasmStudio(savedSnapshot);
        } catch {
          studio = new mod.WasmStudio();
        }
        return { mod, studio };
      });
    }
    return wasmModPromise;
  }

  function persistLibrary(studio: WasmStudioInstance): void {
    try {
      writeStorage(storage, LIBRARY_STORAGE_KEY, studio.snapshot_json());
    } catch {
      // Ignore serialization failures.
    }
  }

  function persistDesigns(): void {
    writeStorage(storage, DESIGNS_STORAGE_KEY, JSON.stringify(storedDesigns));
  }

  function sendMidi(bytes: number[], timestampMs?: number): void {
    if (connection.simulated || !midiOutput) return;
    try {
      midiOutput.send(bytes, timestampMs);
    } catch {
      // Device might have been unplugged.
    }
  }

  function releaseActiveNotes(): void {
    for (const key of activeNotes) {
      const [chStr, noteStr] = key.split(":");
      const ch = Number(chStr);
      const note = Number(noteStr);
      sendMidi([0x80 | ch, note, 0]);
      emit({ type: "note", time: nowSeconds(), on: false, note, channel: ch + 1, velocity: 0 });
    }
    activeNotes.clear();
  }

  function clearScheduler(): void {
    if (passTimer !== null) {
      clearInterval(passTimer);
      passTimer = null;
    }
    try {
      midiOutput?.clear?.();
    } catch {
      // Ignore drivers without clear().
    }
    releaseActiveNotes();
  }

  function stopPlayback(silent = false): string {
    const wasPlaying = activePass !== null || activePlay !== null;
    clearScheduler();
    activePass = null;
    activePlay = null;
    pendingPlay = null;
    if (wasPlaying && !silent) {
      emit({ type: "stopped", time: nowSeconds() });
    }
    return wasPlaying ? "stopped" : "nothing was playing";
  }

  function beginPass(request: PlayRequest, startPerfMs: number): void {
    passNumber += 1;
    passStartPerfMs = startPerfMs;
    eventCursor = 0;
    activePlay = request;
    activePass = {
      type: "pass",
      time: nowSeconds(),
      label: request.compiled.label,
      started_at: Date.now() / 1000,
      duration: request.compiled.duration,
      loop: request.loop,
      number: passNumber,
      info: request.compiled.info,
    };
    emit(activePass);
  }

  function tickScheduler(): void {
    if (!activePlay || !activePass) return;
    const nowPerf = performance.now();
    const events = activePlay.compiled.events;
    const durationMs = activePlay.compiled.duration * 1000;
    const horizonMs = nowPerf - passStartPerfMs + (connection.simulated ? 0 : LOOKAHEAD_MS);

    while (eventCursor < events.length) {
      const ev = events[eventCursor];
      if (!ev) break;
      const evOffsetMs = ev.seconds * 1000;
      if (evOffsetMs > horizonMs) break;
      eventCursor += 1;

      const on = ev.kind === "note_on";
      const key = `${ev.channel}:${ev.note}`;
      if (on) activeNotes.add(key);
      else activeNotes.delete(key);

      const targetPerfMs = Math.max(nowPerf, passStartPerfMs + evOffsetMs);
      sendMidi([on ? 0x90 | ev.channel : 0x80 | ev.channel, ev.note, on ? ev.velocity : 0], targetPerfMs);
      emit({
        type: "note",
        time: nowSeconds(),
        on,
        note: ev.note,
        channel: ev.channel + 1,
        velocity: on ? ev.velocity : 0,
      });
    }

    if (nowPerf - passStartPerfMs >= durationMs) {
      releaseActiveNotes();
      if (pendingPlay) {
        const next = pendingPlay;
        pendingPlay = null;
        beginPass(next, passStartPerfMs + durationMs);
      } else if (activePlay.loop && durationMs > 0) {
        beginPass(activePlay, passStartPerfMs + durationMs);
      } else {
        stopPlayback();
      }
    }
  }

  function startPlayback(request: PlayRequest, immediate: boolean): string {
    if (activePlay && activePass && !immediate) {
      pendingPlay = request;
      const elapsedSec = (performance.now() - passStartPerfMs) / 1000;
      const startsIn = Math.max(0, activePass.duration - elapsedSec);
      emit({
        type: "queued",
        time: nowSeconds(),
        label: request.compiled.label,
        starts_in: startsIn,
      });
      return `queued '${request.compiled.label}'`;
    }
    clearScheduler();
    pendingPlay = null;
    passNumber = 0;
    beginPass(request, performance.now());
    passTimer = setInterval(tickScheduler, SCHEDULER_TICK_MS);
    tickScheduler();
    const prefix = `playing ${request.compiled.label}`;
    return request.compiled.message ? `${prefix}\n${request.compiled.message}` : prefix;
  }

  function closeHardwareMidi(): void {
    if (midiInput) {
      midiInput.onmidimessage = null;
      void midiInput.close().catch(() => {});
      midiInput = null;
    }
    if (midiOutput) {
      void midiOutput.close().catch(() => {});
      midiOutput = null;
    }
  }

  async function refreshMidiPorts(): Promise<string[]> {
    if (typeof navigator === "undefined" || !navigator.requestMIDIAccess) {
      discoveredPorts = [];
      return discoveredPorts;
    }
    try {
      if (!midiAccess) {
        midiAccess = await navigator.requestMIDIAccess({ sysex: false });
      }
      discoveredPorts = [...midiAccess.outputs.values()]
        .filter((port) => port.state === "connected" && Boolean(port.name))
        .map((port) => port.name as string);
    } catch {
      discoveredPorts = [];
    }
    return discoveredPorts;
  }

  async function connectMidi(portArg: string | null | undefined, channel: number): Promise<string> {
    if (channel < 1 || channel > 16 || !Number.isInteger(channel)) {
      throw new CommandError("channel must be 1-16");
    }
    stopPlayback();
    closeHardwareMidi();

    if (portArg === "simulator") {
      connection = {
        connected: true,
        port: SIMULATOR_PORT,
        channel,
        simulated: true,
        listening: false,
      };
      emit({ type: "connection", time: nowSeconds(), ...connection });
      return `connected to ${SIMULATOR_PORT} on channel ${channel}`;
    }

    if (typeof navigator === "undefined" || !navigator.requestMIDIAccess) {
      throw new CommandError("Web MIDI is unavailable in this browser; using Browser simulator.");
    }

    midiAccess = await navigator.requestMIDIAccess({ sysex: true }).catch(() => {
      throw new CommandError("Allow MIDI permission in your browser to connect hardware.");
    });

    const outputs = [...midiAccess.outputs.values()].filter((p) => p.state === "connected");
    const inputs = [...midiAccess.inputs.values()].filter((p) => p.state === "connected");
    discoveredPorts = outputs.map((p) => p.name).filter((name): name is string => Boolean(name));

    const matchOut = portArg
      ? outputs.find((p) => p.name === portArg)
      : (outputs.find((p) => EP133_PORT_PATTERN.test(p.name ?? "")) ?? outputs[0]);

    if (!matchOut) {
      throw new CommandError("No MIDI device found. Select Browser simulator or plug in EP-133.");
    }

    const matchIn = inputs.find((p) => p.name === matchOut.name) ?? null;
    await matchOut.open();
    if (matchIn) {
      await matchIn.open();
      matchIn.onmidimessage = (ev: MIDIMessageEvent) => {
        const bytes = ev.data;
        if (!bytes || bytes.length === 0) return;
        const first = bytes[0] ?? 0;
        if (bytes.length === 1 && (first === 0xf8 || first === 0xfa || first === 0xfb || first === 0xfc)) {
          const clock = clockTracker.handle(performance.now(), first);
          if (clock) {
            emit({ type: "device_transport", time: nowSeconds(), ...clock });
          }
          return;
        }
        if (bytes.length >= 3) {
          const cmd = first & 0xf0;
          if (cmd === 0x80 || cmd === 0x90) {
            const ch = (first & 0x0f) + 1;
            const note = bytes[1] ?? 0;
            const velocity = bytes[2] ?? 0;
            const on = cmd === 0x90 && velocity > 0;
            emit({ type: "device_note", time: nowSeconds(), on, note, channel: ch, velocity });
          }
        }
      };
    }

    midiOutput = matchOut as MIDIOutput & { clear?: () => void };
    midiInput = matchIn;
    connection = {
      connected: true,
      port: matchOut.name ?? "MIDI Device",
      channel,
      simulated: false,
      listening: Boolean(matchIn),
    };
    emit({ type: "connection", time: nowSeconds(), ...connection });
    return `connected to ${connection.port} on channel ${channel}`;
  }

  function designLibraryList(): DesignLibrary {
    const designs: DesignLibraryEntry[] = Object.entries(storedDesigns.designs)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, item]) => ({
        name,
        slots: [],
        saved: item.saved,
        notes: item.design.notes ?? "",
      }));
    return { designs, sources: [] };
  }

  async function runCommand<K extends CommandName>(
    name: K,
    body: CommandMap[K]["req"] = {} as CommandMap[K]["req"],
  ): Promise<CommandMap[K]["res"]> {
    const req = (body ?? {}) as Record<string, unknown>;
    const skipLog = new Set<string>([
      "check",
      "arrangement",
      "design_schema",
      "design_new",
      "design_preset",
      "design_preview",
      "design_vary",
      "design_morph",
      "design_library",
      "design_get",
      "design_for_slot",
      "samples",
      "sample_directory",
      "backup_status",
      "kit_status",
      "pads",
      "project",
      "packs",
    ]);

    try {
      const { mod, studio } = await ensureWasm();
      let result: unknown;

      switch (name) {
        case "check":
          result = JSON.parse(studio.check(requireString(req, "text"))) as CheckPatternResult;
          break;
        case "arrangement":
          result = JSON.parse(
            studio.arrangement(requireString(req, "arrangement"), optionalBpmJson(req.bpm)),
          ) as PlaybackInfo;
          break;
        case "save_pattern": {
          const reply = studio.save_pattern(
            requireString(req, "name"),
            requireString(req, "text"),
            new Date().toISOString(),
          );
          persistLibrary(studio);
          emit({ type: "library", time: nowSeconds() });
          result = reply;
          break;
        }
        case "save_song": {
          const reply = studio.save_song(
            requireString(req, "name"),
            requireString(req, "arrangement"),
            optionalBpmJson(req.bpm),
            new Date().toISOString(),
          );
          persistLibrary(studio);
          emit({ type: "library", time: nowSeconds() });
          result = reply;
          break;
        }
        case "delete": {
          const reply = studio.delete_entry(requireString(req, "name"));
          persistLibrary(studio);
          emit({ type: "library", time: nowSeconds() });
          result = reply;
          break;
        }
        case "set_alias": {
          const reply = studio.set_alias(requireString(req, "name"), requireString(req, "target"));
          persistLibrary(studio);
          emit({ type: "library", time: nowSeconds() });
          result = reply;
          break;
        }
        case "remove_alias": {
          const reply = studio.remove_alias(requireString(req, "name"));
          persistLibrary(studio);
          emit({ type: "library", time: nowSeconds() });
          result = reply;
          break;
        }
        case "connect": {
          const ch = typeof req.channel === "number" ? req.channel : connection.channel;
          const port = typeof req.port === "string" ? req.port : null;
          result = await connectMidi(port, ch);
          break;
        }
        case "disconnect": {
          stopPlayback();
          closeHardwareMidi();
          connection = {
            connected: false,
            port: null,
            channel: connection.channel,
            simulated: false,
            listening: false,
          };
          emit({ type: "connection", time: nowSeconds(), ...connection });
          result = "disconnected";
          break;
        }
        case "play": {
          const repeat = typeof req.repeat === "number" ? req.repeat : 1;
          const compiled = JSON.parse(
            studio.compile_play(
              requireString(req, "what"),
              repeat,
              optionalBpmJson(req.bpm),
              connection.channel,
            ),
          ) as CompiledPlay;
          result = startPlayback({ compiled, loop: Boolean(req.loop), repeat }, Boolean(req.now));
          break;
        }
        case "stop":
          result = stopPlayback();
          break;
        case "audition": {
          const velocity = typeof req.velocity === "number" ? req.velocity : 100;
          const noteArg = typeof req.note === "string" ? req.note : undefined;
          const payload = JSON.parse(
            studio.audition(requireString(req, "sound"), velocity, noteArg, connection.channel),
          ) as WasmAuditionResult;
          for (const item of payload.notes) {
            const ch = item.channel - 1;
            sendMidi([0x90 | ch, item.note, item.velocity]);
            emit({
              type: "note",
              time: nowSeconds(),
              on: true,
              note: item.note,
              channel: item.channel,
              velocity: item.velocity,
            });
            const timer = setTimeout(() => {
              auditionTimers.delete(timer);
              sendMidi([0x80 | ch, item.note, 0]);
              emit({
                type: "note",
                time: nowSeconds(),
                on: false,
                note: item.note,
                channel: item.channel,
                velocity: 0,
              });
            }, 350);
            auditionTimers.add(timer);
          }
          result = payload.message;
          break;
        }
        case "design_schema":
          result = JSON.parse(mod.design_schema()) as DesignSchema;
          break;
        case "design_new":
          result = JSON.parse(mod.design_new()) as SoundDesign;
          break;
        case "design_preset":
          result = JSON.parse(mod.design_preset(requireString(req, "name"))) as SoundDesign;
          break;
        case "design_preview":
          result = JSON.parse(mod.design_preview(JSON.stringify(req.design))) as DesignPreview;
          break;
        case "design_vary": {
          const amount = typeof req.amount === "number" ? req.amount : 0.3;
          const locks = Array.isArray(req.locks) ? req.locks : [];
          const count = typeof req.count === "number" ? req.count : 1;
          const seed = typeof req.seed === "number" ? BigInt(Math.trunc(req.seed)) : undefined;
          result = JSON.parse(
            mod.design_vary(
              JSON.stringify(req.design),
              amount,
              JSON.stringify(locks),
              count,
              seed,
              randomEntropy32(),
            ),
          ) as SoundDesign[];
          break;
        }
        case "design_morph":
          result = JSON.parse(
            mod.design_morph(
              JSON.stringify(req.a),
              JSON.stringify(req.b),
              typeof req.t === "number" ? req.t : 0.5,
            ),
          ) as SoundDesign;
          break;
        case "design_save": {
          const design = req.design as SoundDesign;
          const saveName =
            typeof req.name === "string" && req.name.trim()
              ? req.name.trim()
              : (design.name || "new sound").trim();
          storedDesigns.designs[saveName] = {
            design: { ...design, name: saveName },
            saved: new Date().toISOString(),
          };
          persistDesigns();
          emit({ type: "designs", time: nowSeconds(), stage: "changed" });
          result = saveName;
          break;
        }
        case "design_get": {
          const entry = storedDesigns.designs[requireString(req, "name")];
          if (!entry) throw new CommandError(`no saved design '${req.name}'`);
          result = entry.design;
          break;
        }
        case "design_delete": {
          delete storedDesigns.designs[requireString(req, "name")];
          persistDesigns();
          emit({ type: "designs", time: nowSeconds(), stage: "changed" });
          result = null;
          break;
        }
        case "design_library":
          result = designLibraryList();
          break;
        case "design_for_slot":
          result = null;
          break;
        case "kit":
          result = JSON.parse(mod.make_kit(requireString(req, "style"))) as KitItem[];
          break;
        case "samples":
          result = { sounds: [], occupied: 0, empty: 999, bytes: 0 };
          break;
        case "sample_directory":
          result = { sounds: [], occupied: 0, empty: 999, bytes: 0 };
          break;
        case "pads":
          result = { project: 1, pads: [] };
          break;
        case "project":
          result = { project: 1 };
          break;
        case "backup_status":
          result = { running: false };
          break;
        case "kit_status":
          result = { running: false };
          break;
        case "packs":
          result = { packs: [], status: { running: false } };
          break;
        default:
          throw new CommandError(
            `'${String(name)}' requires the local desktop server or upcoming browser Device integration.`,
          );
      }

      if (!skipLog.has(String(name))) {
        const logArgs: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(req)) {
          if (k !== "pcm" && k !== "wav" && typeof v !== "object") {
            logArgs[k] = v;
          }
        }
        recordActivity(String(name), logArgs, typeof result === "string" ? result : null, null);
      }
      return result as CommandMap[K]["res"];
    } catch (err) {
      const commandError = parseError(err);
      if (!skipLog.has(String(name))) {
        recordActivity(String(name), {}, null, commandError.message);
      }
      throw commandError;
    }
  }

  return {
    mode: "browser",

    command: runCommand,

    async getState(): Promise<FullState> {
      try {
        const { studio } = await ensureWasm();
        await refreshMidiPorts();
        const library = JSON.parse(studio.library_json()) as LibraryState;
        const kit = JSON.parse(studio.kit_json()) as KitState;
        return {
          connection,
          ports: discoveredPorts,
          port_error: null,
          playing: activePass?.label ?? null,
          library,
          kit,
          activity: [...activityLog],
          pass: activePass,
        };
      } catch (err) {
        throw parseError(err);
      }
    },

    listenEvents(onEvent, onStatus) {
      const sub = { onEvent, onStatus };
      listeners.add(sub);
      onStatus(true);
      return () => {
        listeners.delete(sub);
      };
    },

    async exportScore(format: ScoreFormat, what: string) {
      try {
        const { studio } = await ensureWasm();
        if (format === "midi") {
          const bytes = studio.export_midi_for(what, undefined, connection.channel);
          const buffer = new ArrayBuffer(bytes.byteLength);
          new Uint8Array(buffer).set(bytes);
          return { bytes: buffer, filename: "pattern.mid", mime: "audio/midi" };
        }
        const xml = studio.export_musicxml_for(what);
        const bytes = new TextEncoder().encode(xml);
        const buffer = new ArrayBuffer(bytes.byteLength);
        new Uint8Array(buffer).set(bytes);
        return {
          bytes: buffer,
          filename: "pattern.musicxml",
          mime: "application/vnd.recordare.musicxml+xml",
        };
      } catch (err) {
        throw parseError(err);
      }
    },

    async fetchSampleWav(slot: number) {
      throw new CommandError(`Sample slot ${slot} audio requires a connected EP-133 session.`);
    },
  };
}
