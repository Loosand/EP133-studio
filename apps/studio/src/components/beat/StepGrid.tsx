import { noteToPad } from "@ep133/core/device";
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
} from "@ep133/core/model";
import { Button, PlainButton } from "@ep133/ui/button";
import { Input } from "@ep133/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@ep133/ui/popover";
import { SelectField } from "@ep133/ui/select";
import { ArrowDownIcon, ArrowUpIcon, MusicIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PatternTarget } from "@/api/types";
import { studioToaster } from "@/components/ui/toast";
import { useEditorStore } from "@/stores/editor-store";
import { useI18n } from "@/stores/i18n-store";
import { computeActiveStep } from "@/stores/realtime-bus";
import { useSampleBankStore } from "@/stores/sample-bank-store";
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

const VEL_SCALE = ["o", "1", "2", "3", "4", "5", "6", "7", "8", "9", "x", "X"] as const;
const CHROMATIC_KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;
const OCTAVES = [2, 3, 4, 5] as const;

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

const STEP_GRID_ROW_CLS = "grid grid-cols-[184px_minmax(0,1fr)] items-center gap-2";
const STEP_TRACK_STICKY_CLS = "sticky left-0 z-[2] bg-paper pr-1.5";
const STEP_CELLS_CLS = "grid [grid-template-columns:var(--step-columns)] gap-[3px]";

function cellClasses(
  symbol: string,
  repeat: boolean,
  step: number,
  beat: number,
  bar: number,
  isHeader = false,
): string {
  if (isHeader) {
    return "flex h-4.5 cursor-default select-none items-center justify-start font-num text-[10px] text-te-muted [&.playhead]:font-bold [&.playhead]:text-te-orange";
  }

  const isBeatAlt = Math.floor(step / beat) % 2 === 1;
  const isBarStart = step % bar === 0;
  const isBeatStart = !isBarStart && step % beat === 0;
  const isHold = symbol === "-";
  const hit = !isHold && isHit(symbol);

  const surfaceCls = isHold
    ? "border-transparent bg-transparent"
    : hit
      ? "border-te-ink/35 bg-te-white"
      : isBeatAlt
        ? "border-line bg-paper-2"
        : "border-line bg-te-plate";

  const boundaryCls =
    !hit && !isHold
      ? isBarStart
        ? "border-l-2 border-l-te-orange"
        : isBeatStart
          ? "border-l-2 border-l-line-strong"
          : ""
      : "";

  return [
    "relative flex h-7 cursor-pointer select-none items-end justify-center rounded-xs border font-num text-[10px] transition-colors [&.playhead]:z-[1] [&.playhead]:outline-2 [&.playhead]:outline-te-orange [&.playhead]:outline-offset-1",
    isHold ? "overflow-visible" : "overflow-hidden",
    surfaceCls,
    boundaryCls,
    repeat ? "opacity-35" : "",
  ]
    .filter(Boolean)
    .join(" ");
}

interface PaintSession {
  mode: "paint" | "pending-cycle" | "velocity";
  trackIndex: number;
  value: string;
  working: PatternModel;
  startY: number;
  anchorStep: number;
  baseVelIdx: number;
  moved: boolean;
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
  const mutedPads = useStudioStore((s) => s.mutedPads);
  const soloPads = useStudioStore((s) => s.soloPads);
  const togglePadMute = useStudioStore((s) => s.togglePadMute);
  const togglePadSolo = useStudioStore((s) => s.togglePadSolo);
  const sampleCatalog = useSampleBankStore((s) => s.catalog);
  const activeKitId = useSampleBankStore((s) => s.activeKitId);
  const padOverrides = useSampleBankStore((s) => s.padOverrides);
  const aliases = kit?.aliases;
  const kitPads = kit?.pads;

  const sampleNameByPad = useMemo(() => {
    const out: Record<string, string> = {};
    if (!sampleCatalog) return out;
    const byId = new Map(sampleCatalog.samples.map((s) => [s.id, s.name]));
    const activeKit = sampleCatalog.kits.find((k) => k.id === activeKitId) ?? sampleCatalog.kits[0];
    if (activeKit) {
      for (const [pad, sid] of Object.entries(activeKit.pads)) {
        const name = byId.get(sid);
        if (name) out[pad] = name;
      }
    }
    for (const [pad, sid] of Object.entries(padOverrides)) {
      const name = byId.get(sid);
      if (name) out[pad] = name;
    }
    return out;
  }, [sampleCatalog, activeKitId, padOverrides]);

