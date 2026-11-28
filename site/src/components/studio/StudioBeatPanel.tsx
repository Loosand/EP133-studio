"use client";

import { FolderOpenIcon, PlayIcon, PlusIcon, SaveIcon, Trash2Icon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getDemoSynth } from "@/lib/browser-synth";
import type { Locale } from "@/lib/content";
import { demoBus, type DemoTrack, serializePatternText, velocityFromSymbol } from "@/lib/demo-studio";
import { noteName } from "@/lib/ep133-device";
import type { SavedLibraryItem } from "@/lib/use-demo-sequencer";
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

function cellClasses(symbol: string, step: number): string {
  const parts = ["step-cell"];
  if (step % 16 === 0) parts.push("bar-start");
  else if (step % 4 === 0) parts.push("beat-start");
  if (symbol !== "." && symbol !== "-") {
    parts.push("hit");
    if (symbol === "X") parts.push("accent");
    if (symbol === "o") parts.push("ghost");
  }
  return parts.join(" ");
}

export interface StudioBeatPanelProps {
  locale: Locale;
  isGuide: boolean;
  patternName: string;
  onChangePatternName: (name: string) => void;
  bpm: number;
  swing: number;
  bars: 1 | 2 | 4;
  totalSteps: number;
  tracks: DemoTrack[];
  library: SavedLibraryItem[];
  highlightedPad: string | null;
  onHighlightPad: (pad: string | null) => void;
  onChangeBpm: (bpm: number) => void;
  onChangeSwing: (swing: number) => void;
  onChangeBars: (bars: 1 | 2 | 4) => void;
  onUpdateStep: (trackIdx: number, stepIdx: number, nextSym: string) => void;
  onToggleMute: (trackIdx: number) => void;
  onToggleSolo: (trackIdx: number) => void;
  onAddTrack: (name: string, pad: string, role: string, note: number) => void;
  onRemoveTrack: (trackIdx: number) => void;
  onApplyNotationText: (text: string) => string | null;
  onSaveToLibrary: () => void;
  onLoadFromLibrary: (item: SavedLibraryItem) => void;
  onDeleteFromLibrary: (id: string) => void;
}

