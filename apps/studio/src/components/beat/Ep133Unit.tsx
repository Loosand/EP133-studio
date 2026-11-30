import {
  GROUPS,
  type GroupId,
  noteName,
  noteToPad,
  PAD_ROWS,
  type PadKey,
  padToNote,
} from "@ep133/core/device";
import type { Ep133ScreenHandle } from "@ep133/hardware/screen";
import type {
  ControlHighlight,
  HardwareControlId,
  ScreenPreviewOverlay,
} from "@ep133/hardware/tutorial-types";
import { Ep133HardwareUnit, type Ep133PadDescriptor, FADER_PARAMS } from "@ep133/hardware/unit";
import { PlainButton } from "@ep133/ui/button";
import { Toggle } from "@ep133/ui/toggle";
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
const GRID_CYCLE = ["1/1", "1/2", "1/4", "1/8", "1/8T", "1/16", "1/16T", "1/32"] as const;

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

export interface Ep133UnitProps {
  showWorkbenchControls?: boolean;
  tutorialMode?: boolean;
  tutorialHighlights?: readonly ControlHighlight[];
  tutorialScreenPreview?: ScreenPreviewOverlay | null;
  reverseLookupActive?: boolean;
  onTutorialControlClick?: (controlId: HardwareControlId) => void;
}

