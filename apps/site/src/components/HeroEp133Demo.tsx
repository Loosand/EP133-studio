"use client";

import {
  DEFAULT_PAD_KIT,
  GROUPS,
  type GroupId,
  noteToPad,
  PAD_ROWS,
  type PadKey,
  padToNote,
} from "@ep133/core/device";
import type { Ep133ScreenHandle } from "@ep133/hardware/screen";
import {
  type Ep133ControlKey,
  Ep133HardwareUnit,
  type Ep133PadDescriptor,
  FADER_PARAMS,
} from "@ep133/hardware/unit";
import { KeyboardIcon, PlayIcon, SquareIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getDemoSynth } from "@/lib/browser-synth";
import type { Locale } from "@/lib/content";
import { DEMO_PRESETS, demoBus, HERO_PRESET_IDS } from "@/lib/demo-studio";
import { webMidiManager } from "@/lib/web-midi";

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

const INSPECTOR_DOCS: Record<Locale, Record<Ep133ControlKey, { title: string; body: string }>> = {
  "zh-CN": {
    volume: {
      title: "VOLUME 主音量旋钮",
      body: "上下拖动实时调节 WebAudio 主输出音量（真机同步对应主输出电平）。",
    },
    sound: {
      title: "SOUND / EDIT 音色键",
      body: "切换至「音色工作台」，或在 SHIFT 锁定下进入波形合成参数编辑。",
    },
    main: {
      title: "MAIN / COMMIT 确认键",
      body: "返回主节拍页面；按住 SHIFT 时触发 Commit 写入当前段落槽位。",
    },
    tempo: {
      title: "TEMPO / LOOP 节拍键",
      body: "快速切换 Pattern 循环播放开关，与下方工作台顶栏保持完全同步。",
    },
    knobX: {
      title: "X 旋钮 · BPM (40–240)",
      body: "上下拖动实时改变节奏速度（BPM），LED 屏与工作台数值联动更新。",
    },
    knobY: {
      title: "Y 旋钮 · SWING (50–75%)",
      body: "上下拖动实时调节反拍摇摆律动（50% 为平直，62% 为经典 Boom Bap）。",
    },
    keys: {
      title: "KEYS 音阶演奏模式",
      body: "将 12 枚打击垫切换为半音阶琴键（显示音名如 C2/Eb2），按旋律试听。",
    },
    fader: {
      title: "FADER 推子参数分配",
      body: "点击切换推子目标：LEVEL（音量）或 LPF（低通滤波器截止频率）等 12 项参数。",
    },
    faderSlider: {
      title: "金属推子滑块",
      body: "在 LEVEL 模式下调音量，在 LPF 模式下可实时扫频让鼓组变暗/变亮。",
    },
    shift: {
      title: "SHIFT 组合修饰键",
      body: "锁定后面板所有双色按键底部（COMMIT/EDIT/SYSTEM）点亮信号橙。",
    },
    group: {
      title: "GROUP A–D 四大声部库",
      body: "A 鼓组、B 贝斯、C 键盘和弦、D FX 特效，共有 48 个立体声打击垫。",
    },
    pad: {
      title: "12 枚压感打击垫",
      body: "直接点击或开启键盘打鼓敲击；开启 RECORD 边放边拍可直接录制到步进格。",
    },
    sample: {
      title: "SAMPLE / CHOP 采样切片",
      body: "跳转到音色工作台，可在真机端开启 USB-C 瞬态自动切片与 46.875 kHz 采样。",
    },
    timing: { title: "TIMING / CORRECT 量化网格", body: "循环切换步进量化精度：1/1 ~ 1/32。" },
    fx: {
      title: "FX / OUTPUT 发送效果",
      body: "真听级反馈：点击开启或旁通 WebAudio 立体声 Slapback 空间延迟效果。",
    },
    erase: {
      title: "ERASE / SYSTEM 擦除与系统",
      body: "步进网格一键擦除模式或打开硬件系统状态；真机含全机安全备份防误删。",
    },
    minus: { title: "− 速度减 1 BPM", body: "精准步进微调当前 BPM（-1）。" },
    plus: { title: "+ 速度加 1 BPM", body: "精准步进微调当前 BPM（+1）。" },
    record: {
      title: "RECORD 步进录音预备",
      body: "点亮橙框后，边播放边敲击打击垫即可把音符实时写入对应当前小节格子。",
    },
    play: {
      title: "PLAY 走带播放/停止",
      body: "启停共享节拍引擎：Agent 写好的任何新节奏都会在小节边界无缝切换。",
    },
  },
  en: {
    volume: {
      title: "VOLUME Master Knob",
      body: "Drag vertically to control live WebAudio master output gain.",
    },
    sound: {
      title: "SOUND / EDIT Key",
      body: "Jump to the Sound Designer workbench or inspect pad sound slots.",
    },
    main: {
      title: "MAIN / COMMIT Key",
      body: "Return to main performance mode or commit edited pattern bars under SHIFT.",
    },
    tempo: {
      title: "TEMPO / LOOP Key",
      body: "Toggles pattern loop playback in sync with the top studio transport.",
    },
    knobX: {
      title: "Knob X · BPM (40–240)",
      body: "Drag vertically to dial tempo cleanly in real time on both display & grid.",
    },
    knobY: {
      title: "Knob Y · SWING (50–75%)",
      body: "Drag vertically to shift offbeat swing feel live during playback.",
    },
    keys: {
      title: "KEYS Chromatic Mode",
      body: "Switches all 12 pads into pitched musical notes (e.g. C2, Eb2, G2).",
    },
    fader: {
      title: "FADER Target Cycle",
      body: "Cycle active fader target across all 12 official parameters (LEVEL, PITCH, TIME, LPF, ...).",
    },
    faderSlider: {
      title: "Milled Fader Slider",
      body: "Drag vertically to sweep output level or low-pass filter brightness live.",
    },
    shift: {
      title: "SHIFT Modifier Latch",
      body: "Latches secondary orange labels across dual keys (EDIT, COMMIT, SYSTEM).",
    },
    group: {
      title: "GROUP A–D Banks",
      body: "Switch between A Drums, B Bass, C Keys/Chords, and D FX/Perc (48 pads total).",
    },
    pad: {
      title: "Pressure Pads (4×3)",
      body: "Tap or trigger with QWERTY; arm RECORD while playing to live-write steps!",
    },
    sample: {
      title: "SAMPLE / CHOP Key",
      body: "Jump to the 46.875 kHz Sound Designer workbench & kit pad mapper.",
    },
    timing: { title: "TIMING / CORRECT", body: "Cycle quantization grid display across 1/1 through 1/32." },
    fx: {
      title: "FX / OUTPUT Send",
      body: "Audibly toggles WebAudio stereo slapback space delay on the active mix.",
    },
    erase: {
      title: "ERASE / SYSTEM",
      body: "Reset display or switch to system inspection mode (checksum-protected on HW).",
    },
    minus: { title: "− Tempo Step Down", body: "Nudge current BPM down by 1." },
    plus: { title: "+ Tempo Step Up", body: "Nudge current BPM up by 1." },
    record: {
      title: "RECORD Arm",
      body: "When armed during playback, tapping pads live-records hits into the step grid.",
    },
    play: {
      title: "PLAY / STOP Transport",
      body: "Start or stop the synchronized 16th-note engine shared with the workbench.",
    },
  },
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT";
}

