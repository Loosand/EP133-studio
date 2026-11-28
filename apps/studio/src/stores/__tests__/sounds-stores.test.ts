import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DesignPreview, DesignSchema, PackInfo, SoundDesign } from "@/api/types";
import { useDesignerStore } from "@/stores/designer-store";
import { findProjectOccupant, pickDefaultProject, usePacksStore } from "@/stores/packs-store";
import { usePadsStore } from "@/stores/pads-store";
import { realtimeBus } from "@/stores/realtime-bus";
import { useStudioStore } from "@/stores/studio-store";

const SAMPLE_SCHEMA: DesignSchema = {
  rate: 46875,
  max_seconds: 20,
  max_layers: 4,
  design: [
    {
      name: "length",
      label: "length",
      default: 0.4,
      scale: "log",
      low: 0.02,
      high: 4,
      unit: "s",
      decimals: 2,
    },
    { name: "stereo", label: "stereo", default: 0, scale: "lin", low: 0, high: 1, decimals: 0 },
    {
      name: "normalise",
      label: "normalise",
      default: -1,
      scale: "lin",
      low: -12,
      high: 0,
      unit: "dB",
      decimals: 1,
    },
  ],
  layer: [
    { name: "level", label: "level", default: 1, scale: "lin", low: 0, high: 1, decimals: 2 },
    { name: "pan", label: "pan", default: 0, scale: "lin", low: -1, high: 1, decimals: 2 },
    { name: "pitch", label: "pitch", default: 0, scale: "lin", low: -24, high: 24, decimals: 1 },
    { name: "delay", label: "delay", default: 0, scale: "lin", low: 0, high: 0.5, unit: "s", decimals: 3 },
  ],
  amp: [
    {
      name: "attack",
      label: "attack",
      default: 0.001,
      scale: "log",
      low: 0,
      high: 1,
      unit: "s",
      decimals: 3,
    },
    { name: "hold", label: "hold", default: 0.02, scale: "log", low: 0, high: 1, unit: "s", decimals: 3 },
    { name: "decay", label: "decay", default: 0.2, scale: "log", low: 0.01, high: 4, unit: "s", decimals: 2 },
    { name: "sustain", label: "sustain", default: 0, scale: "lin", low: 0, high: 1, decimals: 2 },
    {
      name: "release",
      label: "release",
      default: 0.05,
      scale: "log",
      low: 0.005,
      high: 2,
      unit: "s",
      decimals: 3,
    },
    { name: "curve", label: "curve", default: 1, scale: "lin", low: 0.2, high: 4, decimals: 2 },
  ],
  pitch_env: [
    {
      name: "amount",
      label: "amount",
      default: 0,
      scale: "lin",
      low: -48,
      high: 48,
      unit: "st",
      decimals: 1,
    },
    {
      name: "time",
      label: "time",
      default: 0.04,
      scale: "log",
      low: 0.005,
      high: 0.5,
      unit: "s",
      decimals: 3,
    },
  ],
  filter: [
    { name: "type", label: "type", default: "off", scale: "choice", choices: ["off", "lowpass", "highpass"] },
    {
      name: "cutoff",
      label: "cutoff",
      default: 2000,
      scale: "log",
      low: 40,
      high: 18000,
      unit: "Hz",
      decimals: 0,
    },
    { name: "end", label: "end", default: 2000, scale: "log", low: 40, high: 18000, unit: "Hz", decimals: 0 },
    { name: "time", label: "time", default: 0.1, scale: "log", low: 0.01, high: 2, unit: "s", decimals: 2 },
    { name: "resonance", label: "resonance", default: 0.2, scale: "lin", low: 0, high: 1, decimals: 2 },
  ],
  lfo: [
    {
      name: "target",
      label: "target",
      default: "pitch",
      scale: "choice",
      choices: ["pitch", "cutoff", "level"],
    },
    { name: "shape", label: "shape", default: "sine", scale: "choice", choices: ["sine", "triangle"] },
    { name: "rate", label: "rate", default: 2, scale: "log", low: 0.1, high: 30, unit: "Hz", decimals: 2 },
    { name: "depth", label: "depth", default: 0.2, scale: "lin", low: 0, high: 1, decimals: 2 },
    { name: "fade", label: "fade", default: 0, scale: "lin", low: 0, high: 1, unit: "s", decimals: 2 },
  ],
  instrument: [
    {
      name: "playmode",
      label: "playmode",
      default: "oneshot",
      scale: "choice",
      choices: ["oneshot", "key", "legato"],
    },
    { name: "root", label: "root", default: "auto", scale: "choice", choices: ["auto", "none"] },
    { name: "loop", label: "loop", default: "off", scale: "choice", choices: ["off", "auto"] },
    { name: "tempo", label: "tempo", default: "off", scale: "choice", choices: ["off", "bpm"] },
    { name: "bpm", label: "bpm", default: 120, scale: "lin", low: 40, high: 240, decimals: 0 },
    { name: "bars", label: "bars", default: 1, scale: "lin", low: 1, high: 16, decimals: 0 },
  ],
  engines: {
    sine: {
      label: "sine",
      help: "Sine wave",
      params: [
        {
          name: "pitch",
          label: "pitch",
          default: 55,
          scale: "log",
          low: 20,
          high: 4000,
          unit: "Hz",
          decimals: 1,
        },
      ],
    },
  },
  effects: {
    drive: {
      label: "drive",
      params: [{ name: "amount", label: "amount", default: 0.3, scale: "lin", low: 0, high: 1, decimals: 2 }],
    },
  },
  presets: { drums: ["kick", "snare"] },
  kit_styles: ["808", "house"],
};

