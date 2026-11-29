import { padToNote } from "@ep133/core/device";
import {
  cloneModel,
  emptyModel,
  modelToText,
  type PatternModel,
  patternLength,
  stepsPerBeat,
} from "@ep133/core/model";
import type { FullState, PlaybackSection } from "../../../apps/studio/src/api/types";
import { useEditorStore } from "../../../apps/studio/src/stores/editor-store";
import { useSongStore } from "../../../apps/studio/src/stores/song-store";
import { type PlayingMark, useStudioStore } from "../../../apps/studio/src/stores/studio-store";

const aliases = { kick: "A.", snare: "A1", hat: "A3" };
const groove = emptyModel();
groove.maps = aliases;
for (const track of groove.tracks) {
  const pad = aliases[track.name as keyof typeof aliases];
  if (pad) track.target = { kind: "pad", label: pad, note: padToNote(pad), channel: null };
}

function withSnare(symbols: string): PatternModel {
  return {
    ...groove,
    tracks: groove.tracks.map((track) =>
      track.name === "snare" ? { ...track, symbols: [...symbols] } : track,
    ),
  };
}

const patterns = new Map([
  ["Room Groove", groove],
  ["Half Time", withSnare("........X......o")],
  ["Break Fill", withSnare("....x.......ooxX")],
]);

export type BeatKitPreset = "loaded" | "empty" | "playing";

export function installBeatKit(preset: BeatKitPreset) {
  const editorSnapshot = useEditorStore.getState();
  const studioSnapshot = useStudioStore.getState();
  const songSnapshot = useSongStore.getState();
  let endTimer: number | undefined;

  const stop = () => {
    window.clearTimeout(endTimer);
    useStudioStore.setState({ pass: null, playingMark: null });
  };

  const scheduleStop = () => {
    window.clearTimeout(endTimer);
    const { pass, loop } = useStudioStore.getState();
    if (pass && !loop) {
      endTimer = window.setTimeout(stop, (pass.started_at + pass.duration) * 1000 - Date.now());
    }
  };

  const start = (name: string, model: PatternModel, mark: Exclude<PlayingMark, null>) => {
    const length = patternLength(model);
    if (length === 0) return;
    const steps = stepsPerBeat(model);
    const beats = length / steps;
    const seconds = (beats * 60) / model.bpm;
    const time = Date.now() / 1000;
    const loop = useStudioStore.getState().loop;
    const section: PlaybackSection = {
      label: name,
      bpm: model.bpm,
      beats,
      seconds,
      patterns: [
        {
          ...model,
          name,
          length,
          beats,
          steps_per_beat: steps,
          step_beats: 1 / steps,
          source: modelToText(model),
          tracks: [],
          warnings: [],
        },
      ],
    };
    useStudioStore.setState({
      playingMark: mark,
      pass: {
        type: "pass",
        time,
        label: name,
        started_at: time,
        duration: seconds,
        loop,
        number: 1,
        info: { sections: [section], order: [0], seconds },
      },
    });
    scheduleStop();
  };

  const setModel = (model: PatternModel) => useEditorStore.setState({ model, text: modelToText(model) });
  const load = (name: string) => {
    useEditorStore.setState({ name, highlightedPad: null });
    setModel(cloneModel(patterns.get(name) ?? { ...groove, tracks: [] }));
  };

  const server: FullState = {
    connection: { connected: false, port: null, channel: 1, simulated: true, listening: false },
    ports: [],
    port_error: null,
    playing: null,
    activity: [],
    pass: null,
    library: {
      patterns:
        preset === "empty"
          ? []
          : Array.from(patterns, ([name, model]) => ({
              name,
              text: modelToText(model),
              bpm: model.bpm,
              beats: patternLength(model) / stepsPerBeat(model),
            })),
      songs: [],
    },
    kit: { aliases, custom: {}, pads: [] },
  };

  useSongStore.setState({
    sections: [],
    addSection: (layers = []) => {
      useSongStore.setState(({ sections }) => ({
        sections: [...sections, { id: sections.length + 1, layers, repeat: 1 }],
      }));
    },
  });
  useEditorStore.setState({
    brush: "cycle",
    editModel: (change) => {
      const model = useEditorStore.getState().model;
      if (!model) return;
      const edited = cloneModel(model);
      if (change(edited) !== false) setModel(edited);
    },
    commitModel: setModel,
    loadPattern: load,
    auditionTrack: async () => {},
  });
  useStudioStore.setState({
    server,
    loop: true,
    focus: false,
    queued: null,
    pass: null,
    playingMark: null,
    setLoop: (loop) => {
      const { pass } = useStudioStore.getState();
      useStudioStore.setState({ loop, pass: pass ? { ...pass, loop } : null });
      scheduleStop();
    },
    playWhat: async (what) => {
      const { model, name } = useEditorStore.getState();
      const songPattern = useSongStore.getState().sections[0]?.layers[0];
      if (what === "song" && songPattern) start(songPattern, patterns.get(songPattern) ?? groove, "song");
      if (what === "pattern" && model) start(name || "Pattern", model, "pattern");
    },
    toggleNamedPattern: async (name) => {
      if (useStudioStore.getState().playingMark === `name:${name}`) stop();
      else {
        const model = patterns.get(name);
        if (model) start(name, model, `name:${name}`);
      }
    },
    stopPlayback: async () => stop(),
    runCommand: async (command, body) => {
      if (
        command === "delete" &&
        typeof body === "object" &&
        body &&
        "name" in body &&
        typeof body.name === "string"
      ) {
        const state = useStudioStore.getState();
        if (state.server) {
          const library = state.server.library;
          useStudioStore.setState({
            server: {
              ...state.server,
              library: { ...library, patterns: library.patterns.filter((p) => p.name !== body.name) },
            },
          });
        }
      }
      return null;
    },
  });
  load(preset === "empty" ? "" : "Room Groove");
  if (preset === "playing") start("Room Groove", groove, "name:Room Groove");

  return () => {
    window.clearTimeout(endTimer);
    useStudioStore.setState(studioSnapshot, true);
    useEditorStore.setState(editorSnapshot, true);
    useSongStore.setState(songSnapshot, true);
  };
}
