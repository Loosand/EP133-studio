"use client";

import {
  GROUP_BASE,
  GROUPS,
  type GroupId,
  noteName,
  PAD_ROWS,
  type PadKey,
  padToNote,
  ROW_LABELS,
} from "@ep133/core/device";
import { motion } from "motion/react";
import type * as React from "react";
import { Ep133Screen, type Ep133ScreenHandle, type Ep133ScreenProps } from "./ep133-screen";

export const FADER_PARAMS = [
  { legend: "LEVEL", code: "LVL", pad: "7" as PadKey },
  { legend: "PITCH", code: "PTC", pad: "8" as PadKey },
  { legend: "TIME", code: "TIM", pad: "9" as PadKey },
  { legend: "LPF", code: "LPF", pad: "4" as PadKey },
  { legend: "HPF", code: "HPF", pad: "5" as PadKey },
  { legend: "→FX", code: "FXS", pad: "6" as PadKey },
  { legend: "ATK", code: "ATK", pad: "1" as PadKey },
  { legend: "REL", code: "REL", pad: "2" as PadKey },
  { legend: "PAN", code: "PAN", pad: "3" as PadKey },
  { legend: "TUNE", code: "TUN", pad: "." as PadKey },
  { legend: "VEL", code: "VEL", pad: "0" as PadKey },
  { legend: "MOD", code: "MOD", pad: "Enter" as PadKey },
] as const;

export type FaderParam = (typeof FADER_PARAMS)[number];

export type Ep133ControlKey =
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

const GROUP_GLYPHS: Record<GroupId, string> = {
  A: "M6 1v10M1.67 3.5l8.66 5m0-5-8.66 5",
  B: "M3 3.5h4a3 3 0 1 1 0 6H4m1-8L3 3.5l2 2",
  C: "M6 8V2M2.5 5.5 6 2l3.5 3.5M2.5 10h7",
  D: "M6 2v6M2.5 4.5 6 8l3.5-3.5M2.5 10h7",
};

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

const FASTENER_RADIAL =
  "radial-gradient(circle, #eae9e5 52%, #bdbdb7 55% 63%, #f1f0eb 67% 70%, transparent 73%)";

const PLATE_RIBBED_STYLE: React.CSSProperties = {
  background: [
    `${FASTENER_RADIAL} left 0.85cqw top 0.95cqw / 2.9cqw 2.9cqw no-repeat`,
    `${FASTENER_RADIAL} right 0.85cqw top 0.95cqw / 2.9cqw 2.9cqw no-repeat`,
    `${FASTENER_RADIAL} left 0.85cqw bottom 0.95cqw / 2.9cqw 2.9cqw no-repeat`,
    `${FASTENER_RADIAL} right 0.85cqw bottom 0.95cqw / 2.9cqw 2.9cqw no-repeat`,
    "repeating-linear-gradient(90deg, #fffcf926 0 1px, #d7d6d018 1px 2px)",
    "linear-gradient(123deg, #ecebe5 0%, #e4e3df 59%, #dcddda 100%)",
  ].join(", "),
};

const SPEAKER_GRILLE_STYLE: React.CSSProperties = {
  backgroundImage: [
    "radial-gradient(circle at 50% 50%, #202325 0 44%, #383e42 48% 51%, #c0c3c38c 56%, transparent 60%)",
    "linear-gradient(117deg, #a8afb2 5%, #929b9f 70%, #8b959a)",
  ].join(", "),
  backgroundSize: "calc(100% / 14) calc(100% / 12), auto",
};

const SPRING_KEY = {
  type: "spring" as const,
  stiffness: 760,
  damping: 36,
  mass: 0.45,
};

const TAP_PRESS = { y: 1.1 };

const CAP_SHADOW =
  "shadow-[inset_0.1cqw_0.16cqw_0.14cqw_var(--ko-cap-shine),inset_-0.16cqw_-0.2cqw_0.3cqw_#1513122c,0_0.33cqw_var(--ko-cap-edge),0.33cqw_0.63cqw_0.62cqw_#24232357] active:shadow-[inset_0_0.15cqw_0.3cqw_#110e0d55,0_0.15cqw_#19171775]";

const FOCUS_RING =
  "outline-none focus-visible:outline-[max(1.5px,0.38cqw)] focus-visible:outline-[#a74117] focus-visible:outline-offset-[0.42cqw]";

const IO_TAB_BASE =
  "relative grid min-w-0 place-items-center p-0 border-0 shadow-[inset_0.16cqw_0_#3c3d3e3b,inset_-0.16cqw_0_#22262538,inset_0_-0.16cqw_#22262538]";

const IO_DARK_JACK =
  "pt-[0.6cqw] bg-[#282627] text-[#e0dfdc] before:pointer-events-none before:absolute before:inset-x-[2.25cqw] before:top-[0.5cqw] before:h-[0.4cqw] before:border-x-[0.16cqw] before:border-[#dad8d4] before:content-['']";

export interface Ep133PadDescriptor {
  key: PadKey;
  fullLabel: string;
  alias: string;
  midi: number;
  linked?: boolean;
  deviceSelected?: boolean;
}

