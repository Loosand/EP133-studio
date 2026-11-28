import { ArrowDownIcon, ArrowUpIcon, HelpCircleIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PatternTarget } from "@/api/types";
import { Button } from "@/components/ui/button";
import { studioToaster } from "@/components/ui/toast";
import { noteToPad } from "@/domain/device";
import {
  addTrack,
  cloneModel,
  isHit,
  normaliseHolds,
  type PatternModel,
  patternLength,
  repeatTo,
  stepsPerBeat,
  velocityOf,
} from "@/domain/model";
import { useEditorStore } from "@/stores/editor-store";
import { useI18n } from "@/stores/i18n-store";
import { computeActiveStep } from "@/stores/realtime-bus";
import { useStudioStore } from "@/stores/studio-store";

const CYCLE: Record<string, string> = { ".": "x", "-": "x", x: "X", X: "o", o: "." };

const CORE_BRUSHES = [
  { symbol: "cycle", label: "↻", title: "Click cycles rest → hit → accent → ghost" },
  { symbol: "x", label: "x", title: "Hit (velocity 100)" },
  { symbol: "X", label: "X", title: "Accent (127)" },
  { symbol: "o", label: "o", title: "Ghost (50)" },
  { symbol: "-", label: "–", title: "Hold the previous note" },
  { symbol: ".", label: "·", title: "Rest (erase)" },
];

const VELOCITY_BRUSHES = ["1", "2", "3", "4", "5", "6", "7", "8", "9"] as const;

const KEY_ITEMS = [
  { sym: "x", brush: "x", name: "hit", detail: "velocity 100" },
  { sym: "X", brush: "X", name: "accent", detail: "velocity 127" },
  { sym: "o", brush: "o", name: "ghost", detail: "velocity 50" },
  { sym: "5", brush: "1–9", name: "level", detail: `${velocityOf("1")}–${velocityOf("9")}` },
  { sym: "-", brush: "–", name: "hold", detail: "sustain previous hit" },
  { sym: ".", brush: "·", name: "rest", detail: "silence" },
];

export function describeTarget(target: PatternTarget | null | undefined): string {
  if (!target) return "?";
  if (target.kind === "channel") return `${target.label} · pitched`;
  if (target.kind === "pad") return `${target.label} · ${target.note ?? ""}`;
  return target.label === String(target.note)
    ? `note ${target.note}`
    : `${target.label} · ${target.note ?? ""}`;
}

function targetText(target: PatternTarget | null | undefined): string | null {
  if (!target) return null;
  return target.kind === "note" && target.label === String(target.note) ? String(target.note) : target.label;
}

function cellClasses(symbol: string, repeat: boolean, step: number, beat: number, bar: number): string {
  const parts = ["step-cell"];
  if (step % bar === 0) parts.push("bar-start");
  else if (step % beat === 0) parts.push("beat-start");
  if (repeat) parts.push("repeat");
  if (symbol === "-") parts.push("hold");
  else if (isHit(symbol)) {
    parts.push("hit");
    if (symbol === "X") parts.push("accent");
    if (symbol === "o") parts.push("ghost");
  }
  return parts.join(" ");
}

interface PaintSession {
  trackIndex: number;
  value: string;
  working: PatternModel;
}

