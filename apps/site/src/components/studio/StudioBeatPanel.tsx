"use client";

import { PlayIcon, PlusIcon, SaveIcon, Trash2Icon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { trackRoleColor } from "@/components/studio/StudioMixerPanel";
import { Button } from "@ep133/ui/button";
import { Input } from "@ep133/ui/input";
import { SegmentedControl, SegmentedControlItem } from "@ep133/ui/segmented-control";
import { SelectField } from "@ep133/ui/select";
import { Slider } from "@ep133/ui/slider";
import { Toggle } from "@ep133/ui/toggle";
import { getDemoSynth } from "@/lib/browser-synth";
import type { Locale } from "@/lib/content";
import { demoBus, type DemoTrack, velocityFromSymbol } from "@/lib/demo-studio";
import { noteName } from "@ep133/core/device";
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
          <SegmentedControl
            value={canvasMode}
            onValueChange={(v) => {
              if (v === "beat" || v === "song") onChangeCanvasMode(v);
            }}
          >
            <SegmentedControlItem value="beat">{locale === "zh-CN" ? "步进音序" : "Sequencer"}</SegmentedControlItem>
            <SegmentedControlItem value="song">{locale === "zh-CN" ? "段落编曲" : "Arranger"}</SegmentedControlItem>
          </SegmentedControl>

          <Input
            variant="subtle"
            type="text"
            value={patternName}
            onChange={(e) => onChangePatternName(e.currentTarget.value)}
            aria-label="Pattern Name"
            className="w-40"
          />

          <Button
            type="button"
            variant="subtle"
            size="sm"
            onClick={() => {
              onSaveToLibrary();
              setSavedFlash(true);
              window.setTimeout(() => setSavedFlash(false), 1200);
            }}
            className="text-[10.5px] font-bold hover:border-te-orange/50 hover:bg-te-orange"
          >
            <SaveIcon className="size-3" />
            <span>{savedFlash ? (locale === "zh-CN" ? "已存入曲库" : "Saved") : locale === "zh-CN" ? "存至曲库" : "Save"}</span>
          </Button>

          <SegmentedControl
            size="xs"
            value={String(bars)}
            onValueChange={(v) => {
              if (v === "1" || v === "2" || v === "4") onChangeBars(Number(v) as 1 | 2 | 4);
            }}
          >
            {(["1", "2", "4"] as const).map((b) => (
              <SegmentedControlItem key={b} value={b}>
                {b}B
              </SegmentedControlItem>
            ))}
          </SegmentedControl>

          <div className="hidden xl:inline-flex items-center gap-2 text-xs">
            <span className="font-mono text-[10px] font-semibold text-te-muted">SWING</span>
            <Slider
              min={50}
              max={75}
              value={Math.round(swing)}
              onValueChange={onChangeSwing}
              aria-label="Swing"
              className="w-20"
            />
            <span className="font-num text-[11px] font-bold text-te-ink">{Math.round(swing)}%</span>
          </div>
        </div>

        {/* Right: Bar Pages + Follow + Brushes + Add Track */}
        <div className="flex flex-wrap items-center gap-2">
          {bars > 1 ? (
            <SegmentedControl
              variant="paper"
              value={String(viewBar)}
              onValueChange={(v) => {
                if (!v) return;
                if (v === "all") setViewBar("all");
                else {
                  setFollowBar(false);
                  setViewBar(Number(v));
                }
              }}
            >
              {Array.from({ length: bars }, (_, bIdx) => {
                const isPlayingBar = playing && activeBar === bIdx;
                return (
                  <SegmentedControlItem key={`bar-tab-${bIdx + 1}`} value={String(bIdx)} className="px-2">
                    {isPlayingBar ? <span className="inline-block size-1.5 rounded-full bg-te-orange" /> : null}
                    <span>B{bIdx + 1}</span>
                  </SegmentedControlItem>
                );
              })}
              <SegmentedControlItem value="all" className="px-2">
                ALL
              </SegmentedControlItem>
            </SegmentedControl>
          ) : null}

          {bars > 1 && viewBar !== "all" ? (
            <Toggle
              pressed={followBar}
              onPressedChange={setFollowBar}
              variant="accent-soft"
              size="xs"
              className="text-[10px]"
            >
              {locale === "zh-CN" ? "跟随" : "Follow"}
            </Toggle>
          ) : null}

          <SegmentedControl value={brush} onValueChange={(v) => v && setBrush(v)}>
            {BRUSHES.map((b) => (
              <SegmentedControlItem
                key={b.symbol}
                value={b.symbol}
                title={locale === "zh-CN" ? b.titleZh : b.titleEn}
                className="min-w-6 px-1.5 text-[11px]"
              >
                {b.label}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>

          <div className="flex items-center gap-1">
            <SelectField
              aria-label="Track template"
              items={TRACK_TEMPLATES.map((t) => ({ value: t.name, label: `+ ${t.name}` }))}
              value={addChoice}
              onValueChange={setAddChoice}
            />
            <Button
              type="button"
              variant="default"
              size="icon-sm"
              onClick={() => {
                const found = TRACK_TEMPLATES.find((t) => t.name === addChoice) ?? TRACK_TEMPLATES[0];
                onAddTrack(found.name, found.pad, found.role, found.note);
              }}
              title={locale === "zh-CN" ? "添加轨道" : "Add Track"}
            >
              <PlusIcon className="size-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Main Multi-Track Timeline Canvas (1:1 Square Step Pads) */}
      <div className="thin-scroll flex-1 min-h-0 overflow-y-auto px-4 py-3.5">
        <div ref={scrollerRef} className="step-grid-wrap thin-scroll">
          <div
            className={isPaged ? "step-grid studio-paged" : "step-grid studio-all"}
            data-bars={isPaged ? 1 : bars}
            style={{ "--steps": visibleCount } as React.CSSProperties}
          >
            {/* Timeline Beat Ruler */}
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

            {/* Color-Coded Track Headers + 1:1 Square Pads */}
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
                      <Toggle
                        pressed={Boolean(track.muted)}
                        onPressedChange={() => onToggleMute(trackIdx)}
                        variant="dark"
                        size="2xs"
                        className="rounded-[3px] px-1 py-0.5"
                        title="Mute"
                      >
                        M
                      </Toggle>
                      <Toggle
                        pressed={Boolean(track.solo)}
                        onPressedChange={() => onToggleSolo(trackIdx)}
                        variant="accent"
                        size="2xs"
                        className="rounded-[3px] px-1 py-0.5"
                        title="Solo"
                      >
                        S
                      </Toggle>
                      {tracks.length > 1 ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => onRemoveTrack(trackIdx)}
                          className="h-auto rounded-[3px] p-0.5 text-te-muted hover:bg-transparent hover:text-te-red"
                          title="Remove track"
                        >
                          <Trash2Icon className="size-3" />
                        </Button>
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
                          {isPaged && noteLabel ? <span>{noteLabel}</span> : null}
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