export interface Ep133HardwareUnitProps {
  group: GroupId;
  bpm: number;
  swing: number;
  volume: number;
  fader: number;
  faderTargetLegend: string;
  knobXTurn?: number;
  knobYTurn?: number;
  loop: boolean;
  playing: boolean;
  recordArmed: boolean;
  shiftLatched: boolean;
  keysMode: boolean;
  fxActive?: boolean;
  keyboardPads: boolean;
  highlightedPad: string | null;
  pads: readonly Ep133PadDescriptor[];
  screen: Omit<Ep133ScreenProps, "ref">;
  screenRef?: React.Ref<Ep133ScreenHandle>;
  padRefs?: React.MutableRefObject<Partial<Record<PadKey, HTMLButtonElement | null>>>;
  padLedRefs?: React.MutableRefObject<Partial<Record<PadKey, HTMLSpanElement | null>>>;
  groupLedRefs?: React.MutableRefObject<Partial<Record<GroupId, HTMLSpanElement | null>>>;
  controlTitles?: Partial<Record<Ep133ControlKey, string>>;
  onInspectControl?: (control: Ep133ControlKey | null) => void;
  onHighlightPad?: (pad: string | null) => void;
  onUnitMouseLeave?: () => void;
  onSelectGroup: (group: GroupId) => void;
  onPadPointerDown: (fullLabel: string) => void;
  onPadKeyboardClick?: (fullLabel: string) => void;
  onVolumePointerDown: (ev: React.PointerEvent<HTMLButtonElement>) => void;
  onKnobXPointerDown: (ev: React.PointerEvent<HTMLButtonElement>) => void;
  onKnobYPointerDown: (ev: React.PointerEvent<HTMLButtonElement>) => void;
  onFaderPointerDown: (ev: React.PointerEvent<HTMLDivElement>) => void;
  onFaderStep?: (delta: number) => void;
  onSoundClick: () => void;
  onMainClick: () => void;
  onTempoClick: () => void;
  onKeysClick: () => void;
  onFaderTargetClick: () => void;
  onShiftClick: () => void;
  onSampleClick: () => void;
  onTimingClick: () => void;
  onFxClick: () => void;
  onEraseClick: () => void;
  onMinusClick: () => void;
  onPlusClick: () => void;
  onRecordClick: () => void;
  onPlayClick: () => void;
}

interface SteppedKnobProps {
  variant: "white" | "orange" | "dark";
  turnDeg: number;
  ariaLabel: string;
  title: string;
  onPointerDown: (ev: React.PointerEvent<HTMLButtonElement>) => void;
  onMouseEnter?: () => void;
  onFocus?: () => void;
}

function SteppedKnob({
  variant,
  turnDeg,
  ariaLabel,
  title,
  onPointerDown,
  onMouseEnter,
  onFocus,
}: SteppedKnobProps) {
  const varsCls =
    variant === "orange"
      ? "[--ko-knob-light:#ff7545] [--ko-knob-mid:#f15a22] [--ko-knob-edge:#ae3916] [--ko-knob-mark:#7d291a]"
      : variant === "dark"
        ? "[--ko-knob-light:#50504e] [--ko-knob-mid:#262426] [--ko-knob-edge:#151415] [--ko-knob-mark:#e2dfd6]"
        : "[--ko-knob-light:#faf9f4] [--ko-knob-mid:#e5e4df] [--ko-knob-edge:#aaa9a1] [--ko-knob-mark:#666662]";

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      title={title}
      onMouseEnter={onMouseEnter}
      onFocus={onFocus}
      onPointerDown={onPointerDown}
      className={`relative h-[9.09cqw] w-[9.09cqw] cursor-ns-resize touch-none rounded-full border-0 bg-transparent p-0 ${varsCls} ${FOCUS_RING}`}
    >
      <span className="absolute inset-0 rounded-full border-[0.22cqw] border-[var(--ko-knob-edge)] bg-[linear-gradient(145deg,var(--ko-knob-light),var(--ko-knob-mid)_64%,var(--ko-knob-edge))] shadow-[inset_0_0.22cqw_0.15cqw_#fff5,0_0.48cqw_0.65cqw_#1b1b1a6b,0.24cqw_0.95cqw_1.25cqw_#26252532]" />
      <span
        className="absolute inset-[24%] rounded-full bg-[radial-gradient(circle_at_31%_24%,var(--ko-knob-light),var(--ko-knob-mid)_66%,var(--ko-knob-edge))] text-[var(--ko-knob-mark)] shadow-[inset_0_0.16cqw_0.16cqw_#fff6,0.16cqw_0.45cqw_0.36cqw_var(--ko-knob-edge),0.4cqw_0.63cqw_0.68cqw_#241b1955] transition-transform duration-75 ease-linear after:absolute after:top-[0.45cqw] after:left-1/2 after:h-[0.7cqw] after:w-[0.44cqw] after:-translate-x-1/2 after:rounded-[0.1cqw] after:bg-current after:opacity-90 after:content-['']"
        style={{ transform: `rotate(${turnDeg.toFixed(1)}deg)` }}
      />
    </button>
  );
}

interface DualKeyProps {
  topLabel: string;
  botLabel: string;
  topTone: "dark" | "orange" | "light";
  botTone: "white" | "orange" | "grey";
  botActive?: boolean;
  shiftLatched: boolean;
  ariaLabel: string;
  ariaPressed?: boolean;
  title?: string;
  gridStyle: React.CSSProperties;
  onClick: () => void;
  onMouseEnter?: () => void;
  onFocus?: () => void;
}