export function Ep133Unit({
  showWorkbenchControls = true,
  tutorialMode = false,
  tutorialHighlights,
  tutorialScreenPreview = null,
  reverseLookupActive = false,
  onTutorialControlClick,
}: Ep133UnitProps) {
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

  const activeFaderTarget = FADER_PARAMS[faderTargetIndex] ?? FADER_PARAMS[0];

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
  const flashTimerRef = useRef<number | null>(null);

  const padRefs = useRef<Partial<Record<PadKey, HTMLButtonElement | null>>>({});
  const padLedRefs = useRef<Partial<Record<PadKey, HTMLSpanElement | null>>>({});
  const groupLedRefs = useRef<Partial<Record<GroupId, HTMLSpanElement | null>>>({});
  const litRef = useRef<Map<string, LitEntry>>(new Map());
  const levelsRef = useRef<Record<GroupId, number>>({ A: 0, B: 0, C: 0, D: 0 });
  const dragOverrideRef = useRef<string | null>(null);
  const knobYTurnRef = useRef<number>(((swing - 50) / 25) * 240 - 120);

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
      const effectivePpu = ev.shiftKey ? pixelsPerUnit * 3 : pixelsPerUnit;
      const delta = Math.round((startY - ev.clientY) / effectivePpu);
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

  const pads: Ep133PadDescriptor[] = useMemo(() => {
    const out: Ep133PadDescriptor[] = [];
    for (const row of PAD_ROWS) {
      for (const key of row) {
        const fullLabel = `${group}${key}`;
        out.push({
          key,
          fullLabel,
          alias: padLabels[fullLabel] ?? (hardware ? messages.device.padUnread : ""),
          midi: padToNote(fullLabel),
          linked: highlightedPad === fullLabel,
          deviceSelected: Boolean(hardware && deviceSelection?.pad === fullLabel),
        });
      }
    }
    return out;
  }, [deviceSelection?.pad, group, hardware, highlightedPad, messages.device.padUnread, padLabels]);

  const workbenchPlaying = Boolean(pass);
  const devicePlaying = Boolean(hardware && deviceTransport?.playing);
  const deviceBpm = hardware ? (deviceTransport?.bpm ?? null) : null;
  const playing = workbenchPlaying;
  const connectedUsb = Boolean(connection?.connected && !connection.simulated);
  const yTurn = draggingCtrl === "y" ? ((swing - 50) / 25) * 270 - 135 : knobYTurnRef.current;

  const inspectedDoc = inspectedControl ? messages.ep133.controls[inspectedControl] : null;

  return (
    <div className="space-y-2 pt-2.5">
      <Ep133HardwareUnit
        group={group}
        bpm={bpm}
        swing={swing}
        volume={volume}
        fader={fader}
        faderTargetLegend={activeFaderTarget.legend}
        knobYTurn={yTurn}
        loop={loop}
        playing={playing}
        recordArmed={recordArmed}
        shiftLatched={shiftLatched}
        keysMode={keysMode}
        fxActive={fxActive}
        keyboardPads={keyboardPads}
        highlightedPad={highlightedPad}
        pads={pads}
        screenRef={screenRef}
        padRefs={padRefs}
        padLedRefs={padLedRefs}
        groupLedRefs={groupLedRefs}
        screen={{
          activeGroup: group,
          playing: workbenchPlaying || devicePlaying,
          loop: hardware ? workbenchPlaying && loop : loop,
          connected: Boolean(connection?.connected),
          browserSound,
          activeMode:
            draggingCtrl === "x"
              ? "tempo"
              : hardware
                ? workbenchPlaying
                  ? "main"
                  : deviceBpm !== null
                    ? "tempo"
                    : null
                : "main",
          bpmActive:
            draggingCtrl === "x" || (hardware ? deviceBpm !== null || workbenchPlaying : workbenchPlaying),
          swingActive: hardware ? draggingCtrl === "y" : draggingCtrl === "y" || swing > 50,
          faderActive: draggingCtrl === "fader",
          dialXActive: draggingCtrl === "x",
          dialYActive: draggingCtrl === "y",
          keysActive: keysMode,
          recordActive: recordArmed,
          fxActive,
          shiftActive: shiftLatched,
          previewOverlay: tutorialScreenPreview,
        }}
        tutorialHighlights={tutorialHighlights}
        reverseLookupActive={reverseLookupActive}
        onTutorialControlClick={onTutorialControlClick}
        controlTitles={{
          sound: messages.ep133.controls.sound.title,
          main: messages.ep133.controls.main.title,
          keys: messages.ep133.controls.keys.title,
          fader: messages.ep133.controls.fader.title,
          shift: messages.ep133.controls.shift.title,
          sample: messages.ep133.controls.sample.title,
          timing: messages.ep133.controls.timing.title,
          fx: messages.ep133.controls.fx.title,
          erase: messages.ep133.controls.erase.title,
          record: messages.ep133.controls.record.title,
        }}
        onInspectControl={(ctrl) => {
          if (showWorkbenchControls && ctrl) setInspectedControl(ctrl);
        }}
        onHighlightPad={setHighlightedPad}
        onUnitMouseLeave={() => {
          setInspectedControl(null);
          setHighlightedPad(null);
        }}
        onSelectGroup={setGroup}
        onPadPointerDown={triggerPad}
        onPadKeyboardClick={triggerPad}
        onVolumePointerDown={(ev) => {
          ev.preventDefault();
          beginVerticalDrag("volume", ev.clientY, volume, 0, 100, 2, setVolume, (v) => String(v));
        }}
        onKnobXPointerDown={(ev) => {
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
        onKnobYPointerDown={(ev) => {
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
        onFaderPointerDown={(ev) => {
          ev.preventDefault();
          beginVerticalDrag("fader", ev.clientY, fader, 0, 100, 1.2, setFader, (v) => String(v));
        }}
        onFaderStep={(delta) => setFader((v) => Math.max(0, Math.min(100, v + delta)))}
        onSoundClick={() => {
          if (shiftLatched) {
            setShiftLatched(false);
            if (!tutorialMode) useDesignerStore.getState().setTab("design");
            flashScreen("Edt", "sound designer");
          } else {
            flashScreen("Snd", "sounds view");
          }
          if (!tutorialMode) setView("sounds");
        }}
        onMainClick={() => {
          if (shiftLatched) {
            setShiftLatched(false);
            if (!tutorialMode) void savePattern();
            flashScreen("Cmt", "commit pattern");
          } else {
            if (!tutorialMode) setView("beat");
            flashScreen("1.1", "main mode");
          }
        }}
        onTempoClick={() => setLoop(!loop)}
        onKeysClick={() => {
          setKeysMode((prev) => {
            const next = !prev;
            flashScreen(next ? "C-b" : "PAd", next ? "keys mode" : "pad mode");
            return next;
          });
        }}
        onFaderTargetClick={() => {
          const nextIdx = (faderTargetIndex + 1) % FADER_PARAMS.length;
          const nextTarget = FADER_PARAMS[nextIdx] ?? FADER_PARAMS[0];
          setFaderTargetIndex(nextIdx);
          flashScreen(nextTarget.code, `fader → ${nextTarget.legend}`);
        }}
        onShiftClick={() => {
          setShiftLatched((prev) => {
            const next = !prev;
            if (next) flashScreen("SHF", "shift latched", 900);
            return next;
          });
        }}
        onSampleClick={() => {
          setShiftLatched(false);
          if (!tutorialMode) {
            useDesignerStore.getState().setTab("sample");
            setView("sounds");
          } else {
            flashScreen("SMP", "sample mode");
          }
        }}
        onTimingClick={() => {
          const curIdx = GRID_CYCLE.indexOf(grid as (typeof GRID_CYCLE)[number]);
          const nextGrid = GRID_CYCLE[(curIdx + 1) % GRID_CYCLE.length] ?? "1/16";
          editModel((draft) => {
            draft.grid = nextGrid;
          });
          flashScreen(nextGrid.replace("1/", ""), `timing ${nextGrid}`);
        }}
        onFxClick={() => {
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
        onEraseClick={() => {
          if (shiftLatched) {
            setShiftLatched(false);
            if (!tutorialMode) setView("device");
            else flashScreen("SYS", "system mode");
          } else {
            setBrush(".");
            flashScreen("Ers", "erase brush (.)");
          }
        }}
        onMinusClick={() => {
          stepTempo(-1);
          flashScreen(String(Math.max(40, Math.round(bpm - 1))), "bpm -1", 400);
        }}
        onPlusClick={() => {
          stepTempo(1);
          flashScreen(String(Math.min(240, Math.round(bpm + 1))), "bpm +1", 400);
        }}
        onRecordClick={() => {
          setRecordArmed((prev) => {
            const next = !prev;
            flashScreen(next ? "rEc" : "oFF", next ? "step record armed" : "record disarmed");
            return next;
          });
        }}
        onPlayClick={() => {
          if (playing) void stopPlayback();
          else void playWhat("pattern");
        }}
      />

      {showWorkbenchControls ? (
        <div className="space-y-2" data-slot="ep133-workbench">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-0.5 font-mono text-[10px] text-te-muted">
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`rounded-[2px] border px-1.5 py-[1px] font-num text-[8.5px] font-bold tracking-[0.08em] uppercase whitespace-nowrap ${
                  connectedUsb
                    ? "border-[#c84210] bg-te-orange text-[#1c1917]"
                    : "border-[#bcbab5] bg-[#d7d6d1] text-[#5a5957]"
                }`}
              >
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
              <span className="inline-block size-2.5 rounded-[2px] border border-te-ink/30 bg-te-orange" />
              {messages.ep133.sentHit}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="inline-block size-2.5 rounded-[2px] border border-te-ink/30 bg-te-screen-blue" />
              {messages.ep133.devicePad}
            </span>
            {shiftLatched ? (
              <span className="rounded-[2px] bg-te-orange px-1 py-0.5 text-[9px] font-bold text-te-ink">
                {messages.ep133.shiftBadge}
              </span>
            ) : null}
            {keysMode ? (
              <span className="rounded-[2px] border border-te-ink/25 bg-paper-2 px-1 py-0.5 text-[9px] font-bold text-te-ink">
                {messages.ep133.keysBadge}
              </span>
            ) : null}
            {recordArmed ? (
              <span className="rounded-[2px] bg-te-red px-1 py-0.5 text-[9px] font-bold text-paper">
                {messages.ep133.recordBadge}
              </span>
            ) : null}
            {faderTargetIndex > 0 || draggingCtrl === "fader" ? (
              <span className="rounded-[2px] border border-te-ink/25 bg-paper px-1 py-0.5 text-[9px] font-semibold text-te-ink-2">
                {messages.ep133.faderPrefix}: {activeFaderTarget.legend}
              </span>
            ) : null}

            <Toggle
              pressed={keyboardPads}
              onPressedChange={() => toggleKeyboardPads()}
              aria-label={messages.ep133.kbdPadsAria}
              variant="accent"
              size="2xs"
              className="ml-auto text-[10px] font-semibold"
            >
              <KeyboardIcon className="size-3" aria-hidden="true" />
              {keyboardPads ? messages.ep133.kbdPadsOn : messages.ep133.kbdPads}
            </Toggle>
          </div>

          {isBeginner && inspectedDoc ? (
            <div
              data-slot="ep133-inspector"
              className="rounded-[5px] border border-te-ink/20 bg-paper-2/85 px-2.5 py-2 text-[11px] leading-snug"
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
