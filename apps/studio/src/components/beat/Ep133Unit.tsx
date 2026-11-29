import {
  GROUP_BASE,
  GROUPS,
  type GroupId,
  noteName,
  noteToPad,
  PAD_ROWS,
  type PadKey,
  padToNote,
  ROW_LABELS,
} from "@ep133/core/device";
import { Ep133Screen, type Ep133ScreenHandle } from "@ep133/hardware/screen";
import { PlainButton } from "@ep133/ui/button";
import { KeyboardIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Ep133ControlId } from "@/i18n";
import { useDesignerStore } from "@/stores/designer-store";
import { useDeviceStore } from "@/stores/device-store";
import { useEditorStore } from "@/stores/editor-store";
import { useI18n } from "@/stores/i18n-store";
import { devicePadLabel, usePadsStore } from "@/stores/pads-store";
import { computePlaybackPosition, realtimeBus } from "@/stores/realtime-bus";
import { useStudioStore } from "@/stores/studio-store";

const GROUP_GLYPHS: Record<GroupId, string> = {
  A: "M6 1v10M1.67 3.5l8.66 5m0-5-8.66 5",
  B: "M3 3.5h4a3 3 0 1 1 0 6H4m1-8L3 3.5l2 2",
  C: "M6 8V2M2.5 5.5 6 2l3.5 3.5M2.5 10h7",
  D: "M6 2v6M2.5 4.5 6 8l3.5-3.5M2.5 10h7",
};
const ALIAS_PREFERENCE = [
  "kick",
  "snare",
  "clap",
  "rim",
  "hat",
  "openhat",
  "ride",
  "crash",
  "perc",
  "bass",
  "keys",
];
const MIN_LIT_MS = 95;
const METER_DECAY_PER_SECOND = 2.2;

const GRID_CYCLE = ["1/8", "1/16", "1/16T", "1/32"] as const;

const FADER_TARGETS = [
  { legend: "LEVEL", code: "LVL" },
  { legend: "PITCH", code: "PTC" },
  { legend: "LPF", code: "LPF" },
  { legend: "HPF", code: "HPF" },
  { legend: "→FX", code: "FXS" },
] as const;

const KBD_BY_PAD_KEY: Record<PadKey, string> = {
  "7": "1",
  "8": "2",
  "9": "3",
  "4": "Q",
  "5": "W",
  "6": "E",
  "1": "A",
  "2": "S",
  "3": "D",
  ".": "Z",
  "0": "X",
  Enter: "C",
};

const PAD_KEY_BY_EVENT_KEY: Record<string, PadKey> = {
  "1": "7",
  "2": "8",
  "3": "9",
  q: "4",
  w: "5",
  e: "6",
  a: "1",
  s: "2",
  d: "3",
  z: ".",
  x: "0",
  c: "Enter",
};

function isEditableEventTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function rankAlias(alias: string): number {
  const idx = ALIAS_PREFERENCE.indexOf(alias);
  return idx === -1 ? ALIAS_PREFERENCE.length : idx;
}

interface LitEntry {
  velocity: number;
  kind: "play" | "press";
  since: number;
}

