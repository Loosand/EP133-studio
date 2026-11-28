"use client";

import { KeyboardIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Ep133Screen, type Ep133ScreenHandle } from "@/components/Ep133Screen";
import { getDemoSynth } from "@/lib/browser-synth";
import type { Locale } from "@/lib/content";
import { DEMO_PRESETS, demoBus } from "@/lib/demo-studio";
import {
  DEFAULT_PAD_KIT,
  GROUP_BASE,
  GROUP_ICONS,
  GROUPS,
  type GroupId,
  noteName,
  noteToPad,
  PAD_ROWS,
  type PadKey,
  padToNote,
  ROW_LABELS,
} from "@/lib/ep133-device";
import { webMidiManager } from "@/lib/web-midi";

const GRILLE_DOTS = Array.from({ length: 96 }, (_, i) => `g${i + 1}`);
const MIN_LIT_MS = 95;
const METER_DECAY_PER_SECOND = 2.2;
const GRID_CYCLE = ["1/8", "1/16", "1/16T", "1/32"] as const;

const FADER_TARGETS = [
  { legend: "LEVEL", code: "LVL" },
  { legend: "LPF", code: "LPF" },
  { legend: "PITCH", code: "PTC" },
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

type ControlId =
  | "volume"
  | "sound"
  | "main"
  | "tempo"
  | "knobX"
  | "knobY"
  | "keys"
  | "fader"
  | "faderSlider"
  | "shift"
  | "group"
  | "pad"
  | "sample"
  | "timing"
  | "fx"
  | "erase"
  | "minus"
  | "plus"
  | "record"
  | "play";

const INSPECTOR_DOCS: Record<Locale, Record<ControlId, { title: string; body: string }>> = {
  "zh-CN": {
    volume: { title: "VOLUME 主音量旋钮", body: "上下拖动实时调节 WebAudio 主输出音量（真机同步对应主输出电平）。" },
    sound: { title: "SOUND / EDIT 音色键", body: "切换至「音色工作台」，或在 SHIFT 锁定下进入波形合成参数编辑。" },
    main: { title: "MAIN / COMMIT 确认键", body: "返回主节拍页面；按住 SHIFT 时触发 Commit 写入当前段落槽位。" },
    tempo: { title: "TEMPO / LOOP 节拍键", body: "快速切换 Pattern 循环播放开关，与下方工作台顶栏保持完全同步。" },
    knobX: { title: "X 旋钮 · BPM (40–240)", body: "上下拖动实时改变节奏速度（BPM），LED 屏与工作台数值联动更新。" },
    knobY: { title: "Y 旋钮 · SWING (50–75%)", body: "上下拖动实时调节反拍摇摆律动（50% 为平直，62% 为经典 Boom Bap）。" },
    keys: { title: "KEYS 音阶演奏模式", body: "将 12 枚打击垫切换为半音阶琴键（显示音名如 C2/Eb2），按旋律试听。" },
    fader: { title: "FADER 推子参数分配", body: "点击切换推子目标：LEVEL（音量）或 LPF（低通滤波器截止频率）。" },
    faderSlider: { title: "金属推子滑块", body: "在 LEVEL 模式下调音量，在 LPF 模式下可实时扫频让鼓组变暗/变亮。" },
    shift: { title: "SHIFT 组合修饰键", body: "锁定后面板所有双色按键底部（COMMIT/EDIT/SYSTEM）点亮信号橙。" },
    group: { title: "GROUP A–D 四大声部库", body: "A 鼓组、B 贝斯、C 键盘和弦、D FX 特效，共有 48 个立体声打击垫。" },
    pad: { title: "12 枚压感打击垫", body: "直接点击或开启键盘打鼓敲击；开启 RECORD 边放边拍可直接录制到步进格。" },
    sample: { title: "SAMPLE / CHOP 采样切片", body: "跳转到音色工作台，可在真机端开启 USB-C 瞬态自动切片与 46.875 kHz 采样。" },
    timing: { title: "TIMING / CORRECT 量化网格", body: "循环切换步进量化精度：1/8、1/16、1/16T、1/32。" },
    fx: { title: "FX / OUTPUT 发送效果", body: "真听级反馈：点击开启或旁通 WebAudio 立体声 Slapback 空间延迟效果。" },
    erase: { title: "ERASE / SYSTEM 擦除与系统", body: "步进网格一键擦除模式或打开硬件系统状态；真机含全机安全备份防误删。" },
    minus: { title: "− 速度减 1 BPM", body: "精准步进微调当前 BPM（-1）。" },
    plus: { title: "+ 速度加 1 BPM", body: "精准步进微调当前 BPM（+1）。" },
    record: { title: "RECORD 步进录音预备", body: "点亮橙框后，边播放边敲击打击垫即可把音符实时写入对应当前小节格子。" },
    play: { title: "PLAY 走带播放/停止", body: "启停共享节拍引擎：Agent 写好的任何新节奏都会在小节边界无缝切换。" },
  },
  en: {
    volume: { title: "VOLUME Master Knob", body: "Drag vertically to control live WebAudio master output gain." },
    sound: { title: "SOUND / EDIT Key", body: "Jump to the Sound Designer workbench or inspect pad sound slots." },
    main: { title: "MAIN / COMMIT Key", body: "Return to main performance mode or commit edited pattern bars under SHIFT." },
    tempo: { title: "TEMPO / LOOP Key", body: "Toggles pattern loop playback in sync with the top studio transport." },
    knobX: { title: "Knob X · BPM (40–240)", body: "Drag vertically to dial tempo cleanly in real time on both display & grid." },
    knobY: { title: "Knob Y · SWING (50–75%)", body: "Drag vertically to shift offbeat swing feel live during playback." },
    keys: { title: "KEYS Chromatic Mode", body: "Switches all 12 pads into pitched musical notes (e.g. C2, Eb2, G2)." },
    fader: { title: "FADER Target Cycle", body: "Cycle active fader target between LEVEL (gain) and LPF (live low-pass filter)." },
    faderSlider: { title: "Milled Fader Slider", body: "Drag vertically to sweep output level or low-pass filter brightness live." },
    shift: { title: "SHIFT Modifier Latch", body: "Latches secondary orange labels across dual keys (EDIT, COMMIT, SYSTEM)." },
    group: { title: "GROUP A–D Banks", body: "Switch between A Drums, B Bass, C Keys/Chords, and D FX/Perc (48 pads total)." },
    pad: { title: "Pressure Pads (4×3)", body: "Tap or trigger with QWERTY; arm RECORD while playing to live-write steps!" },
    sample: { title: "SAMPLE / CHOP Key", body: "Jump to the 46.875 kHz Sound Designer workbench & kit pad mapper." },
    timing: { title: "TIMING / CORRECT", body: "Cycle quantization grid display across 1/8, 1/16, 1/16T, and 1/32." },
    fx: { title: "FX / OUTPUT Send", body: "Audibly toggles WebAudio stereo slapback space delay on the active mix." },
    erase: { title: "ERASE / SYSTEM", body: "Reset display or switch to system inspection mode (checksum-protected on HW)." },
    minus: { title: "− Tempo Step Down", body: "Nudge current BPM down by 1." },
    plus: { title: "+ Tempo Step Up", body: "Nudge current BPM up by 1." },
    record: { title: "RECORD Arm", body: "When armed during playback, tapping pads live-records hits into the step grid." },
    play: { title: "PLAY / STOP Transport", body: "Start or stop the synchronized 16th-note engine shared with the workbench." },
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

export interface HeroEp133UnitProps {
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

export function HeroEp133Unit({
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
}: HeroEp133UnitProps) {
  const [group, setGroup] = useState<GroupId>("A");
  const [volume, setVolume] = useState(82);
  const [fader, setFader] = useState(88);
  const [gridIndex, setGridIndex] = useState(1);
  const [draggingCtrl, setDraggingCtrl] = useState<"volume" | "x" | "y" | "fader" | null>(null);
  const [shiftLatched, setShiftLatched] = useState(false);
  const [keysMode, setKeysMode] = useState(false);
  const [keyboardPads, setKeyboardPads] = useState(false);
  const [faderTargetIndex, setFaderTargetIndex] = useState(1); // default LPF so dragging immediately filters!
  const [recordArmed, setRecordArmed] = useState(false);
  const [fxActive, setFxActive] = useState(false);
  const [inspectedControl, setInspectedControl] = useState<ControlId | null>(null);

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
  const knobYTurnRef = useRef<number>(((swing - 50) / 25) * 240 - 120);

  const activeFaderTarget = FADER_TARGETS[faderTargetIndex] ?? FADER_TARGETS[0];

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

  // Listen to shared sequencer & simulated hardware taps on demoBus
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
        const ledEl = groupLedRefs.current[padGroup];
        if (ledEl) {
          ledEl.classList.remove("blink");
          void ledEl.offsetWidth;
          ledEl.classList.add("blink");
        }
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

  // 60fps OLED VU meter decay & Super Segment display updater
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

  // Optional QWERTY pad jamming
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

  const applyFaderAudio = useCallback(
    (nextVal: number, targetIdx: number) => {
      const synth = getDemoSynth();
      const target = FADER_TARGETS[targetIdx];
      if (!target) return;
      if (target.legend === "LEVEL") {
        synth.setMasterVolume(nextVal);
      } else if (target.legend === "LPF") {
        const hz = Math.round(240 * (18000 / 240) ** (nextVal / 100));
        synth.setFilterCutoff(hz);
      }
    },
    [],
  );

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

  const inspectHandlers = (id: ControlId) => ({
    onMouseEnter: () => setInspectedControl(id),
    onFocus: () => setInspectedControl(id),
  });

  const volTurn = ((volume / 100) * 270 - 135).toFixed(1);
  const xTurn = (((bpm - 40) / 200) * 270 - 135).toFixed(1);
  const yTurn = (draggingCtrl === "y" ? ((swing - 50) / 25) * 270 - 135 : knobYTurnRef.current).toFixed(1);
  const inspectedDoc = inspectedControl ? INSPECTOR_DOCS[locale][inspectedControl] : null;

  return (
    <div className="space-y-2.5">
      <section
        className="ko"
        aria-label="Teenage Engineering EP-133 K.O. II 1:1 Simulator"
        onMouseLeave={() => {
          setInspectedControl(null);
          onHighlightPad(null);
        }}
      >
        {/* Top edge I/O rim */}
        <div className="ko-io-rim" aria-hidden="true">
          <span className="ko-io-tab out">OUTPUT</span>
          <span className="ko-io-tab in">INPUT</span>
          <span className="ko-io-tab dark">SYNC</span>
          <span className="ko-io-tab dark">MIDI</span>
          <span className="ko-io-tab usb">USB</span>
          <span className="ko-io-tab pwr">
            POWER
            <i className="ko-power-nub" />
          </span>
        </div>

        {/* Upper aluminum faceplate + 96-dot speaker matrix */}
        <div className="ko-plate">
          <div className="ko-plate-left">
            <div className="ko-brand-row">
              <div className="ko-title-block">
                <span className="ko-title-koii">EP-133</span>
                <span className="ko-title-jp">STUDIO</span>
              </div>
              <span className={`ko-conn-chip${midiConnectedName || playing ? " live" : ""}`}>
                {midiConnectedName ? "USB MIDI" : playing ? "LIVE SIM" : "WEBAUDIO"}
              </span>
            </div>
            <div className="ko-title-spec">128-STEP AI SAMPLER · WEBAUDIO</div>
          </div>

          <div className="ko-grille" aria-hidden="true">
            {GRILLE_DOTS.map((id) => (
              <span key={id} />
            ))}
          </div>
        </div>

        {/* Authentic 890x251 Super Segment SVG screen */}
        <Ep133Screen
          ref={screenRef}
          activeGroup={group}
          playing={playing}
          loop={loop}
          connected
          browserSound
          activeMode={draggingCtrl === "x" ? "tempo" : "main"}
          swingActive={draggingCtrl === "y" || swing > 50}
          faderActive={draggingCtrl === "fader"}
          dialXActive={draggingCtrl === "x"}
          dialYActive={draggingCtrl === "y"}
          keysActive={keysMode}
          recordActive={recordArmed}
          fxActive={fxActive}
          shiftActive={shiftLatched}
        />

        {/* 7-column molded lower deck */}
        <div className={`ko-deck${shiftLatched ? " shift-on" : ""}`}>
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

          {/* Row 1: VOLUME, SOUND/EDIT, MAIN/COMMIT, TEMPO/LOOP, X knob, Y knob */}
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
            >
              <span className="ko-knob-collar" />
              <span className="ko-knob-shaft" />
            </button>
          </div>

          <button
            type="button"
            aria-label="Sound / Edit"
            className="ko-dual btn"
            style={{ gridColumn: 2, gridRow: 1 }}
            {...inspectHandlers("sound")}
            onClick={() => {
              if (shiftLatched) {
                setShiftLatched(false);
                flashScreen("Edt", "sound designer");
              } else {
                flashScreen("Snd", "sounds workbench");
              }
              onNavigateWorkbenchTab("sounds");
            }}
          >
            <span className="ko-dual-top dark">SOUND</span>
            <span className="ko-dual-bot white">EDIT</span>
          </button>

          <button
            type="button"
            aria-label="Main / Commit"
            className="ko-dual btn"
            style={{ gridColumn: 3, gridRow: 1 }}
            {...inspectHandlers("main")}
            onClick={() => {
              if (shiftLatched) {
                setShiftLatched(false);
                flashScreen("Cmt", "commit pattern");
              } else {
                flashScreen("1.1", "main mode");
              }
              onNavigateWorkbenchTab("beat");
            }}
          >
            <span className="ko-dual-top dark">MAIN</span>
            <span className="ko-dual-bot orange">COMMIT</span>
          </button>

          <button
            type="button"
            aria-label="Toggle Loop"
            aria-pressed={loop}
            className="ko-dual btn"
            style={{ gridColumn: 4, gridRow: 1 }}
            {...inspectHandlers("tempo")}
            onClick={() => {
              onToggleLoop();
              flashScreen(loop ? "oFF" : "LoP", loop ? "loop off" : "loop active");
            }}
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
                  (nextBpm) => onChangeBpm(nextBpm),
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
                    onChangeSwing(nextSwing);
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

          {/* Pad Rows + Group Column + Row Parameter Legends + SMD LEDs */}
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
                  aria-label={`Select Group ${rowGroup}`}
                  aria-pressed={group === rowGroup}
                  className={`ko-key-group${group === rowGroup ? " active" : ""}${groupLinked ? " group-linked" : ""}`}
                  style={{ gridColumn: 2, gridRow: keyRow }}
                  {...inspectHandlers("group")}
                  onClick={() => {
                    setGroup(rowGroup);
                    flashScreen(rowGroup, `group ${rowGroup} active`);
                  }}
                >
                  <span className="ko-key-group-letter">{rowGroup}</span>
                  <span className="ko-key-group-icon">{GROUP_ICONS[rowGroup]}</span>
                </button>

                {rowKeys.map((key, colIdx) => {
                  const fullLabel = `${group}${key}`;
                  const meta = DEFAULT_PAD_KIT[fullLabel];
                  const alias = meta?.alias ?? "";
                  const midi = padToNote(fullLabel);
                  const musicalNote = midi >= 0 ? noteName(midi) : "";
                  const subLabel = keysMode ? `${musicalNote}${alias ? ` · ${alias}` : ""}` : alias;
                  const kbdKey = KBD_BY_PAD_KEY[key];
                  const isLinked = highlightedPad === fullLabel;

                  return (
                    <button
                      key={key}
                      ref={(el) => {
                        padRefs.current[key] = el;
                      }}
                      type="button"
                      aria-label={`Pad ${fullLabel} (${alias})`}
                      className={`ko-key-pad${isLinked ? " linked" : ""}`}
                      style={{ gridColumn: 3 + colIdx, gridRow: keyRow }}
                      onMouseEnter={() => {
                        setInspectedControl("pad");
                        onHighlightPad(fullLabel);
                      }}
                      onMouseLeave={() => {
                        if (highlightedPad === fullLabel) onHighlightPad(null);
                      }}
                      onFocus={() => setInspectedControl("pad")}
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
            className={`ko-cap-flat btn dark${keysMode ? " active" : ""}`}
            style={{ gridColumn: 1, gridRow: 3 }}
            {...inspectHandlers("keys")}
            onClick={() => {
              setKeysMode((prev) => {
                const next = !prev;
                flashScreen(next ? "C-b" : "PAd", next ? "keys chromatic mode" : "pad drum mode");
                return next;
              });
            }}
          >
            KEYS
          </button>

          <button
            type="button"
            aria-label="Fader target"
            className="ko-cap-flat btn dark active"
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
            style={{ gridColumn: 1, gridRow: 7 }}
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
              beginVerticalDrag(
                "fader",
                ev.clientY,
                fader,
                0,
                100,
                1.2,
                (val) => {
                  setFader(val);
                  applyFaderAudio(val, faderTargetIndex);
                },
                (v) => String(v),
              );
            }}
            onKeyDown={(ev) => {
              if (ev.key === "ArrowUp") {
                const n = Math.min(100, fader + 5);
                setFader(n);
                applyFaderAudio(n, faderTargetIndex);
              }
              if (ev.key === "ArrowDown") {
                const n = Math.max(0, fader - 5);
                setFader(n);
                applyFaderAudio(n, faderTargetIndex);
              }
            }}
          >
            <div className="ko-fader-track" />
            <div className="ko-fader-cap-3d" style={{ top: `${Math.round((1 - fader / 100) * 76 + 12)}%` }} />
          </div>

          <button
            type="button"
            aria-label="Shift modifier"
            aria-pressed={shiftLatched}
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
            className="ko-dual btn"
            style={{ gridColumn: 6, gridRow: 3 }}
            {...inspectHandlers("sample")}
            onClick={() => {
              setShiftLatched(false);
              flashScreen("CHP", "sounds / chopper");
              onNavigateWorkbenchTab("sounds");
            }}
          >
            <span className="ko-dual-top orange">SAMPLE</span>
            <span className="ko-dual-bot white">CHOP</span>
          </button>

          <button
            type="button"
            aria-label="Timing / Correct"
            className="ko-dual btn"
            style={{ gridColumn: 7, gridRow: 3 }}
            {...inspectHandlers("timing")}
            onClick={() => {
              const nextIdx = (gridIndex + 1) % GRID_CYCLE.length;
              const nextGrid = GRID_CYCLE[nextIdx] ?? "1/16";
              setGridIndex(nextIdx);
              flashScreen(nextGrid.replace("1/", ""), `quantize ${nextGrid}`);
            }}
          >
            <span className="ko-dual-top dark">TIMING</span>
            <span className="ko-dual-bot white">CORRECT</span>
          </button>

          <button
            type="button"
            aria-label="FX / Output"
            className="ko-dual btn"
            style={{ gridColumn: 6, gridRow: 5 }}
            {...inspectHandlers("fx")}
            onClick={() => {
              setFxActive((prev) => {
                const next = !prev;
                getDemoSynth().setFxSend(next);
                flashScreen(next ? "F-1" : "oFF", next ? "fx delay send on" : "fx bypass");
                return next;
              });
            }}
          >
            <span className="ko-dual-top dark">FX</span>
            <span className="ko-dual-bot white">OUTPUT</span>
          </button>

          <button
            type="button"
            aria-label="Erase / System"
            className="ko-dual btn"
            style={{ gridColumn: 7, gridRow: 5 }}
            {...inspectHandlers("erase")}
            onClick={() => {
              if (shiftLatched) {
                setShiftLatched(false);
                flashScreen("SYS", "guide atlas");
                onNavigateWorkbenchTab("guide");
              } else {
                flashScreen("Ers", "erase ready");
              }
            }}
          >
            <span className="ko-dual-top light">ERASE</span>
            <span className="ko-dual-bot white">SYSTEM</span>
          </button>

          <button
            type="button"
            aria-label="Tempo minus 1"
            className="ko-key-sq light"
            style={{ gridColumn: 6, gridRow: 7 }}
            {...inspectHandlers("minus")}
            onClick={() => {
              const next = Math.max(40, Math.round(bpm - 1));
              onChangeBpm(next);
              flashScreen(String(next), `bpm ${next}`, 420);
            }}
          >
            −
          </button>

          <button
            type="button"
            aria-label="Tempo plus 1"
            className="ko-key-sq light"
            style={{ gridColumn: 7, gridRow: 7 }}
            {...inspectHandlers("plus")}
            onClick={() => {
              const next = Math.min(240, Math.round(bpm + 1));
              onChangeBpm(next);
              flashScreen(String(next), `bpm ${next}`, 420);
            }}
          >
            +
          </button>

          <div className="ko-silk-row center" style={{ gridColumn: 6, gridRow: 8 }}>
            <span className={`ko-smd-led${recordArmed ? " on" : ""}`} />
          </div>
          <div className="ko-silk-row center" style={{ gridColumn: 7, gridRow: 8 }}>
            <span className={`ko-smd-led${playing ? " on" : ""}`} />
          </div>

          <button
            type="button"
            aria-label="Record step arm"
            aria-pressed={recordArmed}
            className={`ko-key-sq btn orange${recordArmed ? " rec-armed" : ""}`}
            style={{ gridColumn: 6, gridRow: 9 }}
            {...inspectHandlers("record")}
            onClick={() => {
              setRecordArmed((prev) => {
                const next = !prev;
                flashScreen(next ? "rEc" : "oFF", next ? "live pad record armed" : "record disarmed");
                return next;
              });
            }}
          >
            RECORD
          </button>

          <button
            type="button"
            aria-label={playing ? "Stop playback" : "Play pattern"}
            className={`ko-key-sq grey${playing ? " on" : ""}`}
            style={{ gridColumn: 7, gridRow: 9 }}
            {...inspectHandlers("play")}
            onClick={() => onTogglePlay()}
          >
            {playing ? "STOP" : "PLAY"}
          </button>
        </div>
      </section>

      {/* Compact Industrial Bar beneath Hero Unit */}
      <div className="mx-auto max-w-[440px] space-y-2">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-te-ink-2">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block size-2.5 rounded-[3px] border border-te-ink/25 bg-te-orange" />
            {locale === "zh-CN" ? "Agent / 网页触发" : "Agent / Web"}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block size-2.5 rounded-[3px] border border-te-ink/25 bg-te-blue" />
            {locale === "zh-CN" ? "真机打击垫" : "HW Pad"}
          </span>
          {faderTargetIndex !== 0 || draggingCtrl === "fader" ? (
            <span className="rounded-[4px] border border-te-ink/15 bg-paper px-1.5 py-0.5 text-[9px] font-bold text-te-ink">
              {activeFaderTarget.legend} {fader}%
            </span>
          ) : null}

          <button
            type="button"
            aria-pressed={keyboardPads}
            onClick={() => setKeyboardPads((v) => !v)}
            className={`ml-auto inline-flex items-center gap-1 rounded-[5px] border px-2 py-0.5 text-[10px] font-bold transition-colors cursor-pointer ${
              keyboardPads
                ? "border-te-ink/25 bg-te-orange text-te-ink"
                : "border-te-ink/15 bg-paper text-te-ink-2 hover:border-te-ink/30 hover:text-te-ink"
            }`}
          >
            <KeyboardIcon className="size-3" />
            {keyboardPads ? "123 / QWE / ASD / ZXC" : locale === "zh-CN" ? "键盘打鼓" : "QWERTY Pads"}
          </button>
        </div>

        {/* Preset Switcher Pills */}
        {!hidePresetPills ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {DEMO_PRESETS.filter((p) => ["tetris", "turkish", "canon", "boombap"].includes(p.id)).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  onSelectPreset(p.id);
                  flashScreen(String(p.bpm), `${p.label} loaded`);
                }}
                className={`rounded-[5px] border px-2.5 py-1 font-mono text-[10px] font-bold cursor-pointer transition-colors ${
                  presetId === p.id
                    ? "border-te-ink/25 bg-te-ink text-paper"
                    : "border-te-ink/15 bg-paper text-te-ink-2 hover:bg-white hover:text-te-ink"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        ) : null}

        {/* On-demand Hardware Control Inspector (zero noise at rest, rich on hover) */}
        {inspectedDoc ? (
          <div className="rounded-[6px] border border-te-ink/15 bg-paper px-3 py-2 text-[11px] leading-snug shadow-te-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-te-orange">
                {locale === "zh-CN" ? "真机按键百科" : "HARDWARE GUIDE"}
              </span>
              <span className="font-mono text-[11px] font-bold text-te-ink">{inspectedDoc.title}</span>
            </div>
            <p className="mt-1 text-te-ink-2">{inspectedDoc.body}</p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
