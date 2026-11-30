"use client";

import type { GroupId } from "@ep133/core/device";
import { useCallback, useEffect, useImperativeHandle, useRef } from "react";
import { SCREEN_LAYERS, type ScreenLayerId } from "./ep133-screen-data";
import type { ScreenPreviewOverlay } from "./tutorial-types";

export interface Ep133ScreenHandle {
  setDisplay: (text: string) => void;
  setGroupLevels: (levels: Record<GroupId, number>) => void;
  blinkGroup: (group: GroupId) => void;
  setStatusText: (text: string) => void;
}

export interface Ep133ScreenProps {
  ref?: React.Ref<Ep133ScreenHandle>;
  activeGroup: GroupId;
  playing: boolean;
  loop: boolean;
  connected: boolean;
  browserSound: boolean;
  activeMode: "main" | "tempo" | "sound" | null;
  bpmActive?: boolean;
  swingActive: boolean;
  faderActive: boolean;
  dialXActive: boolean;
  dialYActive: boolean;
  keysActive?: boolean;
  recordActive?: boolean;
  fxActive?: boolean;
  shiftActive?: boolean;
  defaultStatus?: string;
  previewOverlay?: ScreenPreviewOverlay | null;
}

// Segments a..g bitmask per character (a=top, b=tr, c=br, d=bottom, e=bl, f=tl, g=mid)
const SEG_MASKS: Record<string, number> = {
  "0": 0b0111111,
  "1": 0b0000110,
  "2": 0b1011011,
  "3": 0b1001111,
  "4": 0b1100110,
  "5": 0b1101101,
  "6": 0b1111101,
  "7": 0b0000111,
  "8": 0b1111111,
  "9": 0b1101111,
  A: 0b1110111,
  b: 0b1111100,
  C: 0b0111001,
  c: 0b1011000,
  d: 0b1011110,
  E: 0b1111001,
  F: 0b1110001,
  H: 0b1110110,
  L: 0b0111000,
  n: 0b1010100,
  o: 0b1011100,
  P: 0b1110011,
  r: 0b1010000,
  S: 0b1101101,
  t: 0b1111000,
  U: 0b0111110,
  V: 0b0111110,
  "-": 0b1000000,
  " ": 0b0000000,
};

// Segment polygon geometry inside a 32x54 unit digit box (rendered in x: 336..470, y: 51..116)
const DIGIT_SEGS = [
  { id: "a", idx: 0, d: "M5 1H27L23 6H9Z" },
  { id: "b", idx: 1, d: "M28 3L31 7V24L27 26L24 23V8Z" },
  { id: "c", idx: 2, d: "M27 28L31 30V47L28 51L24 46V31Z" },
  { id: "d", idx: 3, d: "M9 48H23L27 53H5Z" },
  { id: "e", idx: 4, d: "M5 28L8 31V46L4 51L1 47V30Z" },
  { id: "f", idx: 5, d: "M4 3L8 8V23L5 26L1 24V7Z" },
  { id: "g", idx: 6, d: "M6 27L9 24H23L26 27L23 30H9Z" },
] as const;

const DIGIT_SLOTS = [
  { id: "d0", idx: 0, x: 339 },
  { id: "d1", idx: 1, x: 382 },
  { id: "d2", idx: 2, x: 425 },
] as const;

const DOT_SLOTS = [
  { id: "dot0", idx: 0, cx: 376.5 },
  { id: "dot1", idx: 1, cx: 419.5 },
] as const;

function parseDisplayString(raw: string): { chars: [string, string, string]; dots: [boolean, boolean] } {
  const chars: string[] = [];
  const dots: [boolean, boolean] = [false, false];

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i] ?? " ";
    if (ch === ".") {
      if (chars.length === 1) dots[0] = true;
      else if (chars.length === 2) dots[1] = true;
      continue;
    }
    if (chars.length < 3) chars.push(ch);
  }

  while (chars.length < 3) chars.unshift(" ");
  return {
    chars: [chars[0] ?? " ", chars[1] ?? " ", chars[2] ?? " "],
    dots,
  };
}

const LAYER_ORDER: readonly ScreenLayerId[] = [
  "ambient",
  "dialX",
  "dialY",
  "batteryIcon",
  "keysIcon",
  "faderIcon",
  "syncIcon",
  "midiIcon",
  "barBadge",
  "bpmBadge",
  "metronomeIcon",
  "stereoIcon",
  "recIcon",
  "playIcon",
  "loopIcon",
  "fxIcon",
  "modeSound",
  "modeMain",
  "modeTempo",
  "modeSystem",
  "swingIcon",
  "groupA",
  "groupB",
  "groupC",
  "groupD",
  "meterA",
  "meterB",
  "meterC",
  "meterD",
  "rightMeterTop",
  "rightMeterMid",
  "rightMeterBot",
];