const SAMPLE_DESIGN: SoundDesign = {
  name: "kick",
  length: 0.4,
  stereo: false,
  normalise: -1,
  layers: [
    {
      engine: "sine",
      level: 1,
      pan: 0,
      pitch: 0,
      delay: 0,
      params: { pitch: 55 },
      amp: { attack: 0.001, hold: 0.02, decay: 0.2, sustain: 0, release: 0.05, curve: 1 },
      pitch_env: { amount: 24, time: 0.04 },
      filter: { type: "off", cutoff: 2000, end: 2000, time: 0.1, resonance: 0.2 },
      lfos: [],
    },
  ],
  effects: [],
  instrument: {
    playmode: "oneshot",
    root: "auto",
    loop: "off",
    attack: 0,
    release: 0,
    amplitude: 100,
    tempo: "off",
    bpm: 120,
    bars: 1,
  },
};

const SAMPLE_PREVIEW: DesignPreview = {
  design: SAMPLE_DESIGN,
  wav: "AAAA",
  analysis: {
    seconds: 0.4,
    channels: 1,
    pitch: { frequency: 55, confidence: 0.9, name: "A1", cents: 0 },
    peak_db: -1,
    rms_db: -8,
    lufs: -10,
    brightness: 220,
    attack: 0.002,
    decay: 0.3,
    spectrum: [-40, -10, -25],
    spectrogram: [[-40, -15]],
    spectrum_range: [20, 20000],
    spectrogram_range: [20, 20000],
  },
  device: {
    settings: {
      "sound.playmode": "oneshot",
      "sound.rootnote": "auto",
      "sound.loopstart": -1,
      "sound.loopend": -1,
    },
    notes: [],
    seconds: 0.4,
    bytes: 37500,
    upload_seconds: 1.2,
  },
  similar: [],
  fingerprints: { ready: true, building: false },
};

function stubAudio() {
  const fakeBuffer = {
    length: 1024,
    duration: 0.023,
    sampleRate: 44100,
    numberOfChannels: 1,
    getChannelData: () => new Float32Array(1024),
  } as unknown as AudioBuffer;

  vi.stubGlobal(
    "AudioContext",
    class FakeAudioContext {
      currentTime = 0;
      destination = {};
      resume = vi.fn().mockResolvedValue(undefined);
      decodeAudioData = vi.fn().mockResolvedValue(fakeBuffer);
      createBufferSource = vi.fn().mockReturnValue({
        buffer: null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
        onended: null,
      });
    },
  );
}