export function StudioBeatPanel({
  locale,
  isGuide,
  patternName,
  onChangePatternName,
  bpm,
  swing,
  bars,
  totalSteps,
  tracks,
  library,
  highlightedPad,
  onHighlightPad,
  onChangeBpm,
  onChangeSwing,
  onChangeBars,
  onUpdateStep,
  onToggleMute,
  onToggleSolo,
  onAddTrack,
  onRemoveTrack,
  onApplyNotationText,
  onSaveToLibrary,
  onLoadFromLibrary,
  onDeleteFromLibrary,
}: StudioBeatPanelProps) {
  const [subTab, setSubTab] = useState<"grid" | "text">("grid");
  const [brush, setBrush] = useState<string>("cycle");
  const [addChoice, setAddChoice] = useState("chipLead");
  const [textDraft, setTextDraft] = useState(() => serializePatternText(bpm, swing, tracks));
  const [textError, setTextError] = useState<string | null>(null);
  const [savedFlash, setSavedFlash] = useState(false);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const paintingRef = useRef<{ trackIdx: number; value: string } | null>(null);
  const colRefs = useRef<Record<number, HTMLElement[]>>({});
  const activeStepRef = useRef<number | null>(null);

  useEffect(() => {
    setTextDraft(serializePatternText(bpm, swing, tracks));
  }, [bpm, swing, tracks]);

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
        const left = firstCell.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft;
        if (left < scroller.scrollLeft + 150 || left > scroller.scrollLeft + scroller.clientWidth - 40) {
          scroller.scrollLeft = Math.max(0, left - 160);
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
  const registerCol = (step: number, el: HTMLElement | null) => {
    if (!el) return;
    const list = colRefs.current[step] ?? [];
    list.push(el);
    colRefs.current[step] = list;
  };

  return (
    <div className="space-y-3">
      {isGuide ? (
        <div className="rounded-[6px] border border-te-orange/30 bg-te-orange-soft/55 px-3 py-2 text-xs text-te-ink">
          {locale === "zh-CN"
            ? "纯网页 Studio：支持 1/2/4 小节、多轨 M/S 独奏静音、双向记号编辑与浏览本地保存；随时可用顶栏导出 .WAV / .MID 或连接真机。"
            : "Full Web Studio: Toggle 1/2/4 bars, Mute/Solo tracks, edit Grid or Notation two-way, save locally, and export real .WAV / .MID anytime."}
        </div>
      ) : null}

      <div className="te-panel p-3.5 space-y-3">
        {/* Pattern Header Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-te-ink/10 pb-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="text"
              value={patternName}
              onChange={(e) => onChangePatternName(e.currentTarget.value)}
              aria-label="Pattern Name"
              className="w-40 rounded-[5px] border border-te-ink/20 bg-white px-2.5 py-1 font-mono text-xs font-bold text-te-ink focus:outline-2 focus:outline-te-orange"
            />
            <button
              type="button"
              onClick={() => {
                onSaveToLibrary();
                setSavedFlash(true);
                window.setTimeout(() => setSavedFlash(false), 1200);
              }}
              className="te-key inline-flex items-center gap-1 bg-te-orange px-2.5 py-1 font-mono text-[11px] font-bold text-te-ink cursor-pointer"
            >
              <SaveIcon className="size-3" />
              {savedFlash ? (locale === "zh-CN" ? "已存本地" : "Saved") : locale === "zh-CN" ? "保存" : "Save"}
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-[6px] border border-te-ink/15 bg-paper-2 p-0.5 font-mono text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setSubTab("grid")}
              className={`rounded-[4px] px-2.5 py-0.5 cursor-pointer ${
                subTab === "grid" ? "bg-te-ink text-paper" : "text-te-ink-2 hover:text-te-ink"
              }`}
            >
              {locale === "zh-CN" ? "步进网格 Grid" : "Grid"}
            </button>
            <button
              type="button"
              onClick={() => setSubTab("text")}
              className={`rounded-[4px] px-2.5 py-0.5 cursor-pointer ${
                subTab === "text" ? "bg-te-ink text-paper" : "text-te-ink-2 hover:text-te-ink"
              }`}
            >
              {locale === "zh-CN" ? "双向文本 Text" : "Notation"}
            </button>
          </div>
        </div>

        {/* Controls Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-te-ink/10 bg-paper-2 px-2.5 py-1.5 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5">
              <span className="font-num text-[10px] font-bold uppercase text-te-muted">BPM</span>
              <input
                type="number"
                min={40}
                max={240}
                value={Math.round(bpm)}
                onChange={(e) => {
                  const n = Number(e.currentTarget.value);
                  if (Number.isFinite(n)) onChangeBpm(Math.max(40, Math.min(240, Math.round(n))));
                }}
                className="w-14 rounded-[4px] border border-te-ink/20 bg-white px-1.5 py-0.5 font-num text-xs font-bold text-te-ink"
              />
            </label>

            <label className="inline-flex items-center gap-1.5">
              <span className="font-num text-[10px] font-bold uppercase text-te-muted">SWING</span>
              <input
                type="range"
                min={50}
                max={75}
                value={Math.round(swing)}
                onChange={(e) => onChangeSwing(Number(e.currentTarget.value))}
                className="w-20 accent-te-orange cursor-pointer"
              />
              <span className="font-num text-xs font-bold text-te-ink">{Math.round(swing)}%</span>
            </label>

            <div className="inline-flex items-center gap-1 font-mono text-[10px] font-bold">
              <span className="text-te-muted">{locale === "zh-CN" ? "小节" : "BARS"}</span>
              {([1, 2, 4] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => onChangeBars(b)}
                  className={`rounded-[4px] border px-1.5 py-0.5 cursor-pointer ${
                    bars === b ? "border-te-ink/25 bg-te-ink text-paper" : "border-te-ink/15 bg-paper text-te-ink"
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          {subTab === "grid" ? (
            <div className="flex items-center gap-1">
              {BRUSHES.map((b) => (
                <button
                  key={b.symbol}
                  type="button"
                  title={locale === "zh-CN" ? b.titleZh : b.titleEn}
                  onClick={() => setBrush(b.symbol)}
                  className={`min-w-6 rounded-[4px] border px-1.5 py-0.5 font-mono text-[11px] font-bold cursor-pointer ${
                    brush === b.symbol
                      ? "border-te-ink/25 bg-te-ink text-paper"
                      : "border-te-ink/15 bg-paper text-te-ink hover:bg-white"
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Grid vs Two-Way Notation */}
        {subTab === "grid" ? (
          <>
            <div ref={scrollerRef} className="step-grid-wrap thin-scroll">
              <div className="step-grid" data-bars={bars} style={{ "--steps": totalSteps } as React.CSSProperties}>
                <div className="step-grid-row step-grid-header">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-te-muted">
                    {locale === "zh-CN" ? "声部 / M / S" : "TRACK / M / S"}
                  </div>
                  <div className="step-cells">
                    {Array.from({ length: totalSteps }, (_, step) => (
                      <div key={`h-${step + 1}`} ref={(el) => registerCol(step, el)} className={cellClasses(".", step)}>
                        {step % 4 === 0 ? `${Math.floor(step / 16) + 1}.${Math.floor((step % 16) / 4) + 1}` : ""}
                      </div>
                    ))}
                  </div>
                </div>

                {tracks.map((track, trackIdx) => {
                  const isLinked = highlightedPad === track.pad;
                  return (
                    <div
                      key={track.id}
                      onMouseEnter={() => onHighlightPad(track.pad)}
                      onMouseLeave={() => {
                        if (highlightedPad === track.pad) onHighlightPad(null);
                      }}
                      className={`step-grid-row rounded-[2px] transition-colors ${
                        isLinked ? "bg-te-orange-soft/65 ring-1 ring-te-orange/75" : ""
                      } ${track.muted ? "opacity-50" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-1 pr-1">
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
                              112,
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
                          className="inline-flex min-w-0 items-center gap-1 truncate text-left font-mono text-[11px] font-bold text-te-ink hover:text-te-orange cursor-pointer"
                          title={locale === "zh-CN" ? "点击试听" : "Audition"}
                        >
                          <PlayIcon className="size-2.5 text-te-orange shrink-0" />
                          <span className="truncate">{track.name}</span>
                        </button>

                        <div className="flex shrink-0 items-center gap-0.5 font-mono text-[9px] font-bold">
                          <button
                            type="button"
                            onClick={() => onToggleMute(trackIdx)}
                            className={`rounded-[2px] border px-1 py-0.2 cursor-pointer ${
                              track.muted ? "border-te-ink bg-te-ink text-paper" : "border-paper-3 text-te-muted hover:text-te-ink"
                            }`}
                            title="Mute"
                          >
                            M
                          </button>
                          <button
                            type="button"
                            onClick={() => onToggleSolo(trackIdx)}
                            className={`rounded-[2px] border px-1 py-0.2 cursor-pointer ${
                              track.solo ? "border-te-ink bg-te-orange text-te-ink" : "border-paper-3 text-te-muted hover:text-te-ink"
                            }`}
                            title="Solo"
                          >
                            S
                          </button>
                          {tracks.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => onRemoveTrack(trackIdx)}
                              className="rounded-[2px] p-0.5 text-te-muted hover:text-te-red cursor-pointer"
                              title="Remove track"
                            >
                              <Trash2Icon className="size-2.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>

                      <div className="step-cells">
                        {track.symbols.map((sym, stepIdx) => {
                          const vel = velocityFromSymbol(sym);
                          const stepNote = track.notes?.[stepIdx];
                          const noteTag = vel > 0 && typeof stepNote === "number" ? ` · ${noteName(stepNote)}` : "";
                          return (
                            <button
                              key={`${track.id}-${stepIdx + 1}`}
                              ref={(el) => registerCol(stepIdx, el)}
                              type="button"
                              title={`${track.name} ${Math.floor(stepIdx / 16) + 1}.${Math.floor((stepIdx % 16) / 4) + 1}${noteTag}`}
                              aria-label={`${track.name} step ${stepIdx + 1}: ${sym}`}
                              onPointerDown={(ev) => {
                                ev.preventDefault();
                                const nextSym =
                                  ev.button === 2 || ev.altKey
                                    ? "."
                                    : brush === "cycle"
                                      ? (CYCLE[sym] ?? "x")
                                      : brush;
                                paintingRef.current = { trackIdx, value: nextSym };
                                onUpdateStep(trackIdx, stepIdx, nextSym);
                              }}
                              onPointerEnter={() => {
                                const sess = paintingRef.current;
                                if (sess && sess.trackIdx === trackIdx) {
                                  onUpdateStep(trackIdx, stepIdx, sess.value);
                                }
                              }}
                              onContextMenu={(ev) => ev.preventDefault()}
                              className={cellClasses(sym, stepIdx)}
                              style={vel ? ({ "--v": (vel / 127).toFixed(2) } as React.CSSProperties) : undefined}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Add Track Bar */}
            <div className="flex flex-wrap items-center gap-2 border-t border-te-ink/10 pt-2.5">
              <span className="font-mono text-[10px] font-bold uppercase text-te-muted">
                {locale === "zh-CN" ? "添加轨道" : "ADD TRACK"}
              </span>
              <select
                value={addChoice}
                onChange={(e) => setAddChoice(e.currentTarget.value)}
                className="rounded-[5px] border border-te-ink/20 bg-white px-2 py-1 font-mono text-xs"
              >
                {TRACK_TEMPLATES.map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name} ({t.pad})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const found = TRACK_TEMPLATES.find((t) => t.name === addChoice) ?? TRACK_TEMPLATES[0];
                  onAddTrack(found.name, found.pad, found.role, found.note);
                }}
                className="te-key inline-flex items-center gap-1 bg-paper-2 px-2.5 py-1 font-mono text-[11px] font-bold text-te-ink hover:bg-white cursor-pointer"
              >
                <PlusIcon className="size-3" />
                {locale === "zh-CN" ? "插入" : "Add"}
              </button>
            </div>
          </>
        ) : (
          <div className="space-y-2">
            <textarea
              value={textDraft}
              onChange={(e) => {
                setTextDraft(e.currentTarget.value);
                setTextError(null);
              }}
              spellCheck={false}
              className="pattern-textarea"
            />
            {textError ? <p className="font-mono text-xs text-te-red">{textError}</p> : null}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[10.5px] text-te-muted">
                {locale === "zh-CN"
                  ? "可直接修改或粘贴任意 AI 输出的 @bpm 记号文本，点击右侧按钮同步回步进网格。"
                  : "Edit directly or paste @bpm notation from any AI chat, then apply to the grid."}
              </span>
              <button
                type="button"
                onClick={() => {
                  const err = onApplyNotationText(textDraft);
                  setTextError(err);
                }}
                className="te-key bg-te-orange px-3 py-1 font-mono text-xs font-bold text-te-ink cursor-pointer"
              >
                {locale === "zh-CN" ? "应用文本到网格" : "Apply to Step Grid"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Browser Local Saved Library */}
      {library.length > 0 ? (
        <div className="te-panel p-3.5">
          <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-te-ink">
            <FolderOpenIcon className="size-3.5 text-te-orange" />
            {locale === "zh-CN" ? "浏览器本地工程库 (Indexed / Local)" : "Saved Local Library"}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {library.map((item) => (
              <div
                key={item.id}
                className="inline-flex items-center gap-1.5 rounded-[5px] border border-te-ink/15 bg-paper-2 px-2.5 py-1 font-mono text-[11px]"
              >
                <button
                  type="button"
                  onClick={() => onLoadFromLibrary(item)}
                  className="font-bold text-te-ink hover:text-te-orange cursor-pointer"
                >
                  {item.name} · {Math.round(item.bpm)}
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteFromLibrary(item.id)}
                  className="text-te-muted hover:text-te-red cursor-pointer"
                  aria-label={`Delete ${item.name}`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