export function Ep133Unit({ showWorkbenchControls = true }: { showWorkbenchControls?: boolean }) {
  const { messages, isBeginner } = useI18n();
  const [group, setGroup] = useState<GroupId>("A");
  const [volume, setVolume] = useState(82);
  const [fader, setFader] = useState(72);
  const [draggingCtrl, setDraggingCtrl] = useState<"volume" | "x" | "y" | "fader" | null>(null);
  const [shiftLatched, setShiftLatched] = useState(false);
  const [keysMode, setKeysMode] = useState(false);
  const [faderTargetIndex, setFaderTargetIndex] = useState(0);
  const [recordArmed, setRecordArmed] = useState(false);
  const [fxActive, setFxActive] = useState(false);
  const [inspectedControl, setInspectedControl] = useState<Ep133ControlId | null>(null);

  const kit = useStudioStore((s) => s.server?.kit);
  const connection = useStudioStore((s) => s.server?.connection);
  const hardware = Boolean(connection?.connected && !connection.simulated);
  const livePads = usePadsStore((s) => s.pads);
  const project = usePadsStore((s) => s.project);
  const deviceSelection = usePadsStore((s) => s.deviceSelection);
  const deviceTransport = useDeviceStore((s) => s.deviceTransport);
  const loadingPads = usePadsStore((s) => s.loading);
  const padReadFailed = usePadsStore((s) => s.statusError);
  const loadMap = usePadsStore((s) => s.loadMap);
  const browserSound = useStudioStore((s) => s.browserSound);
  const toggleBrowserSound = useStudioStore((s) => s.toggleBrowserSound);
  const loop = useStudioStore((s) => s.loop);
  const setLoop = useStudioStore((s) => s.setLoop);
  const pass = useStudioStore((s) => s.pass);
  const setView = useStudioStore((s) => s.setView);
  const playWhat = useStudioStore((s) => s.playWhat);
  const stopPlayback = useStudioStore((s) => s.stopPlayback);

  const bpm = useEditorStore((s) => s.model?.bpm ?? 96);
  const swing = useEditorStore((s) => s.model?.swing ?? 50);
  const grid = useEditorStore((s) => s.model?.grid ?? "1/16");
  const highlightedPad = useEditorStore((s) => s.highlightedPad);
  const setHighlightedPad = useEditorStore((s) => s.setHighlightedPad);
  const keyboardPads = useEditorStore((s) => s.keyboardPads);
  const toggleKeyboardPads = useEditorStore((s) => s.toggleKeyboardPads);
  const setBrush = useEditorStore((s) => s.setBrush);
  const stepTempo = useEditorStore((s) => s.stepTempo);
  const editModel = useEditorStore((s) => s.editModel);
  const auditionPad = useEditorStore((s) => s.auditionPad);
  const recordPadHit = useEditorStore((s) => s.recordPadHit);
  const savePattern = useEditorStore((s) => s.savePattern);

  const activeFaderTarget = FADER_TARGETS[faderTargetIndex] ?? FADER_TARGETS[0];

  const padLabels = useMemo(() => {
    const out: Record<string, string> = {};
    if (hardware) {
      for (const pad of Object.values(livePads)) {
        out[pad.pad] = devicePadLabel(pad, messages.device);
      }
      return out;
    }
    for (const pad of kit?.pads ?? []) {
      const ranked = [...pad.aliases].sort((a, b) => rankAlias(a) - rankAlias(b) || a.length - b.length);
      const top = ranked[0] ?? pad.project_1_sound;
      if (top) out[pad.pad] = top;
    }
    return out;
  }, [hardware, kit, livePads, messages.device]);

  const screenRef = useRef<Ep133ScreenHandle | null>(null);
  const groupRef = useRef<GroupId>(group);
  groupRef.current = group;
  const padLabelsRef = useRef(padLabels);
  padLabelsRef.current = padLabels;
  const lastDeviceSelectionRef = useRef<typeof deviceSelection>(null);

  useEffect(() => {
    void hardware;
    void livePads;
    screenRef.current?.setStatusText("");
  }, [hardware, livePads]);

  useEffect(() => {
    if (!hardware) {
      lastDeviceSelectionRef.current = null;
      return;
    }
    if (!deviceSelection || deviceSelection === lastDeviceSelectionRef.current) return;
    lastDeviceSelectionRef.current = deviceSelection;
    setGroup(deviceSelection.group);
    if (deviceSelection.pad) {
      const alias = padLabelsRef.current[deviceSelection.pad];
      screenRef.current?.setStatusText(`${deviceSelection.pad}${alias ? ` ${alias}` : ""}`);
    }
  }, [hardware, deviceSelection]);
  const flashTimerRef = useRef<number | null>(null);

  const padRefs = useRef<Partial<Record<PadKey, HTMLButtonElement | null>>>({});
  const padLedRefs = useRef<Partial<Record<PadKey, HTMLSpanElement | null>>>({});
  const groupLedRefs = useRef<Partial<Record<GroupId, HTMLSpanElement | null>>>({});
  const litRef = useRef<Map<string, LitEntry>>(new Map());
  const levelsRef = useRef<Record<GroupId, number>>({ A: 0, B: 0, C: 0, D: 0 });
  const dragOverrideRef = useRef<string | null>(null);
  const knobYTurnRef = useRef<number>(((swing - 50) / 25) * 240 - 120);

  const flashScreen = useCallback((display: string, status: string, holdMs = 700) => {
    dragOverrideRef.current = display;
    screenRef.current?.setDisplay(display);
    screenRef.current?.setStatusText(status);
    if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    flashTimerRef.current = window.setTimeout(() => {
      dragOverrideRef.current = null;
      flashTimerRef.current = null;
    }, holdMs);
  }, []);

  const refreshPadClasses = useCallback((activeGroup: GroupId) => {
    for (const row of PAD_ROWS) {
      for (const key of row) {
        const el = padRefs.current[key];
        const ledEl = padLedRefs.current[key];
        const st = litRef.current.get(`${activeGroup}${key}`);
        const isPlay = Boolean(st && st.kind === "play");
        const isPress = Boolean(st && st.kind === "press");
        if (el) {
          el.classList.toggle("lit", isPlay);
          el.classList.toggle("pressed", isPress);
          el.style.setProperty("--level", st ? (0.45 + (0.55 * st.velocity) / 127).toFixed(2) : "0");
        }
        if (ledEl) {
          ledEl.classList.toggle("on", isPlay);
          ledEl.classList.toggle("press", isPress);
        }
      }
    }
  }, []);

  useEffect(() => {
    refreshPadClasses(group);
  }, [group, refreshPadClasses]);

  useEffect(() => {
    const handleNote = (
      note: number,
      channel: number,
      velocity: number,
      on: boolean,
      kind: "play" | "press",
    ) => {
      const pad = noteToPad(note);
      if (!pad || (channel > 1 && kind === "play")) {
        if (on) {
          const name = noteName(note);
          knobYTurnRef.current = -120 + ((channel * 37 + name.length * 23) % 240);
          screenRef.current?.setStatusText(`ch${channel} ${name} · vel ${velocity}`);
          levelsRef.current.B = Math.max(levelsRef.current.B, velocity / 127);
        }
        return;
      }

      if (on) {
        litRef.current.set(pad.label, { velocity, kind, since: performance.now() });
        if (pad.group === groupRef.current) refreshPadClasses(groupRef.current);
        levelsRef.current[pad.group] = Math.max(levelsRef.current[pad.group], velocity / 127);

        screenRef.current?.blinkGroup(pad.group);
        const ledEl = groupLedRefs.current[pad.group];
        if (ledEl) {
          ledEl.classList.remove("blink");
          void ledEl.offsetWidth;
          ledEl.classList.add("blink");
        }
        const alias = padLabelsRef.current[pad.label];
        screenRef.current?.setStatusText(`${pad.label}${alias ? ` ${alias}` : ""} · vel ${velocity}`);
      } else {
        const prev = litRef.current.get(pad.label);
        const wait = prev ? Math.max(0, MIN_LIT_MS - (performance.now() - prev.since)) : 0;
        window.setTimeout(() => {
          if (litRef.current.get(pad.label) === prev) {
            litRef.current.delete(pad.label);
            if (pad.group === groupRef.current) refreshPadClasses(groupRef.current);
          }
        }, wait);
      }
    };

    const offNote = realtimeBus.onNote((ev) => handleNote(ev.note, ev.channel, ev.velocity, ev.on, "play"));
    const offDev = realtimeBus.onDeviceNote((ev) =>
      handleNote(ev.note, ev.channel, ev.velocity, ev.on, "press"),
    );
    return () => {
      offNote();
      offDev();
    };
  }, [refreshPadClasses]);

  useEffect(() => {
    let raf = 0;
    let lastTick = performance.now();

    const tick = () => {
      const now = performance.now();
      const fall = ((now - lastTick) / 1000) * METER_DECAY_PER_SECOND;
      lastTick = now;

      for (const g of GROUPS) {
        levelsRef.current[g] = Math.max(0, levelsRef.current[g] - fall);
      }
      screenRef.current?.setGroupLevels(levelsRef.current);

      if (dragOverrideRef.current !== null) {
        screenRef.current?.setDisplay(dragOverrideRef.current);
      } else {
        const activePass = useStudioStore.getState().pass;
        if (activePass) {
          const pos = computePlaybackPosition(activePass, Date.now());
          const stepInBeat = Math.min(
            4,
            (Math.floor((Date.now() / 1000 - activePass.started_at) * (pos.bpm / 60) * 4) % 4) + 1,
          );
          screenRef.current?.setDisplay(`${pos.bar}.${pos.beat}.${Math.max(1, stepInBeat)}`);
        } else {
          const conn = useStudioStore.getState().server?.connection;
          const isHardware = Boolean(conn?.connected && !conn.simulated);
          if (isHardware) {
            const dt = useDeviceStore.getState().deviceTransport;
            if (dt?.bpm != null) {
              screenRef.current?.setDisplay(String(Math.round(dt.bpm)));
            } else {
              const proj = usePadsStore.getState().project;
              screenRef.current?.setDisplay(proj !== null ? `P.${String(proj).padStart(2, "0")}` : "---");
            }
          } else {
            const fallbackBpm = useEditorStore.getState().model?.bpm;
            screenRef.current?.setDisplay(fallbackBpm ? String(Math.round(fallbackBpm)) : "1.1.1");
          }
        }
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const triggerPad = useCallback(
    (fullLabel: string) => {
      const midi = padToNote(fullLabel);
      litRef.current.set(fullLabel, { velocity: 108, kind: "play", since: performance.now() });
      refreshPadClasses(groupRef.current);
      if (midi >= 0) {
        levelsRef.current[groupRef.current] = Math.max(levelsRef.current[groupRef.current], 0.85);
        const alias = padLabelsRef.current[fullLabel];
        screenRef.current?.setStatusText(
          `${fullLabel}${alias ? ` ${alias}` : ""} · ${noteName(midi)} (${midi})`,
        );
      }
      window.setTimeout(() => {
        const cur = litRef.current.get(fullLabel);
        if (cur && performance.now() - cur.since >= MIN_LIT_MS) {
          litRef.current.delete(fullLabel);
          refreshPadClasses(groupRef.current);
        }
      }, MIN_LIT_MS + 15);

      void auditionPad(fullLabel);
      if (recordArmed) {
        recordPadHit(fullLabel);
      }
    },
    [auditionPad, recordArmed, recordPadHit, refreshPadClasses],
  );

  useEffect(() => {
    if (!keyboardPads) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableEventTarget(event.target)) return;
      const padKey = PAD_KEY_BY_EVENT_KEY[event.key.toLowerCase()];
      if (!padKey) return;
      event.preventDefault();
      triggerPad(`${groupRef.current}${padKey}`);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [keyboardPads, triggerPad]);

  const beginVerticalDrag = (
    ctrl: "volume" | "x" | "y" | "fader",
    startY: number,
    startVal: number,
    min: number,
    max: number,
    pixelsPerUnit: number,
    onChange: (next: number) => void,
    formatReadout: (val: number) => string,
  ) => {
    setDraggingCtrl(ctrl);
    if (showWorkbenchControls) {
      setInspectedControl(
        ctrl === "x" ? "knobX" : ctrl === "y" ? "knobY" : ctrl === "fader" ? "faderSlider" : "volume",
      );
    }
    dragOverrideRef.current = formatReadout(startVal);
    screenRef.current?.setDisplay(dragOverrideRef.current);

    const onMove = (ev: PointerEvent) => {
      const delta = Math.round((startY - ev.clientY) / pixelsPerUnit);
      const next = Math.max(min, Math.min(max, startVal + delta));
      onChange(next);
      dragOverrideRef.current = formatReadout(next);
      screenRef.current?.setDisplay(dragOverrideRef.current);
    };

    const onEnd = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      setDraggingCtrl(null);
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
      flashTimerRef.current = window.setTimeout(() => {
        dragOverrideRef.current = null;
        flashTimerRef.current = null;
      }, 450);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  };

  const inspectControl = (id: Ep133ControlId) => {
    if (showWorkbenchControls) setInspectedControl(id);
  };

  const inspectHandlers = (id: Ep133ControlId) => ({
    onMouseEnter: () => inspectControl(id),
    onFocus: () => inspectControl(id),
  });

  const workbenchPlaying = Boolean(pass);
  const devicePlaying = Boolean(hardware && deviceTransport?.playing);
  const deviceBpm = hardware ? (deviceTransport?.bpm ?? null) : null;
  const playing = workbenchPlaying;
  const connectedUsb = Boolean(connection?.connected && !connection.simulated);
  const volTurn = ((volume / 100) * 270 - 135).toFixed(1);
  const xTurn = (((bpm - 40) / 200) * 270 - 135).toFixed(1);
  const yTurn = (draggingCtrl === "y" ? ((swing - 50) / 25) * 270 - 135 : knobYTurnRef.current).toFixed(1);

  const inspectedDoc = inspectedControl ? messages.ep133.controls[inspectedControl] : null;

  return (
    <div className="space-y-2">
      <section
        className="ko ko-studio-panel"
        aria-label="Teenage Engineering EP-133 K.O. II interactive unit"
        onMouseLeave={() => {
          setInspectedControl(null);
          setHighlightedPad(null);
        }}
      >
        {/* Top I/O port edge matching real EP-133 rear rim */}
        <div className="ko-io-rim" aria-hidden="true">
          <span className="ko-io-tab out">OUTPUT</span>
          <span className="ko-io-tab in">INPUT</span>
          <span className="ko-io-tab dark sync">SYNC</span>
          <span className="ko-io-tab dark midi">MIDI</span>
          <span className="ko-io-tab usb">USB</span>
          <span className="ko-io-tab pwr">
            POWER
            <i className="ko-power-nub" />
          </span>
        </div>

        {/* Upper aluminum faceplate + speaker matrix */}
        <div className="ko-plate">
          <div className="ko-plate-left">
            <div className="ko-title-block">
              <span className="ko-title-koii">K.O. II</span>
              <span className="ko-title-jp">サンプラー</span>
            </div>
            <div className="ko-title-spec">128 MB SAMPLER COMPOSER</div>
          </div>

          <div className="ko-grille" aria-hidden="true" />
        </div>

        {/* Edge-to-edge glossy Super Segment hybrid screen */}
        <Ep133Screen
          ref={screenRef}
          activeGroup={group}
          playing={workbenchPlaying || devicePlaying}
          loop={hardware ? workbenchPlaying && loop : loop}
          connected={Boolean(connection?.connected)}
          browserSound={browserSound}
          activeMode={
            draggingCtrl === "x"
              ? "tempo"
              : hardware
                ? workbenchPlaying
                  ? "main"
                  : deviceBpm !== null
                    ? "tempo"
                    : null
                : "main"
          }
          bpmActive={
            draggingCtrl === "x" || (hardware ? deviceBpm !== null || workbenchPlaying : workbenchPlaying)
          }
          swingActive={hardware ? draggingCtrl === "y" : draggingCtrl === "y" || swing > 50}
          faderActive={draggingCtrl === "fader"}
          dialXActive={draggingCtrl === "x"}
          dialYActive={draggingCtrl === "y"}
          keysActive={keysMode}
          recordActive={recordArmed}
          fxActive={fxActive}
          shiftActive={shiftLatched}
        />

        {/* 7-column molded lower control deck */}
        <div className={`ko-deck${shiftLatched ? " shift-on" : ""}`}>
          {/* Silkscreen bracket lines */}
          <div className="ko-bracket-tempo" aria-hidden="true">
            <span>BPM</span>
            <i />
            <span>METRONOME</span>
          </div>
          <div className="ko-bracket-gain" aria-hidden="true">
            <span>GAIN</span>
          </div>
          <div className="ko-bracket-swing" aria-hidden="true">
            <span>SWING</span>
          </div>

          {/* Row 1: VOLUME, dual mode keys (SOUND/EDIT, MAIN/COMMIT, TEMPO/LOOP), X knob, Y knob */}
          <div className="ko-knob-cell" style={{ gridColumn: 1, gridRow: 1 }}>
            <span className="ko-silk-top">VOLUME</span>
            <button
              type="button"
              aria-label="Master Volume"
              title={`Volume ${volume}% (drag vertically)`}
              className="ko-knob-3d white"
              style={{ "--turn": `${volTurn}deg` } as React.CSSProperties}
              {...inspectHandlers("volume")}
              onPointerDown={(ev) => {
                ev.preventDefault();
                beginVerticalDrag("volume", ev.clientY, volume, 0, 100, 2, setVolume, (v) => String(v));
              }}
            >
              <span className="ko-knob-collar" />
              <span className="ko-knob-shaft" />
            </button>
          </div>

          <button
            type="button"
            aria-label="Sound / Edit"
            title={messages.ep133.controls.sound.title}
            className="ko-dual btn"
            style={{ gridColumn: 2, gridRow: 1 }}
            {...inspectHandlers("sound")}
            onClick={() => {
              if (shiftLatched) {
                setShiftLatched(false);
                useDesignerStore.getState().setTab("design");
                flashScreen("Edt", "sound designer");
              } else {
                flashScreen("Snd", "sounds view");
              }
              setView("sounds");
            }}
          >
            <span className="ko-dual-top dark">SOUND</span>
            <span className="ko-dual-bot white">EDIT</span>
          </button>

          <button
            type="button"
            aria-label="Main / Commit"
            title={messages.ep133.controls.main.title}
            className="ko-dual btn"
            style={{ gridColumn: 3, gridRow: 1 }}
            {...inspectHandlers("main")}
            onClick={() => {
              if (shiftLatched) {
                setShiftLatched(false);
                void savePattern();
                flashScreen("Cmt", "commit pattern");
              } else {
                setView("beat");
                flashScreen("1.1", "main mode");
              }
            }}
          >
            <span className="ko-dual-top dark">MAIN</span>
            <span className="ko-dual-bot orange">COMMIT</span>
          </button>

          <button
            type="button"
            aria-label="Toggle pattern loop"
            aria-pressed={loop}
            title="Tempo / Toggle Loop"
            className="ko-dual btn"
            style={{ gridColumn: 4, gridRow: 1 }}
            {...inspectHandlers("tempo")}
            onClick={() => setLoop(!loop)}
          >
            <span className="ko-dual-top dark">TEMPO</span>
            <span className={`ko-dual-bot grey${loop ? " active" : ""}`}>LOOP</span>
          </button>

          <div className="ko-knob-cell" style={{ gridColumn: 6, gridRow: 1 }}>
            <span className="ko-silk-spacer" aria-hidden="true" />
            <button
              type="button"
              aria-label="Knob X: BPM"
              title={`BPM ${Math.round(bpm)} (drag vertically)`}
              className="ko-knob-3d orange"
              style={{ "--turn": `${xTurn}deg` } as React.CSSProperties}
              {...inspectHandlers("knobX")}
              onPointerDown={(ev) => {
                ev.preventDefault();
                beginVerticalDrag(
                  "x",
                  ev.clientY,
                  Math.round(bpm),
                  40,
                  240,
                  2,
                  (nextBpm) =>
                    editModel((draft) => {
                      if (draft.bpm === nextBpm) return false;
                      draft.bpm = nextBpm;
                    }),
                  (v) => String(v),
                );
              }}
            >
              <span className="ko-knob-collar" />
              <span className="ko-knob-shaft" />
            </button>
            <span className="ko-badge orange">X</span>
          </div>

          <div className="ko-knob-cell" style={{ gridColumn: 7, gridRow: 1 }}>
            <span className="ko-silk-spacer" aria-hidden="true" />
            <button
              type="button"
              aria-label="Knob Y: Swing"
              title={`Swing ${swing}% (drag vertically)`}
              className="ko-knob-3d dark"
              style={{ "--turn": `${yTurn}deg` } as React.CSSProperties}
              {...inspectHandlers("knobY")}
              onPointerDown={(ev) => {
                ev.preventDefault();
                beginVerticalDrag(
                  "y",
                  ev.clientY,
                  Math.round(swing),
                  50,
                  75,
                  4,
                  (nextSwing) => {
                    knobYTurnRef.current = ((nextSwing - 50) / 25) * 270 - 135;
                    editModel((draft) => {
                      if (draft.swing === nextSwing) return false;
                      draft.swing = nextSwing;
                    });
                  },
                  (v) => String(v),
                );
              }}
            >
              <span className="ko-knob-collar" />
              <span className="ko-knob-shaft" />
            </button>
            <span className="ko-badge dark">Y</span>
          </div>

          {/* Pad Rows + Group Column + Row Parameter Legends + Recessed SMD LEDs */}
          {PAD_ROWS.map((rowKeys, rowIdx) => {
            const labelRow = 2 + rowIdx * 2;
            const keyRow = labelRow + 1;
            const rowGroup = GROUPS[rowIdx] ?? "A";
            const legends = ROW_LABELS[rowIdx] ?? ["", "", ""];
            const groupLinked = Boolean(highlightedPad?.startsWith(rowGroup) && group !== rowGroup);

            return (
              <div key={rowGroup} className="contents">
                <div className="ko-silk-row" style={{ gridColumn: 2, gridRow: labelRow }}>
                  <span
                    ref={(el) => {
                      groupLedRefs.current[rowGroup] = el;
                    }}
                    className={`ko-smd-led${group === rowGroup ? " on" : ""}`}
                  />
                </div>

                {legends.map((legend, colIdx) => {
                  const keyForLegend = rowKeys[colIdx];
                  const isFaderTarget = activeFaderTarget.legend === legend;
                  return (
                    <div
                      key={`${rowGroup}-${legend}`}
                      className={`ko-silk-row${isFaderTarget ? " fader-target" : ""}`}
                      style={{ gridColumn: 3 + colIdx, gridRow: labelRow }}
                    >
                      <span
                        ref={(el) => {
                          if (keyForLegend) padLedRefs.current[keyForLegend] = el;
                        }}
                        className="ko-smd-led"
                      />
                      <span>{legend}</span>
                    </div>
                  );
                })}

                <button
                  type="button"
                  aria-label={`Select group ${rowGroup}`}
                  aria-pressed={group === rowGroup}
                  title={`Show group ${rowGroup} on the pads (notes ${GROUP_BASE[rowGroup]}–${GROUP_BASE[rowGroup] + 11})`}
                  className={`ko-key-group${group === rowGroup ? " active" : ""}${groupLinked ? " group-linked" : ""}`}
                  style={{ gridColumn: 2, gridRow: keyRow }}
                  {...inspectHandlers("group")}
                  onClick={() => setGroup(rowGroup)}
                >
                  <span className="ko-key-group-letter">{rowGroup}</span>
                  <svg
                    className="ko-key-group-icon"
                    viewBox="0 0 12 12"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="0.95"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d={GROUP_GLYPHS[rowGroup]} />
                  </svg>
                </button>

                {rowKeys.map((key, colIdx) => {
                  const fullLabel = `${group}${key}`;
                  const alias = padLabels[fullLabel] ?? (hardware ? messages.device.padUnread : "");
                  const midi = padToNote(fullLabel);
                  const musicalNote = midi >= 0 ? noteName(midi) : "";
                  const subLabel = keysMode ? `${musicalNote}${alias ? ` · ${alias}` : ""}` : alias;
                  const kbdKey = KBD_BY_PAD_KEY[key];
                  const isLinked = highlightedPad === fullLabel;
                  const isDeviceSelected = Boolean(hardware && deviceSelection?.pad === fullLabel);

                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        padRefs.current[key] = el;
                      }}
                      type="button"
                      aria-label={`Pad ${fullLabel}${alias ? ` (${alias})` : ""}, MIDI ${midi}`}
                      title={`${fullLabel} · note ${midi}${alias ? ` · ${alias}` : ""}`}
                      className={`ko-key-pad${isLinked ? " linked" : ""}${isDeviceSelected ? " device-selected" : ""}`}
                      style={{ gridColumn: 3 + colIdx, gridRow: keyRow }}
                      onMouseEnter={() => {
                        inspectControl("pad");
                        setHighlightedPad(fullLabel);
                      }}
                      onMouseLeave={() => {
                        if (highlightedPad === fullLabel) setHighlightedPad(null);
                      }}
                      onFocus={() => inspectControl("pad")}
                      onPointerDown={(ev) => {
                        ev.preventDefault();
                        triggerPad(fullLabel);
                      }}
                      onClick={(ev) => {
                        if (ev.detail === 0) triggerPad(fullLabel);
                      }}
                    >
                      {keyboardPads ? (
                        <span className="ko-pad-kbd" aria-hidden="true">
                          {kbdKey}
                        </span>
                      ) : null}
                      <span className={key === "Enter" ? "ko-key-pad-num enter" : "ko-key-pad-num"}>
                        {keysMode ? musicalNote : key === "Enter" ? "ENTER" : key}
                      </span>
                      <span className="ko-key-pad-alias">{subLabel}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}

          {/* Left column: KEYS, FADER, vertical slider, SHIFT */}
          <button
            type="button"
            aria-label="Keys chromatic mode"
            aria-pressed={keysMode}
            title={messages.ep133.controls.keys.title}
            className={`ko-cap-flat btn dark${keysMode ? " active" : ""}`}
            style={{ gridColumn: 1, gridRow: 3 }}
            {...inspectHandlers("keys")}
            onClick={() => {
              setKeysMode((prev) => {
                const next = !prev;
                flashScreen(next ? "C-b" : "PAd", next ? "keys mode" : "pad mode");
                return next;
              });
            }}
          >
            KEYS
          </button>

          <button
            type="button"
            aria-label="Fader target"
            title={messages.ep133.controls.fader.title}
            className="ko-cap-flat btn dark ko-fader-target"
            style={{ gridColumn: 1, gridRow: 5 }}
            {...inspectHandlers("fader")}
            onClick={() => {
              const nextIdx = (faderTargetIndex + 1) % FADER_TARGETS.length;
              const nextTarget = FADER_TARGETS[nextIdx] ?? FADER_TARGETS[0];
              setFaderTargetIndex(nextIdx);
              flashScreen(nextTarget.code, `fader → ${nextTarget.legend}`);
            }}
          >
            FADER
          </button>

          <div
            className="ko-fader-well"
            style={{ gridColumn: 1, gridRow: "5 / 9" }}
            role="slider"
            tabIndex={0}
            aria-label="Group Fader"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={fader}
            title={`${activeFaderTarget.legend} ${fader}% (drag vertically)`}
            {...inspectHandlers("faderSlider")}
            onPointerDown={(ev) => {
              ev.preventDefault();
              beginVerticalDrag("fader", ev.clientY, fader, 0, 100, 1.2, setFader, (v) => String(v));
            }}
            onKeyDown={(ev) => {
              if (ev.key === "ArrowUp") setFader((v) => Math.min(100, v + 5));
              if (ev.key === "ArrowDown") setFader((v) => Math.max(0, v - 5));
            }}
          >
            <div className="ko-fader-track" />
            <div className="ko-fader-cap-3d" style={{ top: `${Math.round((1 - fader / 100) * 76 + 12)}%` }} />
          </div>

          <button
            type="button"
            aria-label="Shift modifier"
            aria-pressed={shiftLatched}
            title={messages.ep133.controls.shift.title}
            className={`ko-cap-flat btn light${shiftLatched ? " active" : ""}`}
            style={{ gridColumn: 1, gridRow: 9 }}
            {...inspectHandlers("shift")}
            onClick={() => {
              setShiftLatched((prev) => {
                const next = !prev;
                if (next) flashScreen("SHF", "shift latched", 900);
                return next;
              });
            }}
          >
            SHIFT
          </button>

          {/* Right function & transport columns */}
          <button
            type="button"
            aria-label="Sample / Chop"
            title={messages.ep133.controls.sample.title}
            className="ko-dual btn"
            style={{ gridColumn: 6, gridRow: 3 }}
            {...inspectHandlers("sample")}
            onClick={() => {
              setShiftLatched(false);
              useDesignerStore.getState().setTab("sample");
              setView("sounds");
            }}
          >
            <span className="ko-dual-top orange">SAMPLE</span>
            <span className="ko-dual-bot white">CHOP</span>
          </button>

          <button
            type="button"
            aria-label="Timing / Correct"
            title={messages.ep133.controls.timing.title}
            className="ko-dual btn"
            style={{ gridColumn: 7, gridRow: 3 }}
            {...inspectHandlers("timing")}
            onClick={() => {
              const curIdx = GRID_CYCLE.indexOf(grid as (typeof GRID_CYCLE)[number]);
              const nextGrid = GRID_CYCLE[(curIdx + 1) % GRID_CYCLE.length] ?? "1/16";
              editModel((draft) => {
                draft.grid = nextGrid;
              });
              flashScreen(nextGrid.replace("1/", ""), `timing ${nextGrid}`);
            }}
          >
            <span className="ko-dual-top dark">TIMING</span>
            <span className="ko-dual-bot white">CORRECT</span>
          </button>

          <button
            type="button"
            aria-label="FX / Output"
            title={messages.ep133.controls.fx.title}
            className="ko-dual btn"
            style={{ gridColumn: 6, gridRow: 5 }}
            {...inspectHandlers("fx")}
            onClick={() => {
              if (shiftLatched) {
                setShiftLatched(false);
                toggleBrowserSound();
                flashScreen("oUt", "browser audio toggled");
              } else {
                setFxActive((prev) => {
                  const next = !prev;
                  flashScreen(next ? "F-1" : "oFF", next ? "fx send active" : "fx bypass");
                  return next;
                });
              }
            }}
          >
            <span className="ko-dual-top dark">FX</span>
            <span className="ko-dual-bot white">OUTPUT</span>
          </button>

          <button
            type="button"
            aria-label="Erase / System"
            title={messages.ep133.controls.erase.title}
            className="ko-dual btn"
            style={{ gridColumn: 7, gridRow: 5 }}
            {...inspectHandlers("erase")}
            onClick={() => {
              if (shiftLatched) {
                setShiftLatched(false);
                setView("device");
              } else {
                setBrush(".");
                flashScreen("Ers", "erase brush (.)");
              }
            }}
          >
            <span className="ko-dual-top light">ERASE</span>
            <span className="ko-dual-bot white">SYSTEM</span>
          </button>

          <button
            type="button"
            aria-label="Tempo minus 1"
            title="Tempo −1"
            className="ko-key-sq light"
            style={{ gridColumn: 6, gridRow: 7 }}
            {...inspectHandlers("minus")}
            onClick={() => {
              stepTempo(-1);
              flashScreen(String(Math.max(40, Math.round(bpm - 1))), "bpm -1", 400);
            }}
          >
            −
          </button>

          <button
            type="button"
            aria-label="Tempo plus 1"
            title="Tempo +1"
            className="ko-key-sq light"
            style={{ gridColumn: 7, gridRow: 7 }}
            {...inspectHandlers("plus")}
            onClick={() => {
              stepTempo(1);
              flashScreen(String(Math.min(240, Math.round(bpm + 1))), "bpm +1", 400);
            }}
          >
            +
          </button>

          <div className="ko-silk-row center" style={{ gridColumn: 6, gridRow: 8 }}>
            <span className={`ko-smd-led${recordArmed ? " on" : ""}`} />
            <span className={`ko-smd-led${playing ? " on" : ""}`} />
          </div>

          <button
            type="button"
            aria-label="Record step arm"
            aria-pressed={recordArmed}
            title={messages.ep133.controls.record.title}
            className={`ko-key-sq btn orange${recordArmed ? " rec-armed" : ""}`}
            style={{ gridColumn: 6, gridRow: 9 }}
            {...inspectHandlers("record")}
            onClick={() => {
              setRecordArmed((prev) => {
                const next = !prev;
                flashScreen(next ? "rEc" : "oFF", next ? "step record armed" : "record disarmed");
                return next;
              });
            }}
          >
            RECORD
          </button>

          <button
            type="button"
            aria-label={playing ? "Stop playback" : "Play pattern"}
            title="Play or stop pattern (Space)"
            className={`ko-key-sq grey${playing ? " on" : ""}`}
            style={{ gridColumn: 7, gridRow: 9 }}
            {...inspectHandlers("play")}
            onClick={() => {
              if (playing) void stopPlayback();
              else void playWhat("pattern");
            }}
          >
            PLAY
          </button>
        </div>
      </section>

      {showWorkbenchControls ? (
        <div className="space-y-2" data-slot="ep133-workbench">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-0.5 font-mono text-[10px] text-te-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className={`ko-conn-chip${connectedUsb ? " live" : ""}`}>
                {connectedUsb ? connection?.port || "USB MIDI" : "SIM"}
              </span>
              {hardware
                ? deviceBpm !== null
                  ? `${messages.ep133.hardwareClock} · ${Math.round(deviceBpm)} BPM`
                  : messages.ep133.hardwareSynced
                : messages.ep133.localControls}
            </span>
            {hardware ? (
              <span className="inline-flex items-center gap-1.5">
                <span role="status">
                  {padReadFailed ? messages.device.padReadFailed : messages.device.padSnapshot}
                  {project !== null && !padReadFailed ? ` · P${project}` : ""}
                </span>
                <PlainButton
                  type="button"
                  disabled={loadingPads}
                  className="rounded-[2px] border border-te-ink/35 px-1 py-0.5 text-te-ink disabled:opacity-60"
                  onClick={() => void loadMap()}
                >
                  {loadingPads ? messages.device.reading : messages.device.readEp133}
                </PlainButton>
              </span>
            ) : (
              <span>{messages.device.padAliases}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 px-0.5 font-mono text-[10px] text-te-muted">
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-2.5 rounded-[2px] border border-te-ink bg-te-orange" />
              {messages.ep133.sentHit}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-2.5 rounded-[2px] border border-te-ink bg-te-screen-blue" />
              {messages.ep133.devicePad}
            </span>
            {shiftLatched ? (
              <span className="rounded-[2px] bg-te-orange px-1 py-0.5 text-[9px] font-bold text-te-ink">
                {messages.ep133.shiftBadge}
              </span>
            ) : null}
            {keysMode ? (
              <span className="rounded-[2px] border border-te-ink bg-paper-2 px-1 py-0.5 text-[9px] font-bold text-te-ink">
                {messages.ep133.keysBadge}
              </span>
            ) : null}
            {recordArmed ? (
              <span className="rounded-[2px] bg-te-red px-1 py-0.5 text-[9px] font-bold text-paper">
                {messages.ep133.recordBadge}
              </span>
            ) : null}
            {faderTargetIndex > 0 || draggingCtrl === "fader" ? (
              <span className="rounded-[2px] border border-te-ink/35 bg-paper px-1 py-0.5 text-[9px] font-semibold text-te-ink-2">
                {messages.ep133.faderPrefix}: {activeFaderTarget.legend}
              </span>
            ) : null}

            <button
              type="button"
              aria-label={messages.ep133.kbdPadsAria}
              aria-pressed={keyboardPads}
              onClick={() => toggleKeyboardPads()}
              className={`ml-auto inline-flex items-center gap-1 rounded-[2px] border px-1.5 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                keyboardPads
                  ? "border-te-ink bg-te-orange text-te-ink"
                  : "border-te-ink/40 bg-paper text-te-ink-2 hover:border-te-ink hover:text-te-ink"
              }`}
            >
              <KeyboardIcon className="size-3" aria-hidden="true" />
              {keyboardPads ? messages.ep133.kbdPadsOn : messages.ep133.kbdPads}
            </button>
          </div>

          {isBeginner && inspectedDoc ? (
            <div
              data-slot="ep133-inspector"
              className="rounded-[3px] border-[1.5px] border-te-ink/45 bg-paper-2/85 px-2.5 py-2 text-[11px] leading-snug"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-te-orange">
                  {messages.ep133.inspectorLabel}
                </span>
                <span className="font-mono text-[11px] font-bold text-te-ink">{inspectedDoc.title}</span>
              </div>
              <div className="mt-1 space-y-1 text-te-ink-2">
                <p className="m-0">{inspectedDoc.body}</p>
                {inspectedDoc.studio ? (
                  <p className="m-0 text-[10px] text-te-ink">
                    <strong className="font-mono">{messages.ep133.studioActionLabel}: </strong>
                    {inspectedDoc.studio}
                  </p>
                ) : null}
                {inspectedDoc.combo ? (
                  <p className="m-0 font-mono text-[10px] text-te-muted">
                    <strong>{messages.ep133.comboLabel}: </strong>
                    {inspectedDoc.combo}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