describe("M4 stores (pads, packs, designer)", () => {
  beforeEach(() => {
    window.localStorage.clear();
    stubAudio();
    usePadsStore.setState({
      devicePort: null,
      project: null,
      group: "A",
      pads: {},
      selectedPad: "A.",
      deviceSelection: null,
      loading: false,
      saving: false,
      loaded: false,
      status: "",
      statusError: false,
    });
    usePacksStore.setState({
      packs: [],
      status: null,
      loading: false,
      busy: false,
      loaded: false,
      error: null,
      selectedProjects: {},
    });
    useDesignerStore.setState({
      loaded: false,
      loading: false,
      schema: null,
      library: { designs: [], sources: [] },
      tab: "design",
      design: null,
      layerKeys: [],
      effectKeys: [],
      lfoKeys: {},
      savedName: null,
      preview: null,
      previewBuffer: null,
      variations: [],
      kitItems: [],
      kitStyle: null,
      sourceEdits: [],
    });
    useStudioStore.setState({
      server: {
        connection: { connected: true, port: "EP-133", channel: 1, simulated: false, listening: false },
        ports: ["EP-133"],
        port_error: null,
        playing: null,
        library: { patterns: [], songs: [] },
        kit: { aliases: {}, custom: {}, pads: [] },
        activity: [],
        pass: null,
      },
    });
  });

  it("discards an older hardware read after an active project change", async () => {
    let finishOldRead!: (response: Response) => void;
    const oldResult = new Promise<Response>((resolve) => {
      finishOldRead = resolve;
    });
    const response = (project: number, sound: number | null) =>
      Response.json({ ok: true, result: { project, pads: [{ pad: "A2", sound }] } });
    vi.stubGlobal("fetch", vi.fn().mockReturnValueOnce(oldResult).mockResolvedValueOnce(response(6, null)));

    const store = usePadsStore.getState();
    const unsubscribe = store.subscribeEvents();
    try {
      store.setDevicePort("EP-133");
      const oldRead = store.loadMap();
      realtimeBus.emitServerEvent({ type: "project", time: 1, project: 6 });
      await store.loadMap();

      finishOldRead(response(5, 28));
      await oldRead;
      expect(usePadsStore.getState().project).toBe(6);
      expect(usePadsStore.getState().pads.A2?.sound).toBeNull();

      store.setDevicePort(null);
      expect(usePadsStore.getState().project).toBeNull();
      expect(usePadsStore.getState().pads).toEqual({});
    } finally {
      unsubscribe();
      vi.unstubAllGlobals();
    }
  });

  it("loads pad map, applies edits, undoes, and reacts to SSE pad events", async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/pads")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            result: {
              project: 2,
              pads: [
                {
                  pad: "A.",
                  sound: 10,
                  name: "808 kick",
                  channel: null,
                  mode: "oneshot",
                  level: 95,
                  attack: 0,
                  release: 0,
                  pan: 0,
                },
              ],
            },
          }),
        };
      }
      if (url.includes("/api/pad_set")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            result: {
              project: 2,
              pad: "A.",
              after: {
                pad: "A.",
                sound: 22,
                name: "sub",
                channel: 2,
                mode: "key",
                level: 88,
                attack: 0,
                release: 10,
                pan: 0,
              },
              message: "updated A.",
            },
          }),
        };
      }
      if (url.includes("/api/pad_undo")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            result: {
              pad: "A.",
              after: {
                pad: "A.",
                sound: 10,
                channel: null,
                mode: "oneshot",
                level: 95,
                attack: 0,
                release: 0,
                pan: 0,
              },
              message: "put A. back",
            },
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true, result: "ok" }) };
    });
    vi.stubGlobal("fetch", fetchMock);

    const unsub = usePadsStore.getState().subscribeEvents();
    await usePadsStore.getState().loadMap();
    expect(usePadsStore.getState().project).toBe(2);
    expect(usePadsStore.getState().pads["A."]?.sound).toBe(10);

    const ok = await usePadsStore.getState().applyPad("A.", { sound: 22, channel: 2 });
    expect(ok).toBe(true);
    expect(usePadsStore.getState().pads["A."]?.sound).toBe(22);

    await usePadsStore.getState().undoPad();
    expect(usePadsStore.getState().pads["A."]?.sound).toBe(10);

    realtimeBus.emitServerEvent({
      type: "pad",
      time: 1,
      pad: "A.",
      project: 2,
      settings: {
        pad: "A.",
        sound: 55,
        channel: null,
        mode: "oneshot",
        level: 80,
        attack: 0,
        release: 0,
        pan: 0,
      },
    });
    expect(usePadsStore.getState().pads["A."]?.sound).toBe(55);
    unsub();
  });

  it("applies initial selection on loadMap and protects live device_pad_selection from stale reads", async () => {
    let finishLoad!: (response: Response) => void;
    const slowLoad = new Promise<Response>((resolve) => {
      finishLoad = resolve;
    });
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(
          Response.json({
            ok: true,
            result: {
              project: 9,
              pads: [
                {
                  pad: "B5",
                  sound: 12,
                  name: "Bass",
                  channel: null,
                  mode: "key",
                  level: 90,
                  attack: 0,
                  release: 128,
                  pan: 0,
                },
              ],
              selection: { project: 9, group: "B", pad: "B5" },
            },
          }),
        )
        .mockReturnValueOnce(slowLoad),
    );

    const store = usePadsStore.getState();
    const unsub = store.subscribeEvents();
    try {
      await store.loadMap();
      expect(usePadsStore.getState().group).toBe("B");
      expect(usePadsStore.getState().selectedPad).toBe("B5");
      expect(usePadsStore.getState().deviceSelection).toEqual({ project: 9, group: "B", pad: "B5" });

      usePadsStore.setState({ project: null, group: "A", selectedPad: "A.", deviceSelection: null });
      const pending = store.loadMap();
      realtimeBus.emitServerEvent({
        type: "device_pad_selection",
        time: 2,
        project: 9,
        group: "C",
        pad: "C2",
      });
      expect(usePadsStore.getState().project).toBe(9);
      expect(usePadsStore.getState().group).toBe("C");
      expect(usePadsStore.getState().selectedPad).toBe("C2");
      expect(usePadsStore.getState().deviceSelection).toEqual({ project: 9, group: "C", pad: "C2" });

      finishLoad(
        Response.json({
          ok: true,
          result: {
            project: 9,
            pads: [
              {
                pad: "A.",
                sound: 1,
                name: "Kick",
                channel: null,
                mode: "oneshot",
                level: 100,
                attack: 0,
                release: 255,
                pan: 0,
              },
            ],
            selection: { project: 9, group: "A", pad: "A." },
          },
        }),
      );
      await pending;
      expect(usePadsStore.getState().group).toBe("C");
      expect(usePadsStore.getState().selectedPad).toBe("C2");
      expect(usePadsStore.getState().deviceSelection).toEqual({ project: 9, group: "C", pad: "C2" });
    } finally {
      unsub();
      vi.unstubAllGlobals();
    }
  });

  it("picks default empty project cleanly and handles pack install + SSE progress", async () => {
    const packs: PackInfo[] = [
      {
        name: "demo-a",
        title: "Demo A",
        description: "desc",
        credits: [],
        samples: 8,
        bytes: 1_200_000,
        songs: ["intro"],
        patterns: 2,
        installed: { project: 9, slots: [1, 2] },
      },
      {
        name: "demo-b",
        title: "Demo B",
        description: "desc",
        credits: [],
        samples: 6,
        bytes: 800_000,
        songs: [],
        patterns: 1,
        installed: null,
      },
    ];
    const targetPack = packs[1];
    expect(targetPack).toBeDefined();
    if (targetPack) {
      expect(pickDefaultProject(packs, targetPack)).toBe(8);
    }
    expect(findProjectOccupant(packs, 9, "demo-b")?.name).toBe("demo-a");

    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/packs")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: { packs, status: { running: false } } }),
        };
      }
      if (url.includes("/api/pack_install")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            result: { running: true, pack: "demo-b", stage: "starting", done: 0, total: 8 },
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true, result: { running: false } }) };
    });
    vi.stubGlobal("fetch", fetchMock);

    const unsub = usePacksStore.getState().subscribeEvents();
    await usePacksStore.getState().refresh();
    expect(usePacksStore.getState().selectedProjects["demo-b"]).toBe(8);

    await usePacksStore.getState().installPack("demo-b");
    expect(usePacksStore.getState().busy).toBe(true);

    realtimeBus.emitServerEvent({
      type: "pack",
      time: 10,
      running: false,
      pack: "demo-b",
      stage: "done",
      done: 8,
      total: 8,
      message: "Installed Demo B",
    });
    expect(usePacksStore.getState().busy).toBe(false);
    unsub();
  });

  it("initializes designer, renders preview, generates variations, and handles kit style", async () => {
    const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("/api/design_schema")) {
        return { ok: true, status: 200, json: async () => ({ ok: true, result: SAMPLE_SCHEMA }) };
      }
      if (url.includes("/api/design_library")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            result: {
              designs: [],
              sources: [{ id: "s1", name: "break", origin: "file", seconds: 1.5, channels: 1 }],
            },
          }),
        };
      }
      if (url.includes("/api/design_preset")) {
        return { ok: true, status: 200, json: async () => ({ ok: true, result: SAMPLE_DESIGN }) };
      }
      if (url.includes("/api/design_preview")) {
        return { ok: true, status: 200, json: async () => ({ ok: true, result: SAMPLE_PREVIEW }) };
      }
      if (url.includes("/api/design_vary")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ ok: true, result: [{ ...SAMPLE_DESIGN, name: "kick v1" }] }),
        };
      }
      if (url.includes("/api/design_save")) {
        return { ok: true, status: 200, json: async () => ({ ok: true, result: "my kick" }) };
      }
      if (url.includes("/api/kit_status")) {
        return { ok: true, status: 200, json: async () => ({ ok: true, result: { running: false } }) };
      }
      if (url.includes("/api/kit")) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            ok: true,
            result: [{ pad: "A.", role: "kick", design: SAMPLE_DESIGN }],
          }),
        };
      }
      return { ok: true, status: 200, json: async () => ({ ok: true, result: null }) };
    });
    vi.stubGlobal("fetch", fetchMock);

    await useDesignerStore.getState().loadInitial();
    expect(useDesignerStore.getState().design?.name).toBe("kick");
    expect(useDesignerStore.getState().previewBuffer).not.toBeNull();

    await useDesignerStore.getState().varyDesign();
    expect(useDesignerStore.getState().variations).toHaveLength(1);

    await useDesignerStore.getState().saveDesign("my kick");
    expect(useDesignerStore.getState().savedName).toBe("my kick");

    useDesignerStore.getState().setTab("kit");
    await vi.waitFor(() => {
      expect(useDesignerStore.getState().kitItems).toHaveLength(1);
    });
  });
});