export function Ep133Screen({
  ref,
  activeGroup,
  playing,
  loop,
  connected,
  browserSound,
  activeMode,
  bpmActive,
  swingActive,
  faderActive,
  dialXActive,
  dialYActive,
  keysActive = false,
  recordActive = false,
  fxActive = false,
  shiftActive = false,
  defaultStatus = "ready",
  previewOverlay = null,
}: Ep133ScreenProps) {
  const segRefs = useRef<(SVGPathElement | null)[][]>([[], [], []]);
  const dotRefs = useRef<(SVGCircleElement | null)[]>([]);
  const layerRefs = useRef<Partial<Record<ScreenLayerId, SVGGElement | null>>>({});
  const statusRef = useRef<HTMLDivElement>(null);
  const lastLiveDisplayRef = useRef<string>("");
  const lastLiveStatusRef = useRef<string>(defaultStatus);
  const previewOverlayRef = useRef<ScreenPreviewOverlay | null>(previewOverlay);

  const renderDigits = useCallback((text: string, isPreview: boolean) => {
    const { chars, dots } = parseDisplayString(text);
    const activeFill = isPreview ? "#dda574" : "#ffffff";
    for (let d = 0; d < 3; d++) {
      const ch = chars[d] ?? " ";
      const mask = SEG_MASKS[ch] ?? SEG_MASKS[ch.toUpperCase()] ?? 0;
      const digitEls = segRefs.current[d] ?? [];
      for (let s = 0; s < 7; s++) {
        const el = digitEls[s];
        if (!el) continue;
        const on = Boolean(mask & (1 << s));
        el.setAttribute("fill", on ? activeFill : "#1e1c1a");
        el.setAttribute("opacity", on ? "1" : "0.55");
      }
    }
    for (let i = 0; i < 2; i++) {
      const dotEl = dotRefs.current[i];
      if (!dotEl) continue;
      const on = dots[i] ?? false;
      dotEl.setAttribute("fill", on ? activeFill : "#1e1c1a");
      dotEl.setAttribute("opacity", on ? "1" : "0.55");
    }
  }, []);

  useEffect(() => {
    previewOverlayRef.current = previewOverlay ?? null;
    if (previewOverlay) {
      renderDigits(previewOverlay.digits, true);
      if (statusRef.current) {
        statusRef.current.textContent = previewOverlay.caption;
      }
    } else {
      renderDigits(lastLiveDisplayRef.current, false);
      if (statusRef.current) {
        statusRef.current.textContent = lastLiveStatusRef.current;
      }
    }
  }, [previewOverlay, renderDigits]);

  useImperativeHandle(
    ref,
    () => ({
      setDisplay: (text: string) => {
        lastLiveDisplayRef.current = text;
        if (previewOverlayRef.current) return;
        renderDigits(text, false);
      },
      setGroupLevels: (levels: Record<GroupId, number>) => {
        const applyMeter = (layerId: ScreenLayerId, lvl: number) => {
          const g = layerRefs.current[layerId];
          if (!g) return;
          const clamped = Math.max(0, Math.min(1, lvl));
          g.style.opacity = clamped > 0.04 ? (0.35 + clamped * 0.65).toFixed(2) : "0.14";
        };
        applyMeter("meterA", levels.A);
        applyMeter("meterB", levels.B);
        applyMeter("meterC", levels.C);
        applyMeter("meterD", levels.D);

        const peak = Math.max(levels.A, levels.B, levels.C, levels.D);
        applyMeter("rightMeterBot", Math.min(1, peak * 1.4));
        applyMeter("rightMeterMid", Math.max(0, (peak - 0.3) * 1.5));
        applyMeter("rightMeterTop", Math.max(0, (peak - 0.65) * 2.8));
      },
      blinkGroup: (group: GroupId) => {
        const id = `group${group}` as ScreenLayerId;
        const el = layerRefs.current[id];
        if (!el) return;
        el.classList.remove("ko-svg-blink");
        void el.getBoundingClientRect();
        el.classList.add("ko-svg-blink");
      },
      setStatusText: (text: string) => {
        lastLiveStatusRef.current = text;
        if (previewOverlayRef.current) return;
        if (statusRef.current) statusRef.current.textContent = text;
      },
    }),
    [renderDigits],
  );

  const isLayerActive = (id: ScreenLayerId): boolean => {
    const hasPreviewMode = previewOverlay !== null && previewOverlay.activeMode !== undefined;
    const previewMode = previewOverlay?.activeMode;

    switch (id) {
      case "batteryIcon":
        return true;
      case "barBadge":
        return hasPreviewMode ? previewMode === "main" : activeMode === "main";
      case "bpmBadge":
      case "metronomeIcon":
        return hasPreviewMode ? previewMode === "tempo" : (bpmActive ?? (activeMode === "tempo" || playing));
      case "playIcon":
        return playing;
      case "loopIcon":
        return loop;
      case "midiIcon":
      case "syncIcon":
        return connected;
      case "stereoIcon":
        return browserSound || connected;
      case "faderIcon":
        return faderActive;
      case "keysIcon":
        return hasPreviewMode ? previewMode === "keys" : keysActive;
      case "recIcon":
        return recordActive;
      case "fxIcon":
        return hasPreviewMode ? previewMode === "fx" : fxActive;
      case "modeSystem":
        return shiftActive;
      case "swingIcon":
        return swingActive;
      case "dialX":
        return dialXActive;
      case "dialY":
        return dialYActive;
      case "modeMain":
        return hasPreviewMode ? previewMode === "main" : activeMode === "main";
      case "modeTempo":
        return hasPreviewMode ? previewMode === "tempo" : activeMode === "tempo";
      case "modeSound":
        return hasPreviewMode ? previewMode === "sound" : activeMode === "sound";
      case "groupA":
        return activeGroup === "A";
      case "groupB":
        return activeGroup === "B";
      case "groupC":
        return activeGroup === "C";
      case "groupD":
        return activeGroup === "D";
      default:
        return false;
    }
  };

  return (
    <div className="relative grid h-[27.22cqw] items-center overflow-hidden bg-[#070808] shadow-[inset_0_0.16cqw_#34373a,inset_0_-0.2cqw_#686b6c]">
      <svg
        viewBox="0 0 890 251"
        role="img"
        aria-label="EP-133 Super Segment Display"
        className="block h-full max-h-[27.22cqw] w-full select-none"
      >
        <rect width="890" height="251" fill="#000000" />
        <rect x="331" y="47" width="144" height="73" rx="5" fill="#0b0b0b" stroke="#1b1a19" strokeWidth="1" />

        {LAYER_ORDER.map((layerId) => {
          const active = isLayerActive(layerId);
          const isDynamicMeter = layerId.startsWith("meter") || layerId.startsWith("rightMeter");
          const paths = SCREEN_LAYERS[layerId];

          return (
            <g
              key={layerId}
              ref={(el) => {
                layerRefs.current[layerId] = el;
              }}
              data-layer={layerId}
              className={active ? "ko-svg-layer active" : "ko-svg-layer"}
              style={
                isDynamicMeter
                  ? { opacity: 0.14 }
                  : { opacity: active ? 1 : layerId === "ambient" ? 0.1 : 0.14 }
              }
            >
              {paths.map((p) => (
                <path key={p.id} d={p.d} fill={p.fill} fillRule="evenodd" />
              ))}
            </g>
          );
        })}

        {/* Central slanted 3-digit 7-segment display */}
        <g transform="translate(0,0) skewX(-6)">
          {DIGIT_SLOTS.map((slot) => (
            <g key={slot.id} transform={`translate(${slot.x + 8}, 55) scale(1.12)`}>
              {DIGIT_SEGS.map((seg) => (
                <path
                  key={`${slot.id}-${seg.id}`}
                  ref={(el) => {
                    const arr = segRefs.current[slot.idx] ?? [];
                    arr[seg.idx] = el;
                    segRefs.current[slot.idx] = arr;
                  }}
                  d={seg.d}
                  fill="#1e1c1a"
                  opacity="0.55"
                />
              ))}
            </g>
          ))}
          {DOT_SLOTS.map((dot) => (
            <circle
              key={dot.id}
              ref={(el) => {
                dotRefs.current[dot.idx] = el;
              }}
              cx={dot.cx + 8}
              cy={111.5}
              r={3.2}
              fill="#1e1c1a"
              opacity="0.55"
            />
          ))}
        </g>
      </svg>

      <div
        className="pointer-events-none absolute inset-0 shadow-[inset_0_0.2cqw_#faf9f221,inset_0_-0.2cqw_#0009]"
        style={{
          background:
            "linear-gradient(140deg, transparent 53.9%, #9ba3b018 54.1%, #c9d3dc08 87%), linear-gradient(180deg, #fafbff12, transparent 19%, transparent 92%, #b3bac034)",
        }}
        aria-hidden="true"
      />
      {previewOverlay ? (
        <span
          data-slot="screen-preview-badge"
          className="pointer-events-none absolute top-[1.2cqw] left-[4.55cqw] rounded-[0.3cqw] border border-[#dda574]/60 bg-[#050506]/90 px-[0.8cqw] py-[0.25cqw] font-mono text-[1.35cqw] font-bold tracking-[0.08em] text-[#dda574]"
        >
          PREVIEW
        </span>
      ) : null}
      <div
        ref={statusRef}
        className="pointer-events-none absolute bottom-[0.8cqw] left-[4.55cqw] max-w-[72%] truncate font-mono text-[1.55cqw] leading-none tracking-[0.03em] text-[#dda574]/80"
        aria-live="off"
      >
        {previewOverlay ? previewOverlay.caption : defaultStatus}
      </div>
    </div>
  );
}
