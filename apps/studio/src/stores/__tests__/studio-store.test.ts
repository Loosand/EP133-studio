import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PlaybackPass } from "@/api/types";
import { findEp133AudioDevice } from "@/audio/live-strip";
import { STORAGE_PREFIX } from "@/domain/storage";
import { useLayoutStore } from "@/stores/layout-store";
import { computePlaybackPosition } from "@/stores/realtime-bus";
import { useStudioStore } from "@/stores/studio-store";

class FakeEventSource {
  static instances: FakeEventSource[] = [];
  onopen: ((ev: Event) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;

  constructor(public readonly url: string) {
    FakeEventSource.instances.push(this);
  }

  emit(data: unknown) {
    this.onmessage?.(new MessageEvent("message", { data: JSON.stringify(data) }));
  }

  close() {}
}

function makePass(overrides: Partial<PlaybackPass> = {}): PlaybackPass {
  return {
    type: "pass",
    time: 10,
    label: "main",
    started_at: 10,
    duration: 4, // 2 bars at 120 BPM (8 beats * 0.5s)
    loop: true,
    number: 1,
    info: {
      seconds: 4,
      order: [0],
      sections: [
        {
          label: "main",
          bpm: 120,
          beats: 8,
          seconds: 4,
          patterns: [],
        },
      ],
    },
    ...overrides,
  };
}

describe("studio-store & layout-store", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = "";
    FakeEventSource.instances = [];
    vi.stubGlobal("EventSource", FakeEventSource);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          result: {
            connection: { connected: false, port: null, channel: 1, simulated: false, listening: false },
            ports: [],
            port_error: null,
            playing: null,
            library: { patterns: [], songs: [] },
            kit: { aliases: {}, custom: {}, pads: [] },
            activity: [],
            pass: null,
          },
        }),
      }),
    );

    useStudioStore.setState({
      server: null,
      online: false,
      loading: false,
      error: null,
      view: "beat",
      pass: null,
      queued: null,
      focus: false,
      loop: true,
      playingMark: null,
      browserSound: false,
      activity: [],
      unreadLog: 0,
      logOpen: false,
      pendingPatternLoad: 0,
    });
    useLayoutStore.getState().resetView("beat");
  });

  it("syncs setView with location.hash and localStorage", () => {
    useStudioStore.getState().setView("sounds");
    expect(useStudioStore.getState().view).toBe("sounds");
    expect(window.location.hash).toBe("#sounds");
    expect(window.localStorage.getItem(`${STORAGE_PREFIX}view`)).toBe("sounds");
  });

  it("caps SSE activity at 80 entries and clears unread counter when log opens", () => {
    const stop = useStudioStore.getState().bootstrap();
    const es = FakeEventSource.instances.at(-1);
    expect(es).toBeDefined();

    for (let i = 0; i < 95; i++) {
      es?.emit({
        type: "activity",
        time: 1000 + i,
        source: "claude",
        action: "play",
        arguments: { idx: i },
        result: `event-${i}`,
        error: null,
      });
    }

    const stateAfterEvents = useStudioStore.getState();
    expect(stateAfterEvents.activity).toHaveLength(80);
    expect(stateAfterEvents.activity[0]?.result).toBe("event-15");
    expect(stateAfterEvents.unreadLog).toBe(95);

    useStudioStore.getState().setLogOpen(true);
    expect(useStudioStore.getState().logOpen).toBe(true);
    expect(useStudioStore.getState().unreadLog).toBe(0);
    stop();
  });

  it("computes bar/beat/fraction cleanly for looping and one-shot playback", () => {
    const pos = computePlaybackPosition(makePass(), 11500); // 1.5s at 120 BPM = 3 beats -> Bar 1, Beat 4
    expect(pos.active).toBe(true);
    expect(pos.bar).toBe(1);
    expect(pos.bars).toBe(2);
    expect(pos.beat).toBe(4);
    expect(pos.fraction).toBeCloseTo(3 / 8, 4);

    const ended = computePlaybackPosition(makePass({ duration: 2, loop: false }), 15000);
    expect(ended.active).toBe(false);
    expect(ended.fraction).toBe(1);
  });

  it("persists layout reordering, span, hide, and reset per view", () => {
    const layout = useLayoutStore.getState();
    layout.moveModule("beat", "patterns", -1);
    expect(useLayoutStore.getState().views.beat.order).toEqual(["ep-unit", "patterns", "editor"]);

    layout.setModuleSpan("beat", "ep-unit", 2);
    expect(useLayoutStore.getState().views.beat.spans["ep-unit"]).toBe(2);

    layout.hideModule("beat", "patterns");
    expect(useLayoutStore.getState().views.beat.hidden).toEqual(["patterns"]);

    layout.resetView("beat");
    expect(useLayoutStore.getState().views.beat.order).toEqual(["ep-unit", "editor", "patterns"]);
    expect(useLayoutStore.getState().views.beat.hidden).toEqual([]);
    expect(useLayoutStore.getState().views.beat.spans["ep-unit"]).toBe(1);
  });

  it("never falls back to laptop microphone when matching EP-133 audio inputs", () => {
    const fakeDevices = [
      { kind: "audioinput", label: "MacBook Pro Microphone", deviceId: "mic-1" },
      { kind: "audioinput", label: "BlackHole 2ch", deviceId: "bh-1" },
    ] as MediaDeviceInfo[];
    expect(findEp133AudioDevice(fakeDevices)).toBeNull();

    const withEp = [
      ...fakeDevices,
      { kind: "audioinput", label: "EP-133 K.O. II Audio", deviceId: "ep-usb" } as MediaDeviceInfo,
    ];
    expect(findEp133AudioDevice(withEp)?.deviceId).toBe("ep-usb");
  });
});
