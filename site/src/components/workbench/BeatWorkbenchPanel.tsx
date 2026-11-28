"use client";

import { BotIcon, CheckCircle2Icon, PlayIcon, RadioIcon, SparklesIcon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getDemoSynth } from "@/lib/browser-synth";
import type { Locale } from "@/lib/content";
import {
  DEMO_PRESETS,
  demoBus,
  type DemoNoteEvent,
  type DemoTrack,
  serializePatternText,
  velocityFromSymbol,
} from "@/lib/demo-studio";
import { DEFAULT_PAD_KIT, noteName } from "@/lib/ep133-device";

const BRUSHES = [
  { symbol: "cycle", label: "↻", titleZh: "点击循环切换力度", titleEn: "Cycle hit velocity" },
  { symbol: "x", label: "x", titleZh: "普通敲击 (100)", titleEn: "Normal hit (100)" },
  { symbol: "X", label: "X", titleZh: "重音敲击 (127)", titleEn: "Accent (127)" },
  { symbol: "o", label: "o", titleZh: "轻音鬼音 (50)", titleEn: "Ghost note (50)" },
  { symbol: ".", label: "·", titleZh: "休止符 (擦除)", titleEn: "Rest (erase)" },
] as const;

const CYCLE: Record<string, string> = { ".": "x", x: "X", X: "o", o: "." };

function cellClasses(symbol: string, step: number): string {
  const parts = ["step-cell"];
  if (step === 0) parts.push("bar-start");
  else if (step % 4 === 0) parts.push("beat-start");
  if (symbol !== "." && symbol !== "-") {
    parts.push("hit");
    if (symbol === "X") parts.push("accent");
    if (symbol === "o") parts.push("ghost");
  }
  return parts.join(" ");
}

interface MidiLogRow {
  id: number;
  kind: "play" | "press";
  pad: string;
  label: string;
  noteLabel: string;
  velocity: number;
}

export interface BeatWorkbenchPanelProps {
  locale: Locale;
  isGuide: boolean;
  presetId: string;
  patternName: string;
  bpm: number;
  swing: number;
  playing: boolean;
  tracks: DemoTrack[];
  highlightedPad: string | null;
  onHighlightPad: (pad: string | null) => void;
  onSelectPreset: (id: string, autoPlay?: boolean) => void;
  onChangeBpm: (next: number) => void;
  onChangeSwing: (next: number) => void;
  onUpdateStep: (trackIdx: number, stepIdx: number, nextSym: string) => void;
}

