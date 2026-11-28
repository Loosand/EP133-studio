"use client";

import { PlayIcon, PlusIcon, SaveIcon, Trash2Icon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { trackRoleColor } from "@/components/studio/StudioMixerPanel";
import { getDemoSynth } from "@/lib/browser-synth";
import type { Locale } from "@/lib/content";
import { demoBus, type DemoTrack, velocityFromSymbol } from "@/lib/demo-studio";
import { noteName } from "@/lib/ep133-device";
import { webMidiManager } from "@/lib/web-midi";

const BRUSHES = [
  { symbol: "cycle", label: "↻", titleZh: "循环切换力度", titleEn: "Cycle velocity" },
  { symbol: "x", label: "x", titleZh: "普通敲击 (100)", titleEn: "Hit (100)" },
  { symbol: "X", label: "X", titleZh: "重音 (127)", titleEn: "Accent (127)" },
  { symbol: "o", label: "o", titleZh: "鬼音 (50)", titleEn: "Ghost (50)" },
  { symbol: ".", label: "·", titleZh: "擦除休止", titleEn: "Rest (erase)" },
] as const;

const TRACK_TEMPLATES = [
  { name: "kick", pad: "A.", role: "kick", note: 36 },
  { name: "snare", pad: "A1", role: "snare", note: 39 },
  { name: "clap", pad: "A4", role: "clap", note: 42 },
  { name: "hat", pad: "A5", role: "hat", note: 43 },
  { name: "openhat", pad: "A6", role: "openhat", note: 44 },
  { name: "808 sub", pad: "A0", role: "bass", note: 36 },
  { name: "chord", pad: "AEnter", role: "keys", note: 60 },
  { name: "chipLead", pad: "C4", role: "chipLead", note: 64 },
  { name: "chipBass", pad: "B2", role: "chipBass", note: 40 },
  { name: "laser", pad: "D2", role: "laser", note: 76 },
  { name: "coin", pad: "D8", role: "coin", note: 84 },
] as const;

const CYCLE: Record<string, string> = { ".": "x", x: "X", X: "o", o: "." };

function cellClasses(symbol: string, stepInView: number, absStep: number): string {
  const parts = ["step-cell"];
  if (absStep > 0 && absStep % 16 === 0 && stepInView > 0) parts.push("bar-start");
  else if (stepInView > 0 && stepInView % 4 === 0) parts.push("beat-start");
  if (symbol !== "." && symbol !== "-") {
    parts.push("hit");
    if (symbol === "X") parts.push("accent");
    if (symbol === "o") parts.push("ghost");
  }
  return parts.join(" ");
}

export interface StudioBeatPanelProps {
  locale: Locale;
  playing: boolean;
  currentStep: number;
  canvasMode: "beat" | "song";
  onChangeCanvasMode: (mode: "beat" | "song") => void;
  patternName: string;
  onChangePatternName: (name: string) => void;
  bpm: number;
  swing: number;
  bars: 1 | 2 | 4;
  totalSteps: number;
  tracks: DemoTrack[];
  highlightedPad: string | null;
  onHighlightPad: (pad: string | null) => void;
  onChangeSwing: (swing: number) => void;
  onChangeBars: (bars: 1 | 2 | 4) => void;
  onUpdateStep: (trackIdx: number, stepIdx: number, nextSym: string) => void;
  onToggleMute: (trackIdx: number) => void;
  onToggleSolo: (trackIdx: number) => void;
  onAddTrack: (name: string, pad: string, role: string, note: number) => void;
  onRemoveTrack: (trackIdx: number) => void;
  onSaveToLibrary: () => void;
}

export function StudioBeatPanel({
  locale,
  playing,
  currentStep,
  canvasMode,
  onChangeCanvasMode,
  patternName,
  onChangePatternName,
  bpm,
  swing,
  bars,
  totalSteps,
  tracks,
  highlightedPad,
  onHighlightPad,
  onChangeSwing,
  onChangeBars,
  onUpdateStep,
  onToggleMute,
  onToggleSolo,
  onAddTrack,
  onRemoveTrack,
  onSaveToLibrary,
}: StudioBeatPanelProps) {
  const [brush, setBrush] = useState<string>("cycle");
  const [viewBar, setViewBar] = useState<number | "all">(0);
  const [followBar, setFollowBar] = useState(true);
  const [addChoice, setAddChoice] = useState("chipLead");
  const [savedFlash, setSavedFlash] = useState(false);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const paintingRef = useRef<{ trackIdx: number; value: string } | null>(null);
  const colRefs = useRef<Record<number, HTMLElement[]>>({});
  const activeStepRef = useRef<number | null>(null);

  useEffect(() => {
    if (viewBar !== "all" && viewBar >= bars) {
      setViewBar(0);
    }
  }, [bars, viewBar]);

  const activeBar = Math.floor(currentStep / 16);
  useEffect(() => {
    if (playing && followBar && viewBar !== "all" && activeBar < bars && activeBar !== viewBar) {
      setViewBar(activeBar);
    }
  }, [activeBar, bars, followBar, playing, viewBar]);

  useEffect(() => {
    const updatePlayhead = (nextStep: number | null) => {
      if (nextStep === activeStepRef.current) return;
      if (activeStepRef.current !== null) {
        for (const el of colRefs.current[activeStepRef.current] ?? []) el.classList.remove("playhead");
      }
      activeStepRef.current = nextStep;
      if (nextStep === null) return;
      const targets = colRefs.current[nextStep] ?? [];
      for (const el of targets) el.classList.add("playhead");

      const scroller = scrollerRef.current;
      const firstCell = targets[0];
      if (scroller && firstCell && scroller.scrollWidth > scroller.clientWidth && !paintingRef.current) {
        const left =
          firstCell.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft;
        if (left < scroller.scrollLeft + 190 || left > scroller.scrollLeft + scroller.clientWidth - 40) {
          scroller.scrollLeft = Math.max(0, left - 200);
        }
      }
    };
    return demoBus.onStep(updatePlayhead);
  }, []);

  useEffect(() => {
    const endPaint = () => {
      paintingRef.current = null;
    };
    window.addEventListener("pointerup", endPaint);
    window.addEventListener("pointercancel", endPaint);
    return () => {
      window.removeEventListener("pointerup", endPaint);
      window.removeEventListener("pointercancel", endPaint);
    };
  }, []);

  colRefs.current = {};
  const registerCol = (absStep: number, el: HTMLElement | null) => {
    if (!el) return;
    const list = colRefs.current[absStep] ?? [];
    list.push(el);
    colRefs.current[absStep] = list;
  };

  const isPaged = viewBar !== "all";
  const safeViewBar = typeof viewBar === "number" && viewBar < bars ? viewBar : 0;
  const startStep = isPaged ? safeViewBar * 16 : 0;
  const visibleCount = isPaged ? 16 : totalSteps;

  return (
    <div className="flex flex-1 flex-col min-h-0 bg-[#faf9f6]">
      {/* Slim Workspace Toolbar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-te-ink/10 bg-white px-4 py-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* Beat vs Song Canvas Switch */}
          <div className="flex items-center gap-0.5 rounded-[5px] border border-te-ink/12 bg-paper-2 p-0.5 font-mono text-[10.5px] font-bold">
            <button
              type="button"
              onClick={() => onChangeCanvasMode("beat")}
              className={`rounded-[3px] px-2.5 py-0.5 cursor-pointer ${
                canvasMode === "beat" ? "bg-te-ink text-paper" : "text-te-ink-2 hover:text-te-ink"
              }`}
            >
              {locale === "zh-CN" ? "步进音序" : "Sequencer"}
            </button>
            <button
              type="button"
              onClick={() => onChangeCanvasMode("song")}
              className={`rounded-[3px] px-2.5 py-0.5 cursor-pointer ${
                canvasMode === "song" ? "bg-te-ink text-paper" : "text-te-ink-2 hover:text-te-ink"
              }`}
            >
              {locale === "zh-CN" ? "段落编曲" : "Arranger"}
            </button>
          </div>

          <input
            type="text"
            value={patternName}
            onChange={(e) => onChangePatternName(e.currentTarget.value)}
            aria-label="Pattern Name"
            className="w-40 rounded-[5px] border border-te-ink/16 bg-[#faf9f6] px-2.5 py-1 font-mono text-xs font-bold text-te-ink focus:outline-2 focus:outline-te-orange"
          />

          <button
            type="button"
            onClick={() => {
              onSaveToLibrary();
              setSavedFlash(true);
              window.setTimeout(() => setSavedFlash(false), 1200);
            }}
            className="inline-flex items-center gap-1 rounded-[5px] border border-te-ink/16 bg-paper-2 px-2.5 py-1 font-mono text-[10.5px] font-bold text-te-ink hover:bg-te-orange hover:border-te-orange/50 transition-colors cursor-pointer"
          >
            <SaveIcon className="size-3" />
            <span>{savedFlash ? (locale === "zh-CN" ? "已存入曲库" : "Saved") : locale === "zh-CN" ? "存至曲库" : "Save"}</span>
          </button>

          <div className="inline-flex items-center gap-0.5 rounded-[5px] border border-te-ink/12 bg-paper-2 p-0.5 font-mono text-[10px] font-bold">
            {([1, 2, 4] as const).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => onChangeBars(b)}
                className={`rounded-[3px] px-1.5 py-0.5 cursor-pointer ${
                  bars === b ? "bg-te-ink text-paper" : "text-te-ink-2 hover:text-te-ink"
                }`}
              >
                {b}B
              </button>
            ))}
          </div>

          <label className="hidden xl:inline-flex items-center gap-1.5 text-xs">
            <span className="font-mono text-[10px] font-semibold text-te-muted">SWING</span>
            <input
              type="range"
              min={50}
              max={75}
              value={Math.round(swing)}
              onChange={(e) => onChangeSwing(Number(e.currentTarget.value))}
              className="w-16 accent-te-orange cursor-pointer"
            />
            <span className="font-num text-[11px] font-bold text-te-ink">{Math.round(swing)}%</span>
          </label>
        </div>

        {/* Right: Cycle Bar Pages + Brushes + Quick Add Track */}
        <div className="flex flex-wrap items-center gap-2">
          {bars > 1 ? (
            <div className="flex items-center gap-0.5 rounded-[5px] border border-te-ink/12 bg-paper-2 p-0.5 font-mono text-[10.5px] font-bold">
              {Array.from({ length: bars }, (_, bIdx) => {
                const isSelected = viewBar === bIdx;
                const isPlayingBar = playing && activeBar === bIdx;
                return (
                  <button
                    key={`bar-tab-${bIdx + 1}`}
                    type="button"
                    onClick={() => {
                      setFollowBar(false);
                      setViewBar(bIdx);
                    }}
                    className={`inline-flex items-center gap-1 rounded-[3px] px-2 py-0.5 transition-colors cursor-pointer ${
                      isSelected ? "bg-white text-te-ink shadow-[0_1px_1px_rgba(0,0,0,0.06)]" : "text-te-muted hover:text-te-ink"
                    }`}
                  >
                    {isPlayingBar ? <span className="inline-block size-1.5 rounded-full bg-te-orange" /> : null}
                    <span>B{bIdx + 1}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setViewBar("all")}
                className={`rounded-[3px] px-2 py-0.5 transition-colors cursor-pointer ${
                  viewBar === "all" ? "bg-white text-te-ink shadow-[0_1px_1px_rgba(0,0,0,0.06)]" : "text-te-muted hover:text-te-ink"
                }`}
              >
                ALL
              </button>
            </div>
          ) : null}

          {bars > 1 && viewBar !== "all" ? (
            <button
              type="button"
              aria-pressed={followBar}
              onClick={() => setFollowBar((v) => !v)}
              className={`rounded-[5px] border px-2 py-0.5 font-mono text-[10px] font-semibold cursor-pointer ${
                followBar
                  ? "border-te-orange/40 bg-te-orange-soft/60 text-te-ink"
                  : "border-te-ink/12 bg-white text-te-muted hover:text-te-ink"
              }`}
            >
              {locale === "zh-CN" ? "跟随" : "Follow"}
            </button>
          ) : null}

          <div className="flex items-center gap-0.5 rounded-[5px] border border-te-ink/12 bg-paper-2 p-0.5">
            {BRUSHES.map((b) => (
              <button
                key={b.symbol}
                type="button"
                title={locale === "zh-CN" ? b.titleZh : b.titleEn}
                onClick={() => setBrush(b.symbol)}
                className={`min-w-6 rounded-[3px] px-1.5 py-0.5 font-mono text-[11px] font-bold cursor-pointer ${
                  brush === b.symbol ? "bg-te-ink text-paper" : "text-te-ink-2 hover:bg-white hover:text-te-ink"
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1">
            <select
              value={addChoice}
              onChange={(e) => setAddChoice(e.currentTarget.value)}
              aria-label="Track template"
              className="rounded-[5px] border border-te-ink/15 bg-white px-2 py-1 font-mono text-[11px] text-te-ink"
            >
              {TRACK_TEMPLATES.map((t) => (
                <option key={t.name} value={t.name}>
                  + {t.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const found = TRACK_TEMPLATES.find((t) => t.name === addChoice) ?? TRACK_TEMPLATES[0];
                onAddTrack(found.name, found.pad, found.role, found.note);
              }}
              title={locale === "zh-CN" ? "添加轨道" : "Add Track"}
              className="inline-flex items-center gap-0.5 rounded-[5px] border border-te-ink/15 bg-white px-2 py-1 font-mono text-[11px] font-bold text-te-ink hover:bg-paper-2 cursor-pointer"
            >
              <PlusIcon className="size-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Multi-Track Timeline Canvas */}
      <div className="thin-scroll flex-1 min-h-0 overflow-y-auto px-4 py-3.5">
        <div ref={scrollerRef} className={isPaged ? "" : "step-grid-wrap thin-scroll"}>
          <div
            className={isPaged ? "step-grid studio-paged" : "step-grid"}
            data-bars={isPaged ? 1 : bars}
            style={{ "--steps": visibleCount } as React.CSSProperties}
          >
            {/* Logic-style Timeline Beat Ruler */}
            <div className="step-grid-row step-grid-header">
              <div className="flex items-center justify-between pr-2 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-te-muted">
                <span>
                  {locale === "zh-CN"
                    ? isPaged
                      ? `第 ${safeViewBar + 1} 小节`
                      : "全曲轨览"
                    : isPaged
                      ? `BAR ${safeViewBar + 1}`
                      : "TIMELINE"}
                </span>
                <span>{tracks.length} TRK</span>
              </div>
              <div className="step-cells">
                {Array.from({ length: visibleCount }, (_, i) => {
                  const absStep = startStep + i;
                  return (
                    <div
                      key={`h-${absStep + 1}`}
                      ref={(el) => registerCol(absStep, el)}
                      className={cellClasses(".", i, absStep)}
                    >
                      {absStep % 4 === 0 ? `${Math.floor(absStep / 16) + 1}.${Math.floor((absStep % 16) / 4) + 1}` : ""}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Color-Coded Track Headers + Spacious Cells */}
            {tracks.map((track, trackIdx) => {
              const isLinked = highlightedPad === track.pad;
              const visibleSlice = track.symbols.slice(startStep, startStep + visibleCount);
              const roleColor = trackRoleColor(track.role);

              return (
                <div
                  key={track.id}
                  onMouseEnter={() => onHighlightPad(track.pad)}
                  onMouseLeave={() => {
                    if (highlightedPad === track.pad) onHighlightPad(null);
                  }}
                  className={`step-grid-row rounded-[5px] py-0.5 transition-colors ${
                    isLinked ? "bg-te-orange-soft/45 ring-1 ring-te-orange/50" : "hover:bg-black/[0.015]"
                  } ${track.muted ? "opacity-45" : ""}`}
                >
                  {/* Color-coded Track Header Strip */}
                  <div className="flex items-center justify-between gap-2 rounded-[5px] border border-te-ink/10 bg-white pl-2 pr-1.5 py-1 shadow-[0_1px_1px_rgba(0,0,0,0.03)]">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-5 w-[3px] shrink-0 rounded-full"
                        style={{ backgroundColor: roleColor }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const firstIdx = track.symbols.findIndex((s) => velocityFromSymbol(s) > 0);
                          const n = (firstIdx >= 0 ? track.notes?.[firstIdx] : undefined) ?? track.note ?? 36;
                          const chord = (firstIdx >= 0 ? track.chords?.[firstIdx] : undefined) ?? undefined;
                          const durSteps = (firstIdx >= 0 ? track.durations?.[firstIdx] : undefined) ?? undefined;
                          const stepSec = 60 / Math.max(40, bpm) / 4;
                          getDemoSynth().trigger(
                            track.role,
                            Math.max(1, Math.min(127, Math.round(112 * (track.gain ?? 1)))),
                            n,
                            track.pad,
                            durSteps ? durSteps * stepSec : undefined,
                            chord,
                          );
                          webMidiManager.sendNote(n, 112, 110, 0);
                          demoBus.emitNote({
                            pad: track.pad,
                            role: track.role,
                            note: n,
                            velocity: 112,
                            on: true,
                            kind: "play",
                            label: track.name,
                          });
                        }}
                        className="inline-flex min-w-0 items-center gap-1 truncate text-left font-mono text-xs font-bold text-te-ink hover:text-te-orange cursor-pointer"
                        title={locale === "zh-CN" ? "点击试听" : "Audition"}
                      >
                        <PlayIcon className="size-2.5 text-te-orange shrink-0" />
                        <span className="truncate">{track.name}</span>
                      </button>
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5 font-mono text-[9.5px] font-bold">
                      <span className="mr-0.5 hidden sm:inline text-[9px] font-medium text-te-muted">
                        {track.pad}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleMute(trackIdx)}
                        className={`rounded-[3px] border px-1 py-0.5 cursor-pointer ${
                          track.muted ? "border-te-ink bg-te-ink text-paper" : "border-te-ink/15 text-te-muted hover:text-te-ink"
                        }`}
                        title="Mute"
                      >
                        M
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleSolo(trackIdx)}
                        className={`rounded-[3px] border px-1 py-0.5 cursor-pointer ${
                          track.solo ? "border-te-orange bg-te-orange text-te-ink" : "border-te-ink/15 text-te-muted hover:text-te-ink"
                        }`}
                        title="Solo"
                      >
                        S
                      </button>
                      {tracks.length > 1 ? (
                        <button
                          type="button"
                          onClick={() => onRemoveTrack(trackIdx)}
                          className="rounded-[3px] p-0.5 text-te-muted hover:text-te-red cursor-pointer"
                          title="Remove track"
                        >
                          <Trash2Icon className="size-3" />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {/* Step Cells */}
                  <div className="step-cells">
                    {visibleSlice.map((sym, i) => {
                      const absStep = startStep + i;
                      const vel = velocityFromSymbol(sym);
                      const stepNote = track.notes?.[absStep];
                      const noteLabel = vel > 0 && typeof stepNote === "number" ? noteName(stepNote) : null;
                      return (
                        <button
                          key={`${track.id}-${absStep + 1}`}
                          ref={(el) => registerCol(absStep, el)}
                          type="button"
                          title={`${track.name} ${Math.floor(absStep / 16) + 1}.${Math.floor((absStep % 16) / 4) + 1}${noteLabel ? ` · ${noteLabel}` : ""}`}
                          aria-label={`${track.name} step ${absStep + 1}: ${sym}`}
                          onPointerDown={(ev) => {
                            ev.preventDefault();
                            const nextSym =
                              ev.button === 2 || ev.altKey
                                ? "."
                                : brush === "cycle"
                                  ? (CYCLE[sym] ?? "x")
                                  : brush;
                            paintingRef.current = { trackIdx, value: nextSym };
                            onUpdateStep(trackIdx, absStep, nextSym);
                          }}
                          onPointerEnter={() => {
                            const sess = paintingRef.current;
                            if (sess && sess.trackIdx === trackIdx) {
                              onUpdateStep(trackIdx, absStep, sess.value);
                            }
                          }}
                          onContextMenu={(ev) => ev.preventDefault()}
                          className={cellClasses(sym, i, absStep)}
                          style={vel ? ({ "--v": (vel / 127).toFixed(2) } as React.CSSProperties) : undefined}
                        >
                          {isPaged && noteLabel && sym !== "o" ? <span>{noteLabel}</span> : null}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