function DualKey({
  topLabel,
  botLabel,
  topTone,
  botTone,
  botActive = false,
  shiftLatched,
  ariaLabel,
  ariaPressed,
  title,
  gridStyle,
  onClick,
  onMouseEnter,
  onFocus,
}: DualKeyProps) {
  const topCls =
    topTone === "orange"
      ? "bg-[linear-gradient(155deg,#f86a37,#ee5723)] text-[#fff7f3]"
      : topTone === "light"
        ? "bg-[linear-gradient(156deg,#f2f0eb,#deddd8)] text-[#2d2c2b]"
        : "bg-[linear-gradient(156deg,#3a3737,#252324)] text-[#f3f2ed]";

  const botCls =
    botTone === "orange"
      ? "bg-[linear-gradient(155deg,#f86a37,#ee5723)] text-[#fff7f3]"
      : botTone === "grey"
        ? "bg-[#818e95] text-[#f7f6f3]"
        : "bg-[linear-gradient(156deg,#f2f0eb,#deddd8)] text-[#292827]";

  const showOrangeBar = shiftLatched || (botTone === "grey" && botActive);

  return (
    <motion.button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={ariaPressed}
      title={title}
      style={gridStyle}
      whileTap={TAP_PRESS}
      transition={SPRING_KEY}
      onMouseEnter={onMouseEnter}
      onFocus={onFocus}
      onClick={onClick}
      className={`grid h-[9.09cqw] w-[9.09cqw] cursor-pointer grid-rows-2 gap-0 rounded-[0.35cqw] border-0 bg-transparent p-0 text-center text-[1.6cqw] leading-none font-medium tracking-[0.015em] ${FOCUS_RING}`}
    >
      <span
        className={`z-[1] grid place-items-center rounded-[0.53cqw] border-[0.19cqw] border-[#211e1e70] p-0 shadow-[inset_0_0.17cqw_0.14cqw_#fff6,0.05cqw_0.32cqw_0.52cqw_#17151692] ${topCls}`}
      >
        {topLabel}
      </span>
      <span
        className={`grid place-items-center border-[0.14cqw] border-t-0 border-[#fff7] p-0 font-normal ${botCls} ${
          showOrangeBar ? "shadow-[inset_0_-0.38cqw_#f15a22]" : ""
        }`}
      >
        {botLabel}
      </span>
    </motion.button>
  );
}