  const [velMenuOpen, setVelMenuOpen] = useState(false);
  const [paintPreview, setPaintPreview] = useState<{
    trackIndex: number;
    symbols: string[];
    scrubVel?: { step: number; vel: number } | null;
  } | null>(null);
  const [trackChoice, setTrackChoice] = useState<string>("kick");
  const [pianoOctave, setPianoOctave] = useState<number>(3);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const columnRefs = useRef<Record<number, HTMLElement[]>>({});
  const activeStepRef = useRef<number | null>(null);
  const paintingRef = useRef<PaintSession | null>(null);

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
    setPaintPreview({ trackIndex: session.trackIndex, symbols: [...track.symbols], scrubVel: null });
  }, []);

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const session = paintingRef.current;
      if (!session) return;

      const dy = session.startY - event.clientY;
      if (session.mode === "pending-cycle") {
        if (Math.abs(dy) >= 10) {
          session.mode = "velocity";
          session.moved = true;
        } else {
          const el = document.elementFromPoint(event.clientX, event.clientY)?.closest?.("[data-step]");
          if (el instanceof HTMLElement) {
            const trackAttr = Number(el.dataset.track);
            const step = Number(el.dataset.step);
            if (trackAttr === session.trackIndex && !Number.isNaN(step) && step !== session.anchorStep) {
              session.mode = "paint";
              session.moved = true;
              applyPaintStep(session.anchorStep);
              applyPaintStep(step);
            }
          }
          return;
        }
      }

      if (session.mode === "velocity") {
        const track = session.working.tracks[session.trackIndex];
        if (!track) return;
        const deltaSteps = Math.round(dy / 10);
        const nextIdx = Math.min(VEL_SCALE.length - 1, Math.max(0, session.baseVelIdx + deltaSteps));
        const nextSym = VEL_SCALE[nextIdx] ?? "x";
        track.symbols[session.anchorStep] = nextSym;
        setPaintPreview({
          trackIndex: session.trackIndex,
          symbols: [...track.symbols],
          scrubVel: { step: session.anchorStep, vel: velocityOf(nextSym) ?? 100 },
        });
        return;
      }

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
      if (session.mode === "pending-cycle" && !session.moved) {
        applyPaintStep(session.anchorStep);
      }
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
    const currentSym = track.symbols[step] ?? ".";
    const isEraseOrHold = event.button === 2 || event.altKey || event.shiftKey;
    const isHitCycle = !isEraseOrHold && brush === "cycle" && currentSym !== "-" && isHit(currentSym);

    let value: string;
    if (event.button === 2 || event.altKey) value = ".";
    else if (event.shiftKey) value = "-";
    else if (brush === "cycle") value = CYCLE[currentSym] ?? "x";
    else value = brush;

    const baseVelIdx = Math.max(
      0,
      VEL_SCALE.indexOf(currentSym as (typeof VEL_SCALE)[number]),
    );

    if (isHitCycle) {
      paintingRef.current = {
        mode: "pending-cycle",
        trackIndex,
        value,
        working,
        startY: event.clientY,
        anchorStep: step,
        baseVelIdx: VEL_SCALE.includes(currentSym as (typeof VEL_SCALE)[number]) ? baseVelIdx : 10,
        moved: false,
      };
      return;
    }

    paintingRef.current = {
      mode: "paint",
      trackIndex,
      value,
      working,
      startY: event.clientY,
      anchorStep: step,
      baseVelIdx,
      moved: true,
    };
    applyPaintStep(step);
  };

  const handleRenameTrack = (index: number) => {
    const track = model.tracks[index];
    if (!track) return;
    const nextName = window.prompt(`Rename '${track.name}' to:`, track.name);
    if (!nextName || nextName === track.name) return;
    if (!/^[A-Za-z0-9][\w.-]*$/.test(nextName)) {
      studioToaster.error("invalidTrackName");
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
  const columns = `repeat(${length}, minmax(var(--step-size), 1fr))`;
  const trackNameCounts = new Map<string, number>();
  const existingTrackNames = new Set(model.tracks.map((t) => t.name.toLowerCase()));
  const quickAddAliases = ["kick", "snare", "hat", "clap", "openhat", "perc", "bass"]
    .filter((alias) => trackOptions.aliasNames.includes(alias) && !existingTrackNames.has(alias))
    .slice(0, 5);
  const isVelocityBrush = /^[1-9]$/.test(brush);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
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
              <PlainButton
                key={b.symbol}
                type="button"
                title={loc?.title ?? b.title}
                aria-pressed={brush === b.symbol}
                onClick={() => setBrush(b.symbol)}
                className={`min-w-7 rounded-xs border border-te-ink px-2 py-0.5 font-mono text-xs shadow-te-key cursor-pointer ${
                  brush === b.symbol ? "bg-te-ink text-te-white" : "bg-paper text-te-ink hover:bg-te-white"
                }`}
              >
                {loc?.label ?? b.label}
              </PlainButton>
            );
          })}

          <Popover open={velMenuOpen} onOpenChange={setVelMenuOpen}>
            <PopoverTrigger
              title="Velocity levels 1–9"
              className={`rounded-xs border border-te-ink px-2 py-0.5 font-mono text-xs shadow-te-key cursor-pointer ${
                isVelocityBrush ? "bg-te-ink text-te-white" : "bg-paper text-te-ink hover:bg-te-white"
              }`}
            >
              {isVelocityBrush
                ? `${messages.beat.velocityMenuLabel} ${brush}`
                : `${messages.beat.velocityMenuLabel} ▾`}
            </PopoverTrigger>
            <PopoverContent
              aria-label="Velocity levels 1–9"
              align="start"
              sideOffset={4}
              className="z-30 w-32 max-h-dvh overflow-y-auto rounded-sm border border-te-ink bg-paper p-1.5 shadow-te"
            >
              <div className="grid grid-cols-3 gap-1">
                {VELOCITY_BRUSHES.map((lvl) => (
                  <PlainButton
                    key={lvl}
                    type="button"
                    aria-pressed={brush === lvl}
                    title={`Level ${lvl} (vel ${velocityOf(lvl) ?? 0})`}
                    onClick={() => {
                      setBrush(lvl);
                      setVelMenuOpen(false);
                    }}
                    className={`rounded-xs border py-1 font-num text-xs font-bold cursor-pointer ${
                      brush === lvl
                        ? "border-te-ink bg-te-orange text-te-white"
                        : "border-line bg-paper-2 text-te-ink hover:border-te-ink hover:bg-te-white"
                    }`}
                  >
                    {lvl}
                  </PlainButton>
                ))}
              </div>
            </PopoverContent>
          </Popover>
        </fieldset>
      </div>

      <div ref={scrollerRef} className="thin-scroll min-h-0 flex-1 overflow-x-auto px-0.5 pt-0.5 pb-2">
        {length === 0 ? (
          <p className="py-4 font-mono text-xs text-te-muted">{messages.beat.noTracks}</p>
        ) : (
          <div
            className="flex w-full min-w-max flex-col gap-1.5"
            style={
              {
                "--step-size": "22px",
                "--step-beat-gap": "4px",
                "--step-bar-gap": "10px",
                "--step-columns": columns,
              } as React.CSSProperties
            }
          >
            <div className={STEP_GRID_ROW_CLS}>
              <div
                className={`${STEP_TRACK_STICKY_CLS} font-mono text-[10px] uppercase tracking-[0.06em] text-te-muted`}
              >
                {messages.beat.trackHeader}
              </div>
              <div className={STEP_CELLS_CLS}>
                {stepSlots.map(({ id, step }) => (
                  <div
                    key={id}
                    ref={(el) => registerColCell(step, el)}
                    className={cellClasses(".", false, step, beat, bar, true)}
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
              const mixKey =
                trackPadLabel ?? (track.target?.kind === "channel" ? track.target.label : track.name);
              const hasSolo = Object.values(soloPads).some(Boolean);
              const isMuted = Boolean(mutedPads[mixKey]);
              const isSolo = Boolean(soloPads[mixKey]);
              const isDimmed = isMuted || (hasSolo && !isSolo);
              const boundSampleName = trackPadLabel ? sampleNameByPad[trackPadLabel] : undefined;

              return (
                <fieldset
                  key={rowKey}
                  className={`m-0 min-w-0 border-0 p-0 space-y-1 transition-colors${isTrackLinked ? " rounded-xs bg-te-orange-soft/65 ring-1 ring-te-orange/70" : ""}`}
                  onMouseEnter={() => {
                    if (trackPadLabel) setHighlightedPad(trackPadLabel);
                  }}
                  onMouseLeave={() => {
                    if (trackPadLabel && highlightedPad === trackPadLabel) setHighlightedPad(null);
                  }}
                >
                  <div className={`${STEP_GRID_ROW_CLS} group`}>
                    <div className={`${STEP_TRACK_STICKY_CLS} flex min-w-0 items-center gap-1`}>
                      <div className="flex min-w-0 flex-1 flex-col leading-tight">
                        <PlainButton
                          type="button"
                          title={
                            boundSampleName
                              ? `${track.name} (${boundSampleName}) · Click to audition, double-click to rename`
                              : "Click to audition, double-click to rename"
                          }
                          onClick={() => void auditionTrack(trackIdx)}
                          onDoubleClick={() => handleRenameTrack(trackIdx)}
                          className="w-full truncate text-left font-mono text-xs font-semibold text-te-ink hover:text-te-orange cursor-pointer"
                        >
                          {track.name}
                        </PlainButton>
                        <span
                          title={boundSampleName}
                          className="w-full truncate font-num text-[9.5px] text-te-muted"
                        >
                          {boundSampleName ?? describeTarget(track.target)}
                        </span>
                      </div>
                      <div className="ml-auto flex shrink-0 items-center gap-0.5">
                        <PlainButton
                          type="button"
                          aria-label={`Mute ${track.name}`}
                          aria-pressed={isMuted}
                          onClick={() => togglePadMute(mixKey)}
                          className={`inline-flex size-4 items-center justify-center rounded-xs border font-mono text-[9px] font-bold cursor-pointer ${
                            isMuted
                              ? "border-te-red bg-te-red text-te-white"
                              : "border-line bg-paper text-te-muted hover:border-te-ink hover:text-te-ink"
                          }`}
                        >
                          M
                        </PlainButton>
                        <PlainButton
                          type="button"
                          aria-label={`Solo ${track.name}`}
                          aria-pressed={isSolo}
                          onClick={() => togglePadSolo(mixKey)}
                          className={`inline-flex size-4 items-center justify-center rounded-xs border font-mono text-[9px] font-bold cursor-pointer ${
                            isSolo
                              ? "border-te-orange bg-te-orange text-te-white"
                              : "border-line bg-paper text-te-muted hover:border-te-ink hover:text-te-ink"
                          }`}
                        >
                          S
                        </PlainButton>
                        <div className="hidden group-hover:flex group-focus-within:flex absolute right-10 top-1/2 -translate-y-1/2 items-center rounded-xs border border-line bg-paper px-0.5 shadow-te-key">
                          <PlainButton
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
                            className="rounded-xs p-0.5 text-te-muted hover:text-te-ink disabled:opacity-30"
                          >
                            <ArrowUpIcon className="size-3" aria-hidden="true" />
                          </PlainButton>
                          <PlainButton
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
                            className="rounded-xs p-0.5 text-te-muted hover:text-te-ink disabled:opacity-30"
                          >
                            <ArrowDownIcon className="size-3" aria-hidden="true" />
                          </PlainButton>
                          <PlainButton
                            type="button"
                            aria-label={`Remove ${track.name}`}
                            onClick={() =>
                              editModel((draft) => {
                                draft.tracks.splice(trackIdx, 1);
                              })
                            }
                            className="rounded-xs p-0.5 text-te-muted hover:text-te-red"
                          >
                            <Trash2Icon className="size-3" aria-hidden="true" />
                          </PlainButton>
                        </div>
                      </div>
                    </div>

                    <div className={`${STEP_CELLS_CLS}${isDimmed ? " opacity-45" : ""}`}>
                      {stepSlots.map(({ id, step }) => {
                        const sym = displaySymbols[step % own] ?? ".";
                        const isRepeat = step >= own;
                        const vel = velocityOf(sym);
                        const isHold = sym === "-";
                        const nextIsHold = step + 1 < length && (displaySymbols[(step + 1) % own] ?? ".") === "-";
                        const hit = !isHold && isHit(sym);
                        const isAccent = hit && sym === "X";
                        const isGhost = hit && sym === "o";
                        const barHeightPct = Math.max(22, Math.round(((vel ?? 100) / 127) * 100));
                        const scrubbingThis =
                          paintPreview?.trackIndex === trackIdx && paintPreview?.scrubVel?.step === step;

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
                          >
                            {isHold ? (
                              <span
                                aria-hidden="true"
                                className={`pointer-events-none absolute top-1/2 -translate-y-1/2 h-2 -left-1 bg-te-ink-2 ${
                                  nextIsHold ? "-right-0.5 rounded-none" : "right-0.5 rounded-r-full"
                                }`}
                              />
                            ) : hit ? (
                              <span
                                aria-hidden="true"
                                style={{ height: `${barHeightPct}%` }}
                                className={`w-full transition-[height] duration-75 ${
                                  isAccent
                                    ? "bg-te-orange"
                                    : isGhost
                                      ? "bg-te-grey"
                                      : "bg-te-ink"
                                }`}
                              />
                            ) : null}
                            {scrubbingThis ? (
                              <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-te-screen/80 font-num text-[9px] font-bold text-te-screen-orange">
                                {paintPreview?.scrubVel?.vel}
                              </span>
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {pitched ? (
                    <div className={STEP_GRID_ROW_CLS}>
                      <span
                        className={`${STEP_TRACK_STICKY_CLS} text-right font-num text-[10px] uppercase tracking-[0.06em] text-te-muted`}
                      >
                        {messages.beat.notesLabel}
                      </span>
                      <div className="flex min-w-0 items-center gap-1.5">
                        <Input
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
                          className="min-w-0 flex-1 rounded-sm border border-dashed border-line-strong bg-te-white px-2 py-1 font-mono text-xs text-te-ink focus:outline-2 focus:outline-te-orange"
                        />
                        <Popover>
                          <PopoverTrigger
                            aria-label={`Mini keyboard for ${track.name}`}
                            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-sm border border-te-ink bg-te-plate px-2 font-mono text-[10px] font-bold uppercase text-te-ink shadow-te-key hover:bg-te-white cursor-pointer"
                          >
                            <MusicIcon className="size-3 text-te-orange" aria-hidden="true" />
                            <span>KEYS</span>
                          </PopoverTrigger>
                          <PopoverContent align="end" className="w-72 border-te-ink bg-paper p-2">
                            <div className="mb-2 flex items-center justify-between border-b border-te-line-soft pb-1.5">
                              <span className="font-mono text-[10px] font-bold uppercase text-te-ink-2">
                                OCTAVE
                              </span>
                              <div className="flex items-center gap-1">
                                {OCTAVES.map((oct) => (
                                  <PlainButton
                                    key={oct}
                                    type="button"
                                    onClick={() => setPianoOctave(oct)}
                                    className={`h-5 rounded-xs border px-1.5 font-num text-[10px] font-bold cursor-pointer ${
                                      pianoOctave === oct
                                        ? "border-te-ink bg-te-orange text-te-white"
                                        : "border-line bg-te-plate text-te-ink hover:bg-te-white"
                                    }`}
                                  >
                                    {oct}
                                  </PlainButton>
                                ))}
                              </div>
                            </div>
                            <div className="grid grid-cols-6 gap-1">
                              {CHROMATIC_KEYS.map((note) => {
                                const sharp = note.includes("#");
                                const token = `${note}${pianoOctave}`;
                                return (
                                  <PlainButton
                                    key={note}
                                    type="button"
                                    onClick={() => {
                                      editModel((draft) => {
                                        const t = draft.tracks[trackIdx];
                                        if (!t) return false;
                                        const curr = t.notes.trim();
                                        t.notes = curr ? `${curr} ${token}` : token;
                                      });
                                    }}
                                    className={`h-7 rounded-xs border border-te-ink font-mono text-[10px] font-bold shadow-te-key cursor-pointer active:translate-y-0.5 active:shadow-none ${
                                      sharp
                                        ? "bg-te-ink text-te-white hover:opacity-90"
                                        : "bg-te-white text-te-ink hover:bg-te-plate"
                                    }`}
                                  >
                                    {token}
                                  </PlainButton>
                                );
                              })}
                            </div>
                          </PopoverContent>
                        </Popover>
                      </div>
                    </div>
                  ) : null}
                </fieldset>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-auto shrink-0 flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
        <label
          id="add-track-label"
          htmlFor="add-track-select"
          className="font-mono text-[10px] font-semibold uppercase text-te-muted"
        >
          {messages.beat.addTrack}
        </label>
        <SelectField
          id="add-track-select"
          aria-labelledby="add-track-label"
          value={trackChoice}
          onValueChange={setTrackChoice}
          className="max-w-56 rounded-sm border border-line bg-te-white px-2 py-1 font-mono text-xs text-te-ink"
          items={[
            { label: messages.beat.groupKitNames, values: trackOptions.aliasNames },
            { label: messages.beat.groupPads, values: trackOptions.padNames },
            { label: messages.beat.groupChannels, values: trackOptions.channels },
          ]
            .filter(({ values }) => values.length > 0)
            .map(({ label, values }) => ({
              type: "group",
              label,
              items: values.map((value) => ({ value, label: value })),
            }))}
        />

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

        {quickAddAliases.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1 pl-1">
            {quickAddAliases.map((alias) => (
              <PlainButton
                key={alias}
                type="button"
                onClick={() =>
                  editModel((draft) => {
                    addTrack(draft, alias, false);
                  })
                }
                className="inline-flex items-center gap-0.5 rounded-xs border border-line bg-paper-2 px-1.5 py-0.5 font-mono text-[10px] font-medium text-te-ink-2 hover:border-te-ink hover:bg-paper hover:text-te-ink cursor-pointer"
              >
                +{alias}
              </PlainButton>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