export function BeatWorkbenchPanel({
  locale,
  isGuide,
  presetId,
  patternName,
  bpm,
  swing,
  tracks,
  highlightedPad,
  onHighlightPad,
  onSelectPreset,
  onChangeBpm,
  onChangeSwing,
  onUpdateStep,
}: BeatWorkbenchPanelProps) {
  const [editorSubTab, setEditorSubTab] = useState<"grid" | "text">("grid");
  const [brush, setBrush] = useState<string>("cycle");
  const [agentRunningId, setAgentRunningId] = useState<string | null>(null);
  const [agentLogs, setAgentLogs] = useState<readonly string[]>(() => {
    const init = DEMO_PRESETS[0];
    return init ? init.mcpCalls : [];
  });
  const [midiRows, setMidiRows] = useState<MidiLogRow[]>([
    { id: 1, kind: "play", pad: "A.", label: "kick", noteLabel: "C2", velocity: 127 },
    { id: 2, kind: "play", pad: "A5", label: "hat", noteLabel: "G2", velocity: 100 },
    { id: 3, kind: "press", pad: "A1", label: "snare", noteLabel: "Eb2", velocity: 112 },
  ]);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const paintingRef = useRef<{ trackIdx: number; value: string } | null>(null);
  const colRefs = useRef<Record<number, HTMLElement[]>>({});
  const activeStepRef = useRef<number | null>(null);
  const nextLogId = useRef(10);

  const totalSteps = Math.max(16, tracks[0]?.symbols.length ?? 16);
  const bars = totalSteps >= 64 ? 4 : totalSteps >= 32 ? 2 : 1;

  // Imperative 60fps playhead highlight over Step Grid
  useEffect(() => {
    const updatePlayhead = (nextStep: number | null) => {
      if (nextStep === activeStepRef.current) return;
      if (activeStepRef.current !== null) {
        for (const el of colRefs.current[activeStepRef.current] ?? []) {
          el.classList.remove("playhead");
        }
      }
      activeStepRef.current = nextStep;
      if (nextStep === null) return;
      const targets = colRefs.current[nextStep] ?? [];
      for (const el of targets) {
        el.classList.add("playhead");
      }

      const scroller = scrollerRef.current;
      const firstCell = targets[0];
      if (scroller && firstCell && scroller.scrollWidth > scroller.clientWidth && !paintingRef.current) {
        const left =
          firstCell.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft;
        if (left < scroller.scrollLeft + 150 || left > scroller.scrollLeft + scroller.clientWidth - 40) {
          scroller.scrollLeft = Math.max(0, left - 160);
        }
      }
    };

    return demoBus.onStep(updatePlayhead);
  }, []);

  // Capture live note traffic in compact MIDI I/O monitor
  useEffect(() => {
    return demoBus.onNote((ev: DemoNoteEvent) => {
      if (!ev.on) return;
      nextLogId.current += 1;
      const entry: MidiLogRow = {
        id: nextLogId.current,
        kind: ev.kind,
        pad: ev.pad,
        label: ev.label ?? ev.role,
        noteLabel: noteName(ev.note),
        velocity: ev.velocity,
      };
      setMidiRows((prev) => [entry, ...prev].slice(0, 5));
    });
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

  const runAgentPrompt = useCallback(
    (id: string) => {
      const preset = DEMO_PRESETS.find((p) => p.id === id);
      if (!preset) return;
      setAgentRunningId(id);
      setAgentLogs([
        locale === "zh-CN" ? `Agent 正在调用 KOII MCP 生成「${preset.label}」...` : `Agent calling MCP for "${preset.label}"...`,
      ]);
      window.setTimeout(() => {
        setAgentLogs(preset.mcpCalls);
        setAgentRunningId(null);
        onSelectPreset(id, true);
      }, 360);
    },
    [locale, onSelectPreset],
  );

  const simulateHwTap = useCallback(() => {
    const hwPool = ["A1", "A4", "A2", "A."] as const;
    const chosen = hwPool[Math.floor(Math.random() * hwPool.length)] ?? "A1";
    const meta = DEFAULT_PAD_KIT[chosen];
    const synth = getDemoSynth();
    synth.trigger(meta?.role ?? "snare", 118, meta?.note ?? 39);
    demoBus.emitNote({
      pad: chosen,
      role: meta?.role ?? "snare",
      note: meta?.note ?? 39,
      velocity: 118,
      on: true,
      kind: "press",
      label: meta?.alias ?? "hw pad",
    });
  }, []);

  const patternText = useMemo(() => serializePatternText(bpm, swing, tracks), [bpm, swing, tracks]);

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
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] border-[1.5px] border-te-ink bg-te-orange-soft/75 px-3 py-1.5 text-xs text-te-ink">
          <span className="flex items-center gap-1.5 font-medium">
            <SparklesIcon className="size-3.5 text-te-orange shrink-0" />
            {locale === "zh-CN"
              ? "新手导览：在左侧点任意 AI Agent 提示词自动写鼓点，或直接在右侧格子里涂抹写拍；鼠标悬停在轨道名上可与上方 EP-133 真机打击垫双向高亮。"
              : "Guide Tip: Click an AI Agent prompt on the left to compose via MCP, or paint cells on the right. Hover track names to highlight hardware pads above."}
          </span>
        </div>
      ) : null}

      <div className="grid gap-3 lg:grid-cols-12">
        {/* Left: AI Agent MCP Console + Bidirectional MIDI Monitor */}
        <div className="space-y-3 lg:col-span-4">
          <div className="rounded-[4px] border-[1.5px] border-te-ink bg-paper p-3 shadow-te-sm">
            <div className="flex items-center justify-between gap-2 border-b border-paper-3 pb-2">
              <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-te-ink">
                <BotIcon className="size-3.5 text-te-orange" />
                {locale === "zh-CN" ? "AI Agent MCP 协同台" : "AI Agent MCP Console"}
              </div>
              <span className="rounded-[2px] bg-te-ink px-1.5 py-0.5 font-mono text-[9px] font-bold text-paper">
                MCP STDIO
              </span>
            </div>

            <p className="mt-2 text-[11px] text-te-ink-2">
              {locale === "zh-CN"
                ? "点选自然语言指令，模拟 Claude / Cursor / Antigravity 调用 MCP 工具实时写拍："
                : "Click a prompt to watch any MCP agent validate notation & play on hardware:"}
            </p>

            <div className="mt-2 space-y-1.5">
              {DEMO_PRESETS.map((p) => {
                const isSelected = presetId === p.id;
                const isBusy = agentRunningId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => runAgentPrompt(p.id)}
                    className={`w-full rounded-[3px] border px-2.5 py-1.5 text-left text-[11px] transition-colors cursor-pointer ${
                      isSelected
                        ? "border-te-ink bg-te-orange-soft/60 text-te-ink font-semibold"
                        : "border-te-ink/35 bg-paper-2/70 text-te-ink-2 hover:border-te-ink hover:bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[9.5px] font-bold text-te-orange">{p.label}</span>
                      <span className="font-mono text-[9px] text-te-muted">
                        {isBusy ? "MCP..." : "▶ RUN"}
                      </span>
                    </div>
                    <div className="mt-0.5 line-clamp-1">
                      “{locale === "zh-CN" ? p.agentPromptZh : p.agentPromptEn}”
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5 rounded-[3px] border border-te-ink bg-[#151516] p-2 font-mono text-[10px] text-paper">
              {agentLogs.map((line, i) => (
                <div key={`${i}-${line}`} className="flex items-start gap-1.5 leading-snug">
                  <CheckCircle2Icon className="mt-0.5 size-2.5 shrink-0 text-good" />
                  <span className="break-all text-white/85">{line}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Live Bidirectional MIDI Monitor */}
          <div className="rounded-[4px] border-[1.5px] border-te-ink bg-paper p-3 shadow-te-sm">
            <div className="flex items-center justify-between gap-2 border-b border-paper-3 pb-2">
              <div className="flex items-center gap-1.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-te-ink">
                <RadioIcon className="size-3.5 text-te-blue" />
                {locale === "zh-CN" ? "双向 MIDI 监视器" : "Bidirectional MIDI"}
              </div>
              <button
                type="button"
                onClick={simulateHwTap}
                className="rounded-[2px] border border-te-ink bg-te-blue/15 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-te-ink hover:bg-te-blue/30 cursor-pointer"
              >
                {locale === "zh-CN" ? "模拟真机拍垫" : "Simulate HW Tap"}
              </button>
            </div>

            <div className="mt-2 space-y-1 font-mono text-[10px]">
              {midiRows.map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between rounded-[2px] bg-paper-2/70 px-2 py-1"
                >
                  <span
                    className={`rounded-[2px] px-1 py-0.5 text-[8.5px] font-bold ${
                      row.kind === "press"
                        ? "bg-te-blue text-paper"
                        : "bg-te-orange text-te-ink"
                    }`}
                  >
                    {row.kind === "press" ? "HW → WEB" : "AGENT → HW"}
                  </span>
                  <span className="font-bold text-te-ink">
                    {row.pad} {row.label}
                  </span>
                  <span className="text-te-muted">
                    {row.noteLabel} · v{row.velocity}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Authentic KOII Studio Pattern Editor (Grid + Text) */}
        <div className="te-panel p-3.5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-te-ink/10 pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-[5px] border border-te-ink/15 bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-te-ink">
                {patternName}
              </span>
              <span className="font-mono text-[10px] text-te-muted">
                {bars} {bars > 1 ? "BARS" : "BAR"} · 1/16
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-[6px] border border-te-ink/15 bg-paper-2 p-0.5 font-mono text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setEditorSubTab("grid")}
                className={`rounded-[4px] px-2.5 py-0.5 cursor-pointer ${
                  editorSubTab === "grid" ? "bg-te-ink text-paper" : "text-te-ink-2 hover:text-te-ink"
                }`}
              >
                {locale === "zh-CN" ? "网格 Grid" : "Grid"}
              </button>
              <button
                type="button"
                onClick={() => setEditorSubTab("text")}
                className={`rounded-[4px] px-2.5 py-0.5 cursor-pointer ${
                  editorSubTab === "text" ? "bg-te-ink text-paper" : "text-te-ink-2 hover:text-te-ink"
                }`}
              >
                {locale === "zh-CN" ? "音符记号 Text" : "Notation"}
              </button>
            </div>
          </div>

          {/* Tempo + Swing + Brush Bar */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[6px] border border-te-ink/10 bg-paper-2 px-2.5 py-1.5 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-1.5">
                <span className="font-num text-[10px] font-bold uppercase tracking-[0.06em] text-te-muted">
                  BPM
                </span>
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
                <span className="font-num text-[10px] font-bold uppercase tracking-[0.06em] text-te-muted">
                  SWING
                </span>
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
            </div>

            {editorSubTab === "grid" ? (
              <div className="flex items-center gap-1">
                <span className="mr-1 font-mono text-[9.5px] font-bold uppercase text-te-muted">
                  {locale === "zh-CN" ? "画笔" : "BRUSH"}
                </span>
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

          {editorSubTab === "grid" ? (
            <div ref={scrollerRef} className="step-grid-wrap thin-scroll mt-3">
              <div className="step-grid" data-bars={bars} style={{ "--steps": totalSteps } as React.CSSProperties}>
                <div className="step-grid-row step-grid-header">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-te-muted">
                    {locale === "zh-CN" ? "声部 TRACK" : "TRACK"}
                  </div>
                  <div className="step-cells">
                    {Array.from({ length: totalSteps }, (_, step) => (
                      <div
                        key={`h-${step + 1}`}
                        ref={(el) => registerCol(step, el)}
                        className={cellClasses(".", step)}
                      >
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
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 pr-1">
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
                          title={locale === "zh-CN" ? "点击试听该声部" : "Click to audition track"}
                          className="inline-flex items-center gap-1 truncate text-left font-mono text-xs font-bold text-te-ink hover:text-te-orange cursor-pointer"
                        >
                          <PlayIcon className="size-2.5 text-te-orange shrink-0" />
                          <span>{track.name}</span>
                        </button>
                        <span className="font-num text-[10px] font-semibold text-te-muted">{track.pad}</span>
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
          ) : (
            <div className="mt-3 space-y-2">
              <pre className="pattern-textarea overflow-x-auto">{patternText}</pre>
              <p className="font-mono text-[10.5px] text-te-muted">
                {locale === "zh-CN"
                  ? "所有格子改动会实时同步生成上方严格记号文本，Agent 与音乐人共用同一份可读源码。"
                  : "Step edits stay 1:1 synchronized with strict notation text—human-readable & agent-editable."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