export function Ep133HardwareUnit({
  group,
  bpm,
  swing,
  volume,
  fader,
  faderTargetLegend,
  knobXTurn,
  knobYTurn,
  loop,
  playing,
  recordArmed,
  shiftLatched,
  keysMode,
  keyboardPads,
  highlightedPad,
  pads,
  screen,
  screenRef,
  padRefs,
  padLedRefs,
  groupLedRefs,
  controlTitles,
  onInspectControl,
  onHighlightPad,
  onUnitMouseLeave,
  onSelectGroup,
  onPadPointerDown,
  onPadKeyboardClick,
  onVolumePointerDown,
  onKnobXPointerDown,
  onKnobYPointerDown,
  onFaderPointerDown,
  onFaderStep,
  onSoundClick,
  onMainClick,
  onTempoClick,
  onKeysClick,
  onFaderTargetClick,
  onShiftClick,
  onSampleClick,
  onTimingClick,
  onFxClick,
  onEraseClick,
  onMinusClick,
  onPlusClick,
  onRecordClick,
  onPlayClick,
}: Ep133HardwareUnitProps) {
  const volTurn = (volume / 100) * 270 - 135;
  const xTurn = knobXTurn ?? ((Math.min(240, Math.max(40, bpm)) - 40) / 200) * 270 - 135;
  const yTurn = knobYTurn ?? ((Math.min(75, Math.max(50, swing)) - 50) / 25) * 270 - 135;

  const inspect = (ctrl: Ep133ControlKey) => ({
    onMouseEnter: () => onInspectControl?.(ctrl),
    onFocus: () => onInspectControl?.(ctrl),
  });

  return (
    <section
      aria-label="Teenage Engineering EP-133 K.O. II interactive unit"
      onMouseLeave={onUnitMouseLeave}
      className="relative mx-auto aspect-[176/240] w-full max-w-[440px] select-none overflow-visible rounded-[2px] border border-[#868781] bg-[#d1d3d4] p-0 font-['Helvetica_Neue',Helvetica,Arial,sans-serif] shadow-[0_1px_1px_#292c2e36,0_2px_0_#a0a19b,0_9px_16px_-10px_#1a1c1db0] [container-type:inline-size]"
    >
      {/* Top I/O port edge matching orthographic EP-133 rear rim */}
      <div
        aria-hidden="true"
        className="grid h-[4.55cqw] grid-cols-[repeat(44,minmax(0,1fr))] gap-0 overflow-visible rounded-t-[1px] bg-[linear-gradient(180deg,#d9dbdb,#c3c6c6_88%,#a3a5a6)] text-center text-[1.33cqw] leading-none font-medium tracking-[0.045em] shadow-[inset_0_0.16cqw_#fcfcfa99,inset_0_-0.16cqw_#24262866]"
      >
        <span className={`${IO_TAB_BASE} col-[3/span_4] bg-[#e6e5e0] text-[#363533]`}>OUTPUT</span>
        <span className={`${IO_TAB_BASE} col-[11/span_4] bg-[#ef5b29] text-[#fff6f2]`}>INPUT</span>
        <span className={`${IO_TAB_BASE} ${IO_DARK_JACK} col-[17/span_5]`}>SYNC</span>
        <span className={`${IO_TAB_BASE} ${IO_DARK_JACK} col-[22/span_5]`}>MIDI</span>
        <span className={`${IO_TAB_BASE} col-[33/span_4] bg-[#879097] text-[#f6f6f4]`}>USB</span>
        <span className={`${IO_TAB_BASE} col-[37/-1] bg-transparent text-[#3a3937]`}>
          POWER
          <i className="pointer-events-none absolute top-[-2.7cqw] right-[6.85cqw] z-[1] h-[3.05cqw] w-[4.35cqw] rounded-t-[0.45cqw] border-[0.18cqw] border-[#b9411b] bg-[linear-gradient(#fb7040,#e75122)] shadow-[inset_0.35cqw_0_#ff9270,0_0.15cqw_0.4cqw_#41291e50]" />
        </span>
      </div>

      {/* Upper ribbed aluminum faceplate with corner fasteners + 14x12 speaker grille */}
      <div className="grid h-[27.28cqw] grid-cols-[68.16%_minmax(0,1fr)] border-0 bg-[#e4e3df]">
        <div
          className="flex min-w-0 flex-col justify-between px-[4.55cqw] pt-[4.1cqw] pb-[0.95cqw] shadow-[inset_0_0.16cqw_0.3cqw_#fffe,inset_-0.18cqw_0_#b0b1aad0]"
          style={PLATE_RIBBED_STYLE}
        >
          <div className="flex flex-col leading-none">
            <span className="text-[5.7cqw]/[0.98] font-light tracking-[0.035em] text-[#252321]">K.O. II</span>
            <span className="mt-[0.4cqw] text-[2.85cqw]/[1.05] font-medium tracking-normal text-[#dc5127]">
              サンプラー
            </span>
          </div>
          <div className="m-0 whitespace-nowrap text-[2.48cqw]/[1.15] font-normal tracking-[0.005em] text-[#302f2e]">
            128 MB SAMPLER COMPOSER
          </div>
        </div>

        <div
          aria-hidden="true"
          className="block border-0 p-0 shadow-[inset_0.22cqw_0.12cqw_0.32cqw_#14191c64,inset_0_-0.14cqw_#191b1c75]"
          style={SPEAKER_GRILLE_STYLE}
        />
      </div>

      {/* Edge-to-edge glossy Super Segment hybrid screen */}
      <Ep133Screen ref={screenRef} {...screen} />

      {/* Lower 7-column molded control deck */}
      <div className="relative grid grid-cols-[repeat(7,minmax(0,9.09cqw))] grid-rows-[9.09cqw_repeat(4,4.545cqw_9.09cqw)] items-center gap-x-[4.545cqw] gap-y-0 px-[4.545cqw] pt-[4.545cqw] pb-0">
        {/* Silkscreen bracket lines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[1.45cqw] right-[4.55cqw] left-1/2 flex h-[1.9cqw] items-center justify-end gap-[0.7cqw] border-t-[0.16cqw] border-l-[0.16cqw] border-[#85898a] text-[1.48cqw] leading-none font-medium tracking-[0.02em] text-[#5b5c5b]"
        >
          <span className="-mt-[1.85cqw] bg-[#d1d3d4] px-[0.7cqw]">BPM</span>
          <i className="flex-[0_0_5.7cqw] bg-transparent" />
          <span className="-mt-[1.85cqw] bg-[#d1d3d4] px-[0.7cqw]">METRONOME</span>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[9.05cqw] left-[70.35%] h-[11.3cqw] w-[2cqw] border-[0.16cqw] border-r-0 border-[#c94c26] text-[1.48cqw] leading-none font-medium tracking-[0.02em] text-[#c94c26]"
        >
          <span className="absolute top-1/2 left-0 -translate-x-1/2 -translate-y-1/2 rotate-180 bg-[#d1d3d4] py-[0.5cqw] [writing-mode:vertical-rl]">
            GAIN
          </span>
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-[9.05cqw] right-[2.12cqw] h-[11.3cqw] w-[2cqw] border-[0.16cqw] border-l-0 border-[#45484a] text-[1.48cqw] leading-none font-medium tracking-[0.02em] text-[#45484a]"
        >
          <span className="absolute top-1/2 right-0 translate-x-1/2 -translate-y-1/2 bg-[#d1d3d4] py-[0.5cqw] [writing-mode:vertical-rl]">
            SWING
          </span>
        </div>

        {/* Row 1: VOLUME, dual mode keys, X knob, Y knob */}
        <div
          className="relative grid h-[9.09cqw] w-[9.09cqw] place-items-center"
          style={{ gridColumn: 1, gridRow: 1 }}
        >
          <span className="absolute top-[-2.8cqw] text-[1.48cqw] leading-none font-medium tracking-[0.02em] text-[#4a4b49]">
            VOLUME
          </span>
          <SteppedKnob
            variant="white"
            turnDeg={volTurn}
            ariaLabel="Master Volume"
            title={`Volume ${volume}% (drag vertically)`}
            onPointerDown={onVolumePointerDown}
            {...inspect("volume")}
          />
        </div>

        <DualKey
          topLabel="SOUND"
          botLabel="EDIT"
          topTone="dark"
          botTone="white"
          shiftLatched={shiftLatched}
          ariaLabel="Sound / Edit"
          title={controlTitles?.sound}
          gridStyle={{ gridColumn: 2, gridRow: 1 }}
          onClick={onSoundClick}
          {...inspect("sound")}
        />

        <DualKey
          topLabel="MAIN"
          botLabel="COMMIT"
          topTone="dark"
          botTone="orange"
          shiftLatched={shiftLatched}
          ariaLabel="Main / Commit"
          title={controlTitles?.main}
          gridStyle={{ gridColumn: 3, gridRow: 1 }}
          onClick={onMainClick}
          {...inspect("main")}
        />

        <DualKey
          topLabel="TEMPO"
          botLabel="LOOP"
          topTone="dark"
          botTone="grey"
          botActive={loop}
          shiftLatched={shiftLatched}
          ariaLabel="Toggle pattern loop"
          ariaPressed={loop}
          title={controlTitles?.tempo ?? "Tempo / Toggle Loop"}
          gridStyle={{ gridColumn: 4, gridRow: 1 }}
          onClick={onTempoClick}
          {...inspect("tempo")}
        />

        <div
          className="relative grid h-[9.09cqw] w-[9.09cqw] place-items-center"
          style={{ gridColumn: 6, gridRow: 1 }}
        >
          <SteppedKnob
            variant="orange"
            turnDeg={xTurn}
            ariaLabel="Knob X: BPM"
            title={`BPM ${Math.round(bpm)} (drag vertically)`}
            onPointerDown={onKnobXPointerDown}
            {...inspect("knobX")}
          />
          <span className="absolute top-[calc(100%+1.03cqw)] min-w-[2.2cqw] rounded-[0.34cqw] bg-[#f15a22] px-[0.35cqw] pt-[0.35cqw] pb-[0.26cqw] text-center text-[1.5cqw] leading-none font-medium text-[#fff6f2]">
            X
          </span>
        </div>

        <div
          className="relative grid h-[9.09cqw] w-[9.09cqw] place-items-center"
          style={{ gridColumn: 7, gridRow: 1 }}
        >
          <SteppedKnob
            variant="dark"
            turnDeg={yTurn}
            ariaLabel="Knob Y: Swing"
            title={`Swing ${swing}% (drag vertically)`}
            onPointerDown={onKnobYPointerDown}
            {...inspect("knobY")}
          />
          <span className="absolute top-[calc(100%+1.03cqw)] min-w-[2.2cqw] rounded-[0.34cqw] bg-[#232221] px-[0.35cqw] pt-[0.35cqw] pb-[0.26cqw] text-center text-[1.5cqw] leading-none font-medium text-[#e6e5e0]">
            Y
          </span>
        </div>

        {/* Pad Rows + Group Column + Row Parameter Legends + Recessed SMD LEDs */}
        {PAD_ROWS.map((rowKeys, rowIdx) => {
          const labelRow = 2 + rowIdx * 2;
          const keyRow = labelRow + 1;
          const rowGroup = GROUPS[rowIdx] ?? "A";
          const legends = ROW_LABELS[rowIdx] ?? ["", "", ""];
          const groupLinked = Boolean(highlightedPad?.startsWith(rowGroup) && group !== rowGroup);
          const rowPads = rowKeys.map((key, colIdx) => ({
            key,
            colIdx,
            desc: pads.find((p) => p.key === key),
          }));

          return (
            <div key={rowGroup} className="contents">
              {/* Group LED */}
              <div
                className="flex items-center overflow-hidden pl-[1.95cqw]"
                style={{ gridColumn: 2, gridRow: labelRow }}
              >
                <span
                  ref={(el) => {
                    if (groupLedRefs) groupLedRefs.current[rowGroup] = el;
                  }}
                  className={`h-[1.34cqw] w-[1.34cqw] shrink-0 rounded-full bg-[radial-gradient(circle_at_40%_36%,#333433_43%,#161716_82%)] shadow-[0_0.13cqw_#f6f5efb2,inset_0_0.18cqw_0.24cqw_#05050599] transition-[background,box-shadow] duration-75 [&.on]:bg-[radial-gradient(circle_at_39%_34%,#ffe6b7,#ff7a40_55%,#e34919)] [&.on]:shadow-[0_0_0.9cqw_#ff6a4294] ${
                    group === rowGroup ? "on" : ""
                  }`}
                />
              </div>

              {/* Pad parameter dots + silkscreen names */}
              {legends.map((legend, colIdx) => {
                const keyForLegend = rowKeys[colIdx];
                const isFaderTarget = faderTargetLegend === legend;
                return (
                  <div
                    key={`${rowGroup}-${legend}`}
                    className={`flex items-center gap-[1.55cqw] overflow-hidden pl-[1.95cqw] whitespace-nowrap text-[1.48cqw] leading-none font-medium tracking-[0.02em] ${
                      isFaderTarget ? "text-[#bd451d]" : "text-[#404142]"
                    }`}
                    style={{ gridColumn: 3 + colIdx, gridRow: labelRow }}
                  >
                    <span
                      ref={(el) => {
                        if (padLedRefs && keyForLegend) padLedRefs.current[keyForLegend] = el;
                      }}
                      className="h-[1.34cqw] w-[1.34cqw] shrink-0 rounded-full bg-[radial-gradient(circle_at_40%_36%,#333433_43%,#161716_82%)] shadow-[0_0.13cqw_#f6f5efb2,inset_0_0.18cqw_0.24cqw_#05050599] transition-[background,box-shadow] duration-75 [&.on]:bg-[radial-gradient(circle_at_39%_34%,#ffe6b7,#ff7a40_55%,#e34919)] [&.on]:shadow-[0_0_0.9cqw_#ff6a4294] [&.press]:bg-[radial-gradient(circle_at_39%_34%,#e5f7ff,#78c6ef_55%,#418fb6)] [&.press]:shadow-[0_0_0.9cqw_#69baf09e]"
                    />
                    <span>{legend}</span>
                  </div>
                );
              })}

              {/* Group button A..D */}
              <motion.button
                type="button"
                aria-label={`Select group ${rowGroup}`}
                aria-pressed={group === rowGroup}
                title={`Show group ${rowGroup} on the pads (notes ${GROUP_BASE[rowGroup]}–${GROUP_BASE[rowGroup] + 11})`}
                style={{ gridColumn: 2, gridRow: keyRow }}
                whileTap={TAP_PRESS}
                transition={SPRING_KEY}
                onClick={() => onSelectGroup(rowGroup)}
                {...inspect("group")}
                className={`flex h-[9.09cqw] w-[9.09cqw] cursor-pointer flex-col items-start justify-between rounded-[0.57cqw] border-[0.2cqw] border-[var(--ko-cap-rim)] bg-[linear-gradient(154deg,var(--ko-cap-top),var(--ko-cap-bottom)_89%)] p-[1.1cqw_1.08cqw_0.9cqw] text-[#f8f7f4] [--ko-cap-rim:#687177] [--ko-cap-shine:#fffc] [--ko-cap-top:#aeb6b9] [--ko-cap-bottom:#969fa4] [--ko-cap-edge:#6f797e] ${CAP_SHADOW} ${FOCUS_RING} ${
                  group === rowGroup
                    ? "outline-[0.24cqw] outline-[#ee5923] -outline-offset-[0.32cqw]"
                    : groupLinked
                      ? "outline-[0.28cqw] outline-[#5eacd1] -outline-offset-[0.32cqw]"
                      : ""
                }`}
              >
                <span className="text-[2.85cqw] leading-none font-normal tracking-[-0.035em]">
                  {rowGroup}
                </span>
                <svg
                  className="h-[2.2cqw] w-[2.2cqw] self-end text-[#f8f7f0]"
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
              </motion.button>

              {/* 3 numeric/musical pads in this row */}
              {rowPads.map(({ key, colIdx, desc }) => {
                const fullLabel = desc?.fullLabel ?? `${group}${key}`;
                const alias = desc?.alias ?? "";
                const midi = desc?.midi ?? padToNote(fullLabel);
                const musicalNote = midi >= 0 ? noteName(midi) : "";
                const subLabel = keysMode ? `${musicalNote}${alias ? ` · ${alias}` : ""}` : alias;
                const kbdKey = KBD_BY_PAD_KEY[key];
                const isLinked = Boolean(desc?.linked);
                const isDeviceSelected = Boolean(desc?.deviceSelected);

                return (
                  <motion.button
                    key={key}
                    ref={(el) => {
                      if (padRefs) padRefs.current[key] = el;
                    }}
                    type="button"
                    aria-label={`Pad ${fullLabel}${alias ? ` (${alias})` : ""}, MIDI ${midi}`}
                    title={`${fullLabel} · note ${midi}${alias ? ` · ${alias}` : ""}`}
                    style={{ gridColumn: 3 + colIdx, gridRow: keyRow }}
                    whileTap={TAP_PRESS}
                    transition={SPRING_KEY}
                    onMouseEnter={() => {
                      onInspectControl?.("pad");
                      onHighlightPad?.(fullLabel);
                    }}
                    onMouseLeave={() => {
                      if (highlightedPad === fullLabel) onHighlightPad?.(null);
                    }}
                    onFocus={() => onInspectControl?.("pad")}
                    onPointerDown={(ev) => {
                      ev.preventDefault();
                      onPadPointerDown(fullLabel);
                    }}
                    onClick={(ev) => {
                      if (ev.detail === 0) onPadKeyboardClick?.(fullLabel);
                    }}
                    className={`group/pad relative flex h-[9.09cqw] w-[9.09cqw] cursor-pointer flex-col items-start justify-between overflow-hidden rounded-[0.57cqw] border-[0.2cqw] border-[var(--ko-cap-rim)] bg-[linear-gradient(154deg,var(--ko-cap-top),var(--ko-cap-bottom)_89%)] p-[1.1cqw_1.08cqw_0.9cqw] text-left text-[#f2f1ec] [--ko-cap-rim:#191718] [--ko-cap-shine:#fff3] [--ko-cap-top:#393636] [--ko-cap-bottom:#242123] [--ko-cap-edge:#171516] ${CAP_SHADOW} ${FOCUS_RING} ${
                      isLinked
                        ? "linked outline-[0.24cqw] outline-[#ee5923] -outline-offset-[0.32cqw]"
                        : isDeviceSelected
                          ? "device-selected outline-[0.28cqw] outline-[#5eacd1] -outline-offset-[0.32cqw]"
                          : ""
                    } [&.lit]:text-[#fff5ea] [&.lit]:outline-[0.36cqw] [&.lit]:outline-[#ff874c] [&.lit]:-outline-offset-[0.39cqw] [&.lit]:[--ko-cap-top:color-mix(in_srgb,#f15a22_calc(var(--level,0)*64%),#3b3737)] [&.lit]:[--ko-cap-bottom:color-mix(in_srgb,#aa3e18_calc(var(--level,0)*61%),#252124)] [&.pressed]:text-[#fff5ea] [&.pressed]:outline-[0.36cqw] [&.pressed]:outline-[#81d4f9] [&.pressed]:-outline-offset-[0.39cqw] [&.pressed]:[--ko-cap-top:#41657a] [&.pressed]:[--ko-cap-bottom:#304b5e]`}
                  >
                    {keyboardPads ? (
                      <span
                        aria-hidden="true"
                        className="absolute top-[0.75cqw] right-[0.7cqw] rounded-[0.3cqw] bg-white/15 px-[0.4cqw] py-[0.24cqw] font-mono text-[1.5cqw] leading-none font-bold text-[#f2f1ec] group-[.lit]/pad:text-[#fff5ea]"
                      >
                        {kbdKey}
                      </span>
                    ) : null}
                    <span
                      className={`leading-none font-normal tracking-[-0.035em] ${
                        key === "Enter" ? "text-[1.66cqw] tracking-normal" : "text-[2.85cqw]"
                      }`}
                    >
                      {keysMode ? musicalNote : key === "Enter" ? "ENTER" : key}
                    </span>
                    <span className="w-full truncate text-[1.5cqw] leading-none font-medium text-[#bdb9b1] group-[.lit]/pad:text-[#fff5ea]">
                      {subLabel}
                    </span>
                  </motion.button>
                );
              })}
            </div>
          );
        })}

        {/* Left column: KEYS, FADER, vertical slider well, SHIFT */}
        <motion.button
          type="button"
          aria-label="Keys chromatic mode"
          aria-pressed={keysMode}
          title={controlTitles?.keys}
          style={{ gridColumn: 1, gridRow: 3 }}
          whileTap={TAP_PRESS}
          transition={SPRING_KEY}
          onClick={onKeysClick}
          {...inspect("keys")}
          className={`grid h-[4.45cqw] w-[9.09cqw] cursor-pointer place-items-center self-start rounded-[0.57cqw] border-[0.2cqw] border-[var(--ko-cap-rim)] bg-[linear-gradient(154deg,var(--ko-cap-top),var(--ko-cap-bottom)_89%)] p-0 text-[1.5cqw] leading-none font-medium tracking-[0.01em] text-[#f0efe9] [--ko-cap-rim:#191718] [--ko-cap-shine:#fff3] [--ko-cap-top:#393636] [--ko-cap-bottom:#242123] [--ko-cap-edge:#171516] ${CAP_SHADOW} ${FOCUS_RING} ${
            keysMode ? "outline-[0.24cqw] outline-[#ee5923] -outline-offset-[0.32cqw]" : ""
          }`}
        >
          KEYS
        </motion.button>

        <motion.button
          type="button"
          aria-label="Fader target"
          title={controlTitles?.fader}
          style={{ gridColumn: 1, gridRow: 5 }}
          whileTap={TAP_PRESS}
          transition={SPRING_KEY}
          onClick={onFaderTargetClick}
          {...inspect("fader")}
          className={`z-10 -mt-[4.545cqw] grid h-[4.45cqw] w-[9.09cqw] cursor-pointer place-items-center self-start rounded-[0.57cqw] border-[0.2cqw] border-[var(--ko-cap-rim)] bg-[linear-gradient(154deg,var(--ko-cap-top),var(--ko-cap-bottom)_89%)] p-0 text-[1.5cqw] leading-none font-medium tracking-[0.01em] text-[#f0efe9] [--ko-cap-rim:#191718] [--ko-cap-shine:#fff3] [--ko-cap-top:#393636] [--ko-cap-bottom:#242123] [--ko-cap-edge:#171516] ${CAP_SHADOW} ${FOCUS_RING}`}
        >
          FADER
        </motion.button>

        <div
          style={{ gridColumn: 1, gridRow: "5 / 9" }}
          role="slider"
          tabIndex={0}
          aria-label="Group Fader"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={fader}
          title={`${faderTargetLegend} ${fader}% (drag vertically)`}
          onPointerDown={onFaderPointerDown}
          onKeyDown={(ev) => {
            if (ev.key === "ArrowUp") {
              ev.preventDefault();
              onFaderStep?.(5);
            }
            if (ev.key === "ArrowDown") {
              ev.preventDefault();
              onFaderStep?.(-5);
            }
          }}
          {...inspect("faderSlider")}
          className={`relative h-[22.3cqw] min-h-0 w-full cursor-ns-resize touch-none self-end before:absolute before:inset-x-[0.55cqw] before:top-1/2 before:h-[0.18cqw] before:bg-[#535759] before:content-[''] ${FOCUS_RING}`}
        >
          <div className="pointer-events-none absolute inset-y-0 left-1/2 w-[1.12cqw] -translate-x-1/2 rounded-[0.65cqw] bg-[#282627] shadow-[inset_0.18cqw_0.25cqw_0.34cqw_#110d0eae,0.15cqw_0.1cqw_#fafaf587]" />
          <div
            className="pointer-events-none absolute left-1/2 h-[4.53cqw] w-[4.53cqw] -translate-x-1/2 -translate-y-1/2 rounded-full border-[0.23cqw] border-[#566066] bg-[radial-gradient(circle_at_33%_26%,#bcc5ca,#9da7ac_63%,#79868b)] shadow-[inset_0_0.2cqw_0.2cqw_#f5f7f7c2,0.25cqw_0.48cqw_0.65cqw_#2b2e30a6]"
            style={{ top: `${Math.round((1 - fader / 100) * 76 + 12)}%` }}
          />
        </div>

        <motion.button
          type="button"
          aria-label="Shift modifier"
          aria-pressed={shiftLatched}
          title={controlTitles?.shift}
          style={{ gridColumn: 1, gridRow: 9 }}
          whileTap={TAP_PRESS}
          transition={SPRING_KEY}
          onClick={onShiftClick}
          {...inspect("shift")}
          className={`grid h-[4.45cqw] w-[9.09cqw] cursor-pointer place-items-center self-end rounded-[0.57cqw] border-[0.2cqw] border-[var(--ko-cap-rim)] bg-[linear-gradient(154deg,var(--ko-cap-top),var(--ko-cap-bottom)_89%)] p-0 text-[1.5cqw] leading-none font-medium tracking-[0.01em] [--ko-cap-rim:#687177] [--ko-cap-shine:#fffc] [--ko-cap-top:#aeb6b9] [--ko-cap-bottom:#969fa4] [--ko-cap-edge:#6f797e] ${CAP_SHADOW} ${FOCUS_RING} ${
            shiftLatched
              ? "text-[#241f1e] outline-[0.24cqw] outline-[#ee5923] -outline-offset-[0.32cqw]"
              : "text-[#f8f7f4]"
          }`}
        >
          SHIFT
        </motion.button>

        {/* Right function & transport columns */}
        <DualKey
          topLabel="SAMPLE"
          botLabel="CHOP"
          topTone="orange"
          botTone="white"
          shiftLatched={shiftLatched}
          ariaLabel="Sample / Chop"
          title={controlTitles?.sample}
          gridStyle={{ gridColumn: 6, gridRow: 3 }}
          onClick={onSampleClick}
          {...inspect("sample")}
        />

        <DualKey
          topLabel="TIMING"
          botLabel="CORRECT"
          topTone="dark"
          botTone="white"
          shiftLatched={shiftLatched}
          ariaLabel="Timing / Correct"
          title={controlTitles?.timing}
          gridStyle={{ gridColumn: 7, gridRow: 3 }}
          onClick={onTimingClick}
          {...inspect("timing")}
        />

        <DualKey
          topLabel="FX"
          botLabel="OUTPUT"
          topTone="dark"
          botTone="white"
          shiftLatched={shiftLatched}
          ariaLabel="FX / Output"
          title={controlTitles?.fx}
          gridStyle={{ gridColumn: 6, gridRow: 5 }}
          onClick={onFxClick}
          {...inspect("fx")}
        />

        <DualKey
          topLabel="ERASE"
          botLabel="SYSTEM"
          topTone="light"
          botTone="white"
          shiftLatched={shiftLatched}
          ariaLabel="Erase / System"
          title={controlTitles?.erase}
          gridStyle={{ gridColumn: 7, gridRow: 5 }}
          onClick={onEraseClick}
          {...inspect("erase")}
        />

        <motion.button
          type="button"
          aria-label="Tempo minus 1"
          title="Tempo −1"
          style={{ gridColumn: 6, gridRow: 7 }}
          whileTap={TAP_PRESS}
          transition={SPRING_KEY}
          onClick={onMinusClick}
          {...inspect("minus")}
          className={`grid h-[9.09cqw] w-[9.09cqw] cursor-pointer place-items-center rounded-[0.57cqw] border-[0.2cqw] border-[var(--ko-cap-rim)] bg-[linear-gradient(154deg,var(--ko-cap-top),var(--ko-cap-bottom)_89%)] p-0 text-[4.05cqw] leading-none font-light text-[#363533] [--ko-cap-rim:#898a83] [--ko-cap-shine:#ffffffe6] [--ko-cap-top:#f3f1eb] [--ko-cap-bottom:#dddcd6] [--ko-cap-edge:#8a8c85] ${CAP_SHADOW} ${FOCUS_RING}`}
        >
          −
        </motion.button>

        <motion.button
          type="button"
          aria-label="Tempo plus 1"
          title="Tempo +1"
          style={{ gridColumn: 7, gridRow: 7 }}
          whileTap={TAP_PRESS}
          transition={SPRING_KEY}
          onClick={onPlusClick}
          {...inspect("plus")}
          className={`grid h-[9.09cqw] w-[9.09cqw] cursor-pointer place-items-center rounded-[0.57cqw] border-[0.2cqw] border-[var(--ko-cap-rim)] bg-[linear-gradient(154deg,var(--ko-cap-top),var(--ko-cap-bottom)_89%)] p-0 text-[4.05cqw] leading-none font-light text-[#363533] [--ko-cap-rim:#898a83] [--ko-cap-shine:#ffffffe6] [--ko-cap-top:#f3f1eb] [--ko-cap-bottom:#dddcd6] [--ko-cap-edge:#8a8c85] ${CAP_SHADOW} ${FOCUS_RING}`}
        >
          +
        </motion.button>

        {/* Record & Play recessed SMD LEDs */}
        <div className="flex items-center justify-between px-[1.55cqw]" style={{ gridColumn: 6, gridRow: 8 }}>
          <span
            className={`h-[1.34cqw] w-[1.34cqw] shrink-0 rounded-full bg-[radial-gradient(circle_at_40%_36%,#333433_43%,#161716_82%)] shadow-[0_0.13cqw_#f6f5efb2,inset_0_0.18cqw_0.24cqw_#05050599] transition-[background,box-shadow] duration-75 [&.on]:bg-[radial-gradient(circle_at_39%_34%,#ffe6b7,#ff7a40_55%,#e34919)] [&.on]:shadow-[0_0_0.9cqw_#ff6a4294] ${
              recordArmed ? "on" : ""
            }`}
          />
          <span
            className={`h-[1.34cqw] w-[1.34cqw] shrink-0 rounded-full bg-[radial-gradient(circle_at_40%_36%,#333433_43%,#161716_82%)] shadow-[0_0.13cqw_#f6f5efb2,inset_0_0.18cqw_0.24cqw_#05050599] transition-[background,box-shadow] duration-75 [&.on]:bg-[radial-gradient(circle_at_39%_34%,#ffe6b7,#ff7a40_55%,#e34919)] [&.on]:shadow-[0_0_0.9cqw_#ff6a4294] ${
              playing ? "on" : ""
            }`}
          />
        </div>

        <motion.button
          type="button"
          aria-label="Record step arm"
          aria-pressed={recordArmed}
          title={controlTitles?.record}
          style={{ gridColumn: 6, gridRow: 9 }}
          whileTap={TAP_PRESS}
          transition={SPRING_KEY}
          onClick={onRecordClick}
          {...inspect("record")}
          className={`flex h-[9.09cqw] w-[9.09cqw] cursor-pointer items-start justify-start rounded-[0.57cqw] border-[0.2cqw] border-[var(--ko-cap-rim)] bg-[linear-gradient(154deg,var(--ko-cap-top),var(--ko-cap-bottom)_89%)] p-[1.16cqw_1.12cqw] text-[1.6cqw] leading-none font-medium tracking-[0.012em] text-[#fff6f2] [--ko-cap-rim:#b74920] [--ko-cap-shine:#ffd7afcc] [--ko-cap-top:#fb6b36] [--ko-cap-bottom:#ee5522] [--ko-cap-edge:#a33816] ${CAP_SHADOW} ${FOCUS_RING} ${
            recordArmed ? "outline-[0.24cqw] outline-[#fff1dd] -outline-offset-[0.32cqw]" : ""
          }`}
        >
          RECORD
        </motion.button>

        <motion.button
          type="button"
          aria-label={playing ? "Stop playback" : "Play pattern"}
          title={controlTitles?.play ?? "Play or stop pattern (Space)"}
          style={{ gridColumn: 7, gridRow: 9 }}
          whileTap={TAP_PRESS}
          transition={SPRING_KEY}
          onClick={onPlayClick}
          {...inspect("play")}
          className={`flex h-[9.09cqw] w-[9.09cqw] cursor-pointer items-start justify-start rounded-[0.57cqw] border-[0.2cqw] border-[var(--ko-cap-rim)] bg-[linear-gradient(154deg,var(--ko-cap-top),var(--ko-cap-bottom)_89%)] p-[1.16cqw_1.12cqw] text-[1.6cqw] leading-none font-medium tracking-[0.012em] text-[#f4f4f1] [--ko-cap-rim:#59676c] [--ko-cap-shine:#e5e8e8bb] [--ko-cap-top:#98a5ac] [--ko-cap-bottom:#7e8c93] [--ko-cap-edge:#59666a] ${CAP_SHADOW} ${FOCUS_RING} ${
            playing ? "outline-[0.24cqw] outline-[#ee5923] -outline-offset-[0.32cqw]" : ""
          }`}
        >
          PLAY
        </motion.button>
      </div>
    </section>
  );
}