export function StepGrid() {
  const { messages } = useI18n();
  const model = useEditorStore((s) => s.model);
  const brush = useEditorStore((s) => s.brush);
  const setBrush = useEditorStore((s) => s.setBrush);
  const highlightedPad = useEditorStore((s) => s.highlightedPad);
  const setHighlightedPad = useEditorStore((s) => s.setHighlightedPad);
  const editModel = useEditorStore((s) => s.editModel);
  const commitModel = useEditorStore((s) => s.commitModel);
  const auditionTrack = useEditorStore((s) => s.auditionTrack);
  const kit = useStudioStore((s) => s.server?.kit);
  const aliases = kit?.aliases;
  const kitPads = kit?.pads;

  const [showKey, setShowKey] = useState(false);
  const [velMenuOpen, setVelMenuOpen] = useState(false);
  const [paintPreview, setPaintPreview] = useState<{ trackIndex: number; symbols: string[] } | null>(null);
  const [trackChoice, setTrackChoice] = useState<string>("kick");

  const scrollerRef = useRef<HTMLDivElement>(null);
  const velMenuRef = useRef<HTMLDivElement>(null);
  const columnRefs = useRef<Record<number, HTMLElement[]>>({});
  const activeStepRef = useRef<number | null>(null);
  const paintingRef = useRef<PaintSession | null>(null);

  useEffect(() => {
    if (!velMenuOpen) return;
    const onPointerDown = (ev: PointerEvent) => {
      if (velMenuRef.current && !velMenuRef.current.contains(ev.target as Node)) {
        setVelMenuOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setVelMenuOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [velMenuOpen]);

  const trackOptions = useMemo(() => {
    const aliasNames = Object.keys(aliases ?? {}).sort();
    const padNames = (kitPads ?? []).map((p) => p.pad);
    const channels = Array.from({ length: 16 }, (_, i) => `ch${i + 1}`);
    return { aliasNames, padNames, channels };
  }, [aliases, kitPads]);

  useEffect(() => {
    const all = [...trackOptions.aliasNames, ...trackOptions.padNames, ...trackOptions.channels];
    if (all.length > 0 && !all.includes(trackChoice)) {
      setTrackChoice(all[0] ?? "kick");
    }
  }, [trackOptions, trackChoice]);

  const applyPaintStep = useCallback((step: number) => {
    const session = paintingRef.current;
    if (!session) return;
    const track = session.working.tracks[session.trackIndex];
    if (!track) return;
    const totalLen = patternLength(session.working);
    if (step >= track.symbols.length) {
      track.symbols = repeatTo(track.symbols, totalLen);
    }
    if (session.value === "-" && (step === 0 || (track.symbols[step - 1] ?? ".") === ".")) return;
    track.symbols[step] = session.value;
    normaliseHolds(track.symbols);
    setPaintPreview({ trackIndex: session.trackIndex, symbols: [...track.symbols] });
  }, []);

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const session = paintingRef.current;
      if (!session) return;
      const el = document.elementFromPoint(event.clientX, event.clientY)?.closest?.("[data-step]");
      if (!(el instanceof HTMLElement)) return;
      const trackAttr = Number(el.dataset.track);
      const step = Number(el.dataset.step);
      if (trackAttr !== session.trackIndex || Number.isNaN(step)) return;
      applyPaintStep(step);
    };

    const endPaint = () => {
      const session = paintingRef.current;
      if (!session) return;
      paintingRef.current = null;
      setPaintPreview(null);
      commitModel(session.working);
    };

    document.addEventListener("pointermove", onPointerMove);
    document.addEventListener("pointerup", endPaint);
    document.addEventListener("pointercancel", endPaint);
    return () => {
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerup", endPaint);
      document.removeEventListener("pointercancel", endPaint);
    };
  }, [applyPaintStep, commitModel]);

  useEffect(() => {
    let raf = 0;
    const setPlayhead = (nextStep: number | null) => {
      if (nextStep === activeStepRef.current) return;
      if (activeStepRef.current !== null) {
        for (const el of columnRefs.current[activeStepRef.current] ?? []) {
          el.classList.remove("playhead");
        }
      }
      activeStepRef.current = nextStep;
      if (nextStep === null) return;
      const targets = columnRefs.current[nextStep] ?? [];
      for (const el of targets) {
        el.classList.add("playhead");
      }
      const scroller = scrollerRef.current;
      const firstCell = targets[0];
      if (scroller && firstCell && scroller.scrollWidth > scroller.clientWidth && !paintingRef.current) {
        const left =
          firstCell.getBoundingClientRect().left -
          scroller.getBoundingClientRect().left +
          scroller.scrollLeft;
        const from = scroller.scrollLeft + 160;
        const to = scroller.scrollLeft + scroller.clientWidth - 40;
        if (left < from || left > to) {
          scroller.scrollLeft = Math.max(0, left - 170);
        }
      }
    };

    const tick = () => {
      const studio = useStudioStore.getState();
      const ed = useEditorStore.getState();
      const step = computeActiveStep(studio.pass, ed.text, ed.name);
      setPlayhead(step);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      setPlayhead(null);
    };
  }, []);

  if (!model) return null;

  const length = patternLength(model);
  const beat = stepsPerBeat(model);
  const bar = beat * 4;

  const startPaint = (event: React.PointerEvent<HTMLButtonElement>, trackIndex: number, step: number) => {
    if (event.button !== 0 && event.button !== 2) return;
    event.preventDefault();
    const working = cloneModel(model);
    const track = working.tracks[trackIndex];
    if (!track) return;
    if (step >= track.symbols.length) {
      track.symbols = repeatTo(track.symbols, length);
    }
    let value: string;
    if (event.button === 2 || event.altKey) value = ".";
    else if (event.shiftKey) value = "-";
    else if (brush === "cycle") value = CYCLE[track.symbols[step] ?? "."] ?? "x";
    else value = brush;

    paintingRef.current = { trackIndex, value, working };
    applyPaintStep(step);
  };

  const handleRenameTrack = (index: number) => {
    const track = model.tracks[index];
    if (!track) return;
    const nextName = window.prompt(`Rename '${track.name}' to:`, track.name);
    if (!nextName || nextName === track.name) return;
    if (!/^[A-Za-z0-9][\w.-]*$/.test(nextName)) {
      studioToaster.error("Names use letters, digits, '.', '_' or '-'");
      return;
    }
    editModel((draft) => {
      const target = draft.tracks[index];
      if (!target) return false;
      const targetStr = targetText(target.target);
      if (targetStr && aliases?.[nextName.toLowerCase()] !== targetStr) {
        draft.maps[nextName] = targetStr;
      }
      const oldUsedElsewhere = draft.tracks.some((t, i) => i !== index && t.name === target.name);
      if (draft.maps[target.name] && !oldUsedElsewhere) {
        delete draft.maps[target.name];
      }
      target.name = nextName;
    });
  };

  // Clear column ref registry cleanly before binding current render elements
  columnRefs.current = {};
  const registerColCell = (step: number, el: HTMLElement | null) => {
    if (!el) return;
    const list = columnRefs.current[step] ?? [];
    list.push(el);
    columnRefs.current[step] = list;
  };

  const stepSlots = Array.from({ length }, (_, idx) => ({ id: idx + 1, step: idx }));
  const trackNameCounts = new Map<string, number>();
  const isVelocityBrush = /^[1-9]$/.test(brush);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <fieldset
          className="m-0 flex flex-wrap items-center gap-1 border-0 p-0"
          aria-label="Step brush palette"
        >
          <span className="mr-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-te-muted">
            {messages.beat.brush}
          </span>
          {CORE_BRUSHES.map((b) => {
            const loc = messages.beat.brushes[b.symbol];
            return (
              <button
                key={b.symbol}
                type="button"
                title={loc?.title ?? b.title}
                aria-pressed={brush === b.symbol}
                onClick={() => setBrush(b.symbol)}
                className={`min-w-7 rounded-[3px] border border-te-ink px-2 py-0.5 font-mono text-xs shadow-te-key cursor-pointer ${
                  brush === b.symbol ? "bg-te-ink text-paper" : "bg-paper text-te-ink hover:bg-white"
                }`}
              >
                {loc?.label ?? b.label}
              </button>
            );
          })}

          <div ref={velMenuRef} className="relative">
            <button
              type="button"
              aria-expanded={velMenuOpen}
              title="Velocity levels 1–9"
              onClick={() => setVelMenuOpen((v) => !v)}
              className={`rounded-[3px] border border-te-ink px-2 py-0.5 font-mono text-xs shadow-te-key cursor-pointer ${
                isVelocityBrush ? "bg-te-ink text-paper" : "bg-paper text-te-ink hover:bg-white"
              }`}
            >
              {isVelocityBrush
                ? `${messages.beat.velocityMenuLabel} ${brush}`
                : `${messages.beat.velocityMenuLabel} ▾`}
            </button>
            {velMenuOpen ? (
              <div className="absolute left-0 top-full z-30 mt-1 grid w-[124px] grid-cols-3 gap-1 rounded-[3px] border-[1.5px] border-te-ink bg-paper p-1.5 shadow-te">
                {VELOCITY_BRUSHES.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    aria-pressed={brush === lvl}
                    title={`Level ${lvl} (vel ${velocityOf(lvl) ?? 0})`}
                    onClick={() => {
                      setBrush(lvl);
                      setVelMenuOpen(false);
                    }}
                    className={`rounded-[2px] border py-1 font-num text-xs font-bold cursor-pointer ${
                      brush === lvl
                        ? "border-te-ink bg-te-orange text-te-ink"
                        : "border-te-ink/35 bg-paper-2 text-te-ink hover:border-te-ink hover:bg-white"
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </fieldset>

        <Button
          size="sm"
          variant={showKey ? "primary" : "ghost"}
          onClick={() => setShowKey((v) => !v)}
          aria-label={messages.beat.keyButton}
          title={messages.beat.keyButton}
          className="px-1.5"
        >
          <HelpCircleIcon className="size-3.5" aria-hidden="true" />
        </Button>
      </div>

      {showKey ? (
        <div className="rounded-[3px] border border-te-ink bg-paper-2 p-2.5 text-xs">
          <div className="flex flex-wrap gap-3">
            {KEY_ITEMS.map((item) => {
              const vel = velocityOf(item.sym);
              const detailText =
                item.name === "hit"
                  ? messages.beat.keyDetails.hit
                  : item.name === "accent"
                    ? messages.beat.keyDetails.accent
                    : item.name === "ghost"
                      ? messages.beat.keyDetails.ghost
                      : item.name === "level"
                        ? `${messages.beat.keyDetails.level} ${item.detail}`
                        : item.name === "hold"
                          ? messages.beat.keyDetails.hold
                          : messages.beat.keyDetails.rest;
              return (
                <div key={item.name} className="flex items-center gap-1.5">
                  <span
                    className={`${cellClasses(item.sym, false, 0, 4, 16)} w-6 pointer-events-none`}
                    style={vel ? ({ "--v": (vel / 127).toFixed(2) } as React.CSSProperties) : undefined}
                  >
                    {/^[1-9]$/.test(item.sym) ? item.sym : ""}
                  </span>
                  <code className="font-mono text-[11px] font-semibold">{item.brush}</code>
                  <span className="text-te-ink-2">
                    <strong className="text-te-ink">{item.name}</strong> {detailText}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-2 font-mono text-[10px] text-te-muted">{messages.beat.keyShortcuts}</p>
        </div>
      ) : null}

      <div ref={scrollerRef} className="step-grid-wrap thin-scroll">
        {length === 0 ? (
          <p className="py-4 font-mono text-xs text-te-muted">{messages.beat.noTracks}</p>
        ) : (
          <div className="step-grid" style={{ "--steps": length } as React.CSSProperties}>
            <div className="step-grid-row step-grid-header">
              <div className="font-mono text-[10px] uppercase tracking-[0.06em] text-te-muted">
                {messages.beat.trackHeader}
              </div>
              <div className="step-cells">
                {stepSlots.map(({ id, step }) => (
                  <div
                    key={id}
                    ref={(el) => registerColCell(step, el)}
                    className={cellClasses(".", false, step, beat, bar)}
                  >
                    {step % beat === 0
                      ? `${Math.floor(step / bar) + 1}.${Math.floor((step % bar) / beat) + 1}`
                      : ""}
                  </div>
                ))}
              </div>
            </div>

            {model.tracks.map((track, trackIdx) => {
              const seen = (trackNameCounts.get(track.name) ?? 0) + 1;
              trackNameCounts.set(track.name, seen);
              const rowKey = `${track.name}-${seen}`;
              const displaySymbols =
                paintPreview && paintPreview.trackIndex === trackIdx ? paintPreview.symbols : track.symbols;
              const own = Math.max(1, displaySymbols.length);
              const pitched = track.target?.kind === "channel" || Boolean(track.notes);
              const trackPadLabel =
                track.target?.kind === "pad"
                  ? track.target.label
                  : track.target?.note != null
                    ? (noteToPad(track.target.note)?.label ?? null)
                    : null;
              const isTrackLinked = Boolean(trackPadLabel && highlightedPad === trackPadLabel);

              return (
                <fieldset
                  key={rowKey}
                  className={`m-0 min-w-0 border-0 p-0 space-y-1 transition-colors${isTrackLinked ? " rounded-[2px] bg-te-orange-soft/65 ring-1 ring-te-orange/70" : ""}`}
                  onMouseEnter={() => {
                    if (trackPadLabel) setHighlightedPad(trackPadLabel);
                  }}
                  onMouseLeave={() => {
                    if (trackPadLabel && highlightedPad === trackPadLabel) setHighlightedPad(null);
                  }}
                >
                  <div className="step-grid-row group">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <button
                        type="button"
                        title="Click to audition, double-click to rename"
                        onClick={() => void auditionTrack(trackIdx)}
                        onDoubleClick={() => handleRenameTrack(trackIdx)}
                        className="max-w-[74px] truncate text-left font-mono text-xs font-semibold text-te-ink hover:text-te-orange cursor-pointer"
                      >
                        {track.name}
                      </button>
                      <span className="truncate font-num text-[10px] text-te-muted">
                        {describeTarget(track.target)}
                      </span>
                      <div className="ml-auto hidden items-center gap-0.5 group-hover:flex group-focus-within:flex">
                        <button
                          type="button"
                          aria-label={`Move ${track.name} up`}
                          disabled={trackIdx === 0}
                          onClick={() =>
                            editModel((draft) => {
                              const target = draft.tracks[trackIdx];
                              const prev = draft.tracks[trackIdx - 1];
                              if (!target || !prev) return false;
                              draft.tracks[trackIdx - 1] = target;
                              draft.tracks[trackIdx] = prev;
                            })
                          }
                          className="rounded-[2px] p-0.5 text-te-muted hover:text-te-ink disabled:opacity-30"
                        >
                          <ArrowUpIcon className="size-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${track.name} down`}
                          disabled={trackIdx === model.tracks.length - 1}
                          onClick={() =>
                            editModel((draft) => {
                              const target = draft.tracks[trackIdx];
                              const next = draft.tracks[trackIdx + 1];
                              if (!target || !next) return false;
                              draft.tracks[trackIdx + 1] = target;
                              draft.tracks[trackIdx] = next;
                            })
                          }
                          className="rounded-[2px] p-0.5 text-te-muted hover:text-te-ink disabled:opacity-30"
                        >
                          <ArrowDownIcon className="size-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${track.name}`}
                          onClick={() =>
                            editModel((draft) => {
                              draft.tracks.splice(trackIdx, 1);
                            })
                          }
                          className="rounded-[2px] p-0.5 text-te-muted hover:text-te-red"
                        >
                          <Trash2Icon className="size-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="step-cells">
                      {stepSlots.map(({ id, step }) => {
                        const sym = displaySymbols[step % own] ?? ".";
                        const isRepeat = step >= own;
                        const vel = velocityOf(sym);
                        const isLevel = /^[1-9]$/.test(sym);

                        return (
                          <button
                            key={id}
                            ref={(el) => registerColCell(step, el)}
                            type="button"
                            data-track={trackIdx}
                            data-step={step}
                            aria-label={`${track.name} step ${step + 1}: ${sym}`}
                            onPointerDown={(ev) => startPaint(ev, trackIdx, step)}
                            onKeyDown={(ev) => {
                              if (ev.key === "Enter" || ev.key === " ") {
                                ev.preventDefault();
                                editModel((draft) => {
                                  const t = draft.tracks[trackIdx];
                                  if (!t) return false;
                                  if (step >= t.symbols.length) t.symbols = repeatTo(t.symbols, length);
                                  const nextSym =
                                    brush === "cycle" ? (CYCLE[t.symbols[step] ?? "."] ?? "x") : brush;
                                  if (
                                    nextSym === "-" &&
                                    (step === 0 || (t.symbols[step - 1] ?? ".") === ".")
                                  ) {
                                    return false;
                                  }
                                  t.symbols[step] = nextSym;
                                  normaliseHolds(t.symbols);
                                });
                              }
                            }}
                            onContextMenu={(ev) => ev.preventDefault()}
                            className={cellClasses(sym, isRepeat, step, beat, bar)}
                            style={
                              vel ? ({ "--v": (vel / 127).toFixed(2) } as React.CSSProperties) : undefined
                            }
                          >
                            {isLevel ? sym : ""}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {pitched ? (
                    <div className="step-grid-row">
                      <span className="pr-1.5 text-right font-num text-[10px] uppercase tracking-[0.06em] text-te-muted">
                        {messages.beat.notesLabel}
                      </span>
                      <input
                        type="text"
                        defaultValue={track.notes}
                        key={`${rowKey}-${track.notes}`}
                        placeholder={messages.beat.notesPlaceholder}
                        spellCheck={false}
                        aria-label={`Notes for ${track.name}`}
                        onBlur={(ev) => {
                          const nextNotes = ev.currentTarget.value;
                          if (nextNotes !== track.notes) {
                            editModel((draft) => {
                              const t = draft.tracks[trackIdx];
                              if (t) t.notes = nextNotes;
                            });
                          }
                        }}
                        onKeyDown={(ev) => {
                          if (ev.key === "Enter") ev.currentTarget.blur();
                        }}
                        className="w-full rounded-[3px] border border-dashed border-te-ink-2 bg-white px-2 py-1 font-mono text-xs text-te-ink focus:outline-2 focus:outline-te-orange"
                      />
                    </div>
                  ) : null}
                </fieldset>
              );
            })}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <label
          htmlFor="add-track-select"
          className="font-mono text-[10px] font-semibold uppercase text-te-muted"
        >
          {messages.beat.addTrack}
        </label>
        <select
          id="add-track-select"
          value={trackChoice}
          onChange={(ev) => setTrackChoice(ev.target.value)}
          className="max-w-[220px] rounded-[3px] border-[1.5px] border-te-ink bg-white px-2 py-1 font-mono text-xs text-te-ink"
        >
          {trackOptions.aliasNames.length > 0 ? (
            <optgroup label={messages.beat.groupKitNames}>
              {trackOptions.aliasNames.map((val) => (
                <option key={val} value={val}>
                  {val}
                </option>
              ))}
            </optgroup>
          ) : null}
          {trackOptions.padNames.length > 0 ? (
            <optgroup label={messages.beat.groupPads}>
              {trackOptions.padNames.map((val) => (
                <option key={val} value={val}>
                  {val}
                </option>
              ))}
            </optgroup>
          ) : null}
          <optgroup label={messages.beat.groupChannels}>
            {trackOptions.channels.map((val) => (
              <option key={val} value={val}>
                {val}
              </option>
            ))}
          </optgroup>
        </select>

        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            editModel((draft) => {
              addTrack(draft, trackChoice, /^ch\d+$/.test(trackChoice));
            })
          }
        >
          <PlusIcon className="size-3.5" aria-hidden="true" />
          {messages.beat.addButton}
        </Button>
      </div>
    </div>
  );
}