interface LitEntry {
  velocity: number;
  kind: "play" | "press";
  since: number;
}

export interface HeroEp133DemoProps {
  locale: Locale;
  playing: boolean;
  loop: boolean;
  bpm: number;
  swing: number;
  presetId: string;
  currentStep: number;
  midiConnectedName?: string | null;
  hidePresetPills?: boolean;
  highlightedPad: string | null;
  onHighlightPad: (pad: string | null) => void;
  onTogglePlay: () => void;
  onToggleLoop: () => void;
  onChangeBpm: (next: number) => void;
  onChangeSwing: (next: number) => void;
  onSelectPreset: (id: string) => void;
  onRecordPadHit: (pad: string, role: string, note: number) => void;
  onNavigateWorkbenchTab: (tab: "beat" | "song" | "sounds" | "guide") => void;
}

export function HeroEp133Demo({
  locale,
  playing,
  loop,
  bpm,
  swing,
  presetId,
  currentStep,
  midiConnectedName = null,
  hidePresetPills = false,
  highlightedPad,
  onHighlightPad,
  onTogglePlay,
  onToggleLoop,
  onChangeBpm,
  onChangeSwing,
  onSelectPreset,
  onRecordPadHit,
  onNavigateWorkbenchTab,
}: HeroEp133DemoProps) {
  const [group, setGroup] = useState<GroupId>("A");
  const [volume, setVolume] = useState(82);
  const [fader, setFader] = useState(88);
  const [gridIndex, setGridIndex] = useState(5);
  const [draggingCtrl, setDraggingCtrl] = useState<"volume" | "x" | "y" | "fader" | null>(null);
  const [shiftLatched, setShiftLatched] = useState(false);
  const [keysMode, setKeysMode] = useState(false);
  const [keyboardPads, setKeyboardPads] = useState(false);
  const [faderTargetIndex, setFaderTargetIndex] = useState(3); // LPF default
  const [recordArmed, setRecordArmed] = useState(false);
  const [fxActive, setFxActive] = useState(false);
  const [inspectedControl, setInspectedControl] = useState<Ep133ControlKey | null>(null);

  const screenRef = useRef<Ep133ScreenHandle | null>(null);
  const groupRef = useRef<GroupId>(group);
  groupRef.current = group;
  const bpmRef = useRef(bpm);
  bpmRef.current = bpm;
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const stepRef = useRef(currentStep);
  stepRef.current = currentStep;

  const flashTimerRef = useRef<number | null>(null);
  const padRefs = useRef<Partial<Record<PadKey, HTMLButtonElement | null>>>({});
  const padLedRefs = useRef<Partial<Record<PadKey, HTMLSpanElement | null>>>({});
  const groupLedRefs = useRef<Partial<Record<GroupId, HTMLSpanElement | null>>>({});
  const litRef = useRef<Map<string, LitEntry>>(new Map());
  const levelsRef = useRef<Record<GroupId, number>>({ A: 0, B: 0, C: 0, D: 0 });
  const dragOverrideRef = useRef<string | null>(null);

  const activeFaderTarget = FADER_PARAMS[faderTargetIndex] ?? FADER_PARAMS[0];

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
    const offNote = demoBus.onNote((ev) => {
      const padInfo = noteToPad(padToNote(ev.pad)) ?? (ev.note ? noteToPad(ev.note) : null);
      const padLabel = ev.pad || padInfo?.label || "A.";
      const padGroup = (padLabel[0] as GroupId) || "A";

      if (ev.on) {
        litRef.current.set(padLabel, { velocity: ev.velocity, kind: ev.kind, since: performance.now() });
        if (padGroup === groupRef.current) refreshPadClasses(groupRef.current);
        levelsRef.current[padGroup] = Math.max(levelsRef.current[padGroup] ?? 0, ev.velocity / 127);

        screenRef.current?.blinkGroup(padGroup);
        const meta = DEFAULT_PAD_KIT[padLabel];
        const tag = ev.kind === "press" ? "HW PAD" : "MCP/WEB";
        screenRef.current?.setStatusText(
          `${padLabel} ${ev.label ?? meta?.alias ?? ev.role} · vel ${ev.velocity} [${tag}]`,
        );

        window.setTimeout(() => {
          const cur = litRef.current.get(padLabel);
          if (cur && performance.now() - cur.since >= MIN_LIT_MS) {
            litRef.current.delete(padLabel);
            if (padGroup === groupRef.current) refreshPadClasses(groupRef.current);
          }
        }, MIN_LIT_MS + 10);
      }
    });
    return offNote;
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
      } else if (playingRef.current) {
        const s = stepRef.current;
        const bar = Math.floor(s / 16) + 1;
        const beat = Math.floor((s % 16) / 4) + 1;
        const sub = (s % 4) + 1;
        screenRef.current?.setDisplay(`${bar}.${beat}.${sub}`);
      } else {
        screenRef.current?.setDisplay(String(Math.round(bpmRef.current)));
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const triggerPad = useCallback(
    (fullLabel: string) => {
      const meta = DEFAULT_PAD_KIT[fullLabel];
      const baseMidi = padToNote(fullLabel);
      const role = keysMode ? (group === "B" ? "bass" : "keys") : (meta?.role ?? "kick");
      const synthNote = keysMode ? baseMidi + 12 : (meta?.note ?? baseMidi);
      const synth = getDemoSynth();
      synth.trigger(role, 110, synthNote, fullLabel);
      webMidiManager.sendNote(synthNote, 110, 120, 0);

      demoBus.emitNote({
        pad: fullLabel,
        role,
        note: synthNote,
        velocity: 110,
        on: true,
        kind: "play",
        label: synth.getCustomSampleName(fullLabel) ?? meta?.alias ?? role,
      });

      if (recordArmed) {
        onRecordPadHit(fullLabel, role, synthNote);
      }
    },
    [group, keysMode, onRecordPadHit, recordArmed],
  );

  useEffect(() => {
    if (!keyboardPads) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;
      const padKey = PAD_KEY_BY_EVENT_KEY[event.key.toLowerCase()];
      if (!padKey) return;
      event.preventDefault();
      triggerPad(`${groupRef.current}${padKey}`);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [keyboardPads, triggerPad]);

  const applyFaderAudio = useCallback((nextVal: number, targetIdx: number) => {
    const synth = getDemoSynth();
    const target = FADER_PARAMS[targetIdx];
    if (!target) return;
    if (target.legend === "LEVEL") {
      synth.setMasterVolume(nextVal);
    } else if (target.legend === "LPF") {
      const hz = Math.round(240 * (18000 / 240) ** (nextVal / 100));
      synth.setFilterCutoff(hz);
    }
  }, []);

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
    setInspectedControl(
      ctrl === "x" ? "knobX" : ctrl === "y" ? "knobY" : ctrl === "fader" ? "faderSlider" : "volume",
    );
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
        const meta = DEFAULT_PAD_KIT[fullLabel];
        const synth = getDemoSynth();
        const alias = synth.getCustomSampleName(fullLabel) ?? meta?.alias ?? "";
        out.push({
          key,
          fullLabel,
          alias,
          midi: padToNote(fullLabel),
          linked: highlightedPad === fullLabel,
        });
      }
    }
    return out;
  }, [group, highlightedPad]);

  const inspectedDoc = inspectedControl ? INSPECTOR_DOCS[locale][inspectedControl] : null;

  return (
    <div className="space-y-2.5 pt-2.5">
      <Ep133HardwareUnit
        group={group}
        bpm={bpm}
        swing={swing}
        volume={volume}
        fader={fader}
        faderTargetLegend={activeFaderTarget.legend}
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
          playing,
          loop,
          connected: Boolean(midiConnectedName),
          browserSound: true,
          activeMode: draggingCtrl === "x" ? "tempo" : "main",
          bpmActive: draggingCtrl === "x" || playing,
          swingActive: draggingCtrl === "y" || swing > 50,
          faderActive: draggingCtrl === "fader",
          dialXActive: draggingCtrl === "x",
          dialYActive: draggingCtrl === "y",
          keysActive: keysMode,
          recordActive: recordArmed,
          fxActive,
          shiftActive: shiftLatched,
        }}
        onInspectControl={(ctrl) => {
          if (ctrl) setInspectedControl(ctrl);
        }}
        onHighlightPad={onHighlightPad}
        onUnitMouseLeave={() => {
          setInspectedControl(null);
          onHighlightPad(null);
        }}
        onSelectGroup={setGroup}
        onPadPointerDown={triggerPad}
        onPadKeyboardClick={triggerPad}
        onVolumePointerDown={(ev) => {
          ev.preventDefault();
          beginVerticalDrag(
            "volume",
            ev.clientY,
            volume,
            0,
            100,
            2,
            (v) => {
              setVolume(v);
              getDemoSynth().setMasterVolume(v);
            },
            (v) => String(v),
          );
        }}
        onKnobXPointerDown={(ev) => {
          ev.preventDefault();
          beginVerticalDrag("x", ev.clientY, Math.round(bpm), 40, 240, 2, onChangeBpm, (v) => String(v));
        }}
        onKnobYPointerDown={(ev) => {
          ev.preventDefault();
          beginVerticalDrag("y", ev.clientY, Math.round(swing), 50, 75, 4, onChangeSwing, (v) => String(v));
        }}
        onFaderPointerDown={(ev) => {
          ev.preventDefault();
          beginVerticalDrag(
            "fader",
            ev.clientY,
            fader,
            0,
            100,
            1.2,
            (v) => {
              setFader(v);
              applyFaderAudio(v, faderTargetIndex);
            },
            (v) => String(v),
          );
        }}
        onFaderStep={(delta) => {
          const next = Math.max(0, Math.min(100, fader + delta));
          setFader(next);
          applyFaderAudio(next, faderTargetIndex);
        }}
        onSoundClick={() => {
          setShiftLatched(false);
          flashScreen("Snd", "sound designer");
          onNavigateWorkbenchTab("sounds");
        }}
        onMainClick={() => {
          if (shiftLatched) {
            setShiftLatched(false);
            flashScreen("Cmt", "pattern committed");
          } else {
            flashScreen("1.1", "main mode");
            onNavigateWorkbenchTab("beat");
          }
        }}
        onTempoClick={onToggleLoop}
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
          onNavigateWorkbenchTab("sounds");
        }}
        onTimingClick={() => {
          const nextIdx = (gridIndex + 1) % GRID_CYCLE.length;
          setGridIndex(nextIdx);
          const nextGrid = GRID_CYCLE[nextIdx] ?? "1/16";
          flashScreen(nextGrid.replace("1/", ""), `grid ${nextGrid}`);
        }}
        onFxClick={() => {
          setFxActive((prev) => {
            const next = !prev;
            getDemoSynth().setFxSend(next);
            flashScreen(next ? "F-1" : "oFF", next ? "delay fx on" : "fx bypass");
            return next;
          });
        }}
        onEraseClick={() => {
          if (shiftLatched) {
            setShiftLatched(false);
            flashScreen("SYS", "guide atlas");
            onNavigateWorkbenchTab("guide");
          } else {
            flashScreen("Ers", "erase ready");
          }
        }}
        onMinusClick={() => {
          const next = Math.max(40, Math.round(bpm - 1));
          onChangeBpm(next);
          flashScreen(String(next), `bpm ${next}`, 420);
        }}
        onPlusClick={() => {
          const next = Math.min(240, Math.round(bpm + 1));
          onChangeBpm(next);
          flashScreen(String(next), `bpm ${next}`, 420);
        }}
        onRecordClick={() => {
          setRecordArmed((prev) => {
            const next = !prev;
            flashScreen(next ? "rEc" : "oFF", next ? "live pad record armed" : "record disarmed");
            return next;
          });
        }}
        onPlayClick={onTogglePlay}
      />

      {/* Minimal Transport, Preset & Readout Bar beneath Hero Unit */}
      <div className="mx-auto max-w-[440px] space-y-2.5 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onTogglePlay}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 font-mono text-[11px] font-semibold transition-colors ${
              playing
                ? "bg-[#f05a24] text-white hover:bg-[#dc4e1a]"
                : "bg-[#111111] text-white hover:bg-neutral-800"
            }`}
          >
            {playing ? <SquareIcon className="size-3 fill-current" /> : <PlayIcon className="size-3 fill-current" />}
            <span>{Math.round(bpm)} BPM</span>
          </button>

          {!hidePresetPills ? (
            <div className="flex flex-wrap items-center gap-1 rounded-full border border-black/[0.08] bg-white/80 p-0.5">
              {DEMO_PRESETS.filter((p) => (HERO_PRESET_IDS as readonly string[]).includes(p.id)).map((p) => {
                const active = presetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onSelectPreset(p.id);
                      flashScreen(String(p.bpm), `${p.label} loaded`);
                    }}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors ${
                      active ? "bg-[#111111] text-white" : "text-neutral-600 hover:bg-black/[0.05] hover:text-[#111111]"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          ) : null}

          <button
            type="button"
            aria-pressed={keyboardPads}
            onClick={() => setKeyboardPads((v) => !v)}
            title={keyboardPads ? "123 / QWE / ASD / ZXC" : undefined}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition-colors ${
              keyboardPads
                ? "border-[#111111] bg-[#111111] text-white"
                : "border-black/[0.1] bg-white/80 text-neutral-600 hover:border-black/20 hover:text-[#111111]"
            }`}
          >
            <KeyboardIcon className="size-3.5" />
            <span>{locale === "zh-CN" ? "键盘" : "QWERTY"}</span>
          </button>
        </div>

        <p className="min-h-[24px] truncate text-center font-mono text-[11px] leading-6 text-neutral-500">
          {inspectedDoc ? (
            <>
              <span className="font-semibold text-[#111111]">{inspectedDoc.title}</span>
              <span className="mx-1.5 text-neutral-300">—</span>
              <span>{inspectedDoc.body}</span>
            </>
          ) : midiConnectedName ? (
            `USB MIDI · ${midiConnectedName}`
          ) : locale === "zh-CN" ? (
            "点击打击垫试听 · 拖动旋钮调 BPM / Swing"
          ) : (
            "Tap pads to play · Drag knobs for BPM & Swing"
          )}
        </p>
      </div>
    </div>
  );
}
