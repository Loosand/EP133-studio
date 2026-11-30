import { Button, PlainButton } from "@ep133/ui/button";
import { ClipCapsule, type ClipCurvePoint, type ClipMiniStep } from "@ep133/ui/clip-capsule";
import { Input, Textarea } from "@ep133/ui/input";
import { KeycapBadge } from "@ep133/ui/keycap-badge";
import { LcdReadout } from "@ep133/ui/lcd-readout";
import { SelectField } from "@ep133/ui/select";
import { Tabs, TabsIndicator, TabsList, TabsTab } from "@ep133/ui/tabs";
import { Toggle } from "@ep133/ui/toggle";
import { FilePlus2Icon, PlayIcon, RepeatIcon, SaveIcon, SquareIcon, Trash2Icon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SongSummary } from "@/api/types";
import { DRAG_PATTERN_TYPE, DRAG_SECTION_TYPE, formatSeconds, measureSection } from "@/domain/arranger";
import { useEditorStore } from "@/stores/editor-store";
import { useI18n } from "@/stores/i18n-store";
import { useSongStore } from "@/stores/song-store";
import { useStudioStore } from "@/stores/studio-store";

const EMPTY_SONGS: SongSummary[] = [];

const ARR_TOOL_CLS =
  "rounded-xs border border-transparent bg-transparent px-1 py-0.5 font-num text-[11px] leading-none text-te-ink-2 hover:border-line-strong hover:bg-te-white hover:text-te-ink cursor-pointer";
const ARR_LANE_BASE_CLS =
  "flex min-h-13 min-w-0 items-center gap-2 border-r border-b border-r-te-ink border-b-te-line-soft bg-paper px-2 py-1.5 [&.arr-drop]:ring-2 [&.arr-drop]:ring-inset [&.arr-drop]:ring-te-orange";
const KEYCAP_GROUPS = ["A", "B", "C", "D"] as const;

type DerivedClip =
  | { kind: "midi-grid"; lanes: number; totalSteps: number; steps: ClipMiniStep[] }
  | { kind: "ink-wave"; peaks: number[]; stereo: boolean }
  | { kind: "automation-curve"; points: ClipCurvePoint[] };

function deriveClipContent(lane: string, laneIdx: number, patternText?: string): DerivedClip {
  if (/fader|auto|fx|sweep/i.test(lane)) {
    return {
      kind: "automation-curve",
      points: [
        { x: 0.05, y: 0.3 },
        { x: 0.34, y: 0.72 },
        { x: 0.66, y: 0.42 },
        { x: 0.94, y: 0.8 },
      ],
    };
  }

  const lines = (patternText ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(
      (line) => line.length > 0 && !line.startsWith("@") && !line.startsWith("#") && line.includes(":"),
    );

  if (
    /bass|chord|pad|vocal|sample|melod|lead|keys|bossa/i.test(lane) ||
    (laneIdx % 3 === 1 && lines.length === 0)
  ) {
    const tokens = lines.map((line) => (line.split(":")[1] ?? "").replace(/[\s|]/g, "")).join("");
    const peaks = Array.from({ length: 24 }, (_, idx) => {
      if (tokens.length > 0) {
        const ch = tokens[Math.floor((idx / 24) * tokens.length)] ?? ".";
        if (ch === "X") return 0.95;
        if (ch === "x" || /[5-9]/.test(ch)) return 0.72;
        if (ch === "-") return 0.48;
        if (ch === "o" || /[1-4]/.test(ch)) return 0.34;
        return 0.08;
      }
      return idx % 6 === 0 ? 0.85 : idx % 3 === 0 ? 0.52 : 0.16;
    });
    return { kind: "ink-wave", peaks, stereo: laneIdx % 4 === 2 };
  }

  const steps: ClipMiniStep[] = [];
  const trackLines = lines.slice(0, 3);
  trackLines.forEach((line, rowIdx) => {
    const seq = (line.split(":")[1] ?? "").replace(/[\s|]/g, "").slice(0, 16);
    for (let stepIdx = 0; stepIdx < seq.length; stepIdx++) {
      const ch = seq[stepIdx] ?? ".";
      if (ch === "." || ch === "-") continue;
      let holdLen = 1;
      while (stepIdx + holdLen < seq.length && seq[stepIdx + holdLen] === "-") {
        holdLen++;
      }
      steps.push({
        lane: rowIdx,
        step: stepIdx,
        length: holdLen,
        accent: ch === "X",
      });
    }
  });

  if (steps.length === 0) {
    steps.push(
      { lane: 0, step: 0, accent: true },
      { lane: 0, step: 8, accent: true },
      { lane: 1, step: 4 },
      { lane: 1, step: 12 },
    );
  }

  return {
    kind: "midi-grid",
    lanes: Math.max(2, Math.min(3, trackLines.length || 2)),
    totalSteps: 16,
    steps,
  };
}

export function SongArranger() {
  const { messages } = useI18n();
  const name = useSongStore((s) => s.name);
  const arrangement = useSongStore((s) => s.arrangement);
  const sections = useSongStore((s) => s.sections);
  const lanes = useSongStore((s) => s.lanes);
  const issue = useSongStore((s) => s.issue);

  const setName = useSongStore((s) => s.setName);
  const setText = useSongStore((s) => s.setText);
  const openSong = useSongStore((s) => s.openSong);
  const clear = useSongStore((s) => s.clear);
  const addLane = useSongStore((s) => s.addLane);
  const addSection = useSongStore((s) => s.addSection);
  const toggleCell = useSongStore((s) => s.toggleCell);
  const stepRepeat = useSongStore((s) => s.stepRepeat);
  const moveSection = useSongStore((s) => s.moveSection);
  const duplicateSection = useSongStore((s) => s.duplicateSection);
  const removeSection = useSongStore((s) => s.removeSection);
  const moveLane = useSongStore((s) => s.moveLane);
  const removeLane = useSongStore((s) => s.removeLane);
  const saveSong = useSongStore((s) => s.saveSong);
  const deleteSong = useSongStore((s) => s.deleteSong);

  const library = useStudioStore((s) => s.server?.library);
  const songs = useStudioStore((s) => s.server?.library?.songs) ?? EMPTY_SONGS;
  const loop = useStudioStore((s) => s.loop);
  const setLoop = useStudioStore((s) => s.setLoop);
  const playingSong = useStudioStore((s) => s.playingMark === "song");
  const playWhat = useStudioStore((s) => s.playWhat);
  const stopPlayback = useStudioStore((s) => s.stopPlayback);
  const auditionOnce = useStudioStore((s) => s.auditionOnce);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [draggingOver, setDraggingOver] = useState(false);
  const [viewMode, setViewMode] = useState<"timeline" | "text">("timeline");
  const gridHostRef = useRef<HTMLElement>(null);
  const activeDropRef = useRef<HTMLElement | null>(null);
  const playingColRef = useRef<number | null>(null);

  useEffect(() => {
    if (!confirmDelete) return;
    const timer = window.setTimeout(() => setConfirmDelete(false), 2500);
    return () => window.clearTimeout(timer);
  }, [confirmDelete]);

  const savedMatch = useMemo(() => {
    const trimmed = name.trim();
    return songs.some((s) => s.name === trimmed) ? trimmed : "";
  }, [name, songs]);

  const knownNames = useMemo(() => {
    const set = new Set<string>();
    for (const p of library?.patterns ?? []) set.add(p.name);
    for (const s of library?.songs ?? []) set.add(s.name);
    return set;
  }, [library]);

  const timings = useMemo(
    () => sections.map((sec) => measureSection(sec.layers, sec.repeat, library, lanes)),
    [sections, library, lanes],
  );
  const timingsRef = useRef(timings);
  timingsRef.current = timings;

  const totalSeconds = useMemo(
    () => timings.reduce((sum, entry) => sum + (entry.seconds ?? 0), 0),
    [timings],
  );

  // 60fps section playhead progress without re-rendering React
  useEffect(() => {
    let raf = 0;

    const clearPlayhead = () => {
      const host = gridHostRef.current;
      if (!host) return;
      for (const el of host.querySelectorAll(".arr-playing")) {
        el.classList.remove("arr-playing");
      }
      playingColRef.current = null;
    };

    const tick = () => {
      const studio = useStudioStore.getState();
      const host = gridHostRef.current;
      const pass = studio.pass;
      if (studio.playingMark === "song" && pass && pass.duration > 0 && host) {
        const rawElapsed = Math.max(0, Date.now() / 1000 - pass.started_at);
        const elapsed = pass.loop ? rawElapsed % pass.duration : rawElapsed;
        let start = 0;
        let col: number | null = null;
        let progress = 0;

        for (let idx = 0; idx < timingsRef.current.length; idx++) {
          const entry = timingsRef.current[idx];
          const len = entry?.seconds ?? 0;
          if (len > 0 && elapsed < start + len) {
            col = idx;
            progress = (elapsed - start) / len;
            break;
          }
          start += len;
        }

        if (col !== playingColRef.current) {
          for (const el of host.querySelectorAll(".arr-playing")) {
            el.classList.remove("arr-playing");
          }
          if (col !== null) {
            for (const el of host.querySelectorAll(`[data-column="${col}"]`)) {
              el.classList.add("arr-playing");
            }
          }
          playingColRef.current = col;
        }
        if (col !== null) {
          host.style.setProperty("--arr-progress", progress.toFixed(3));
        }
      } else if (playingColRef.current !== null) {
        clearPlayhead();
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      clearPlayhead();
    };
  }, []);

  const widths = timings.map((entry) =>
    entry.seconds ? Math.max(0.6, (entry.seconds / (totalSeconds || 1)) * sections.length) : 1,
  );
  const gridTemplateColumns = `minmax(150px, 210px) ${widths
    .map((w) => `minmax(88px, ${w.toFixed(3)}fr)`)
    .join(" ")} 44px`;

  const clearDropHighlight = () => {
    activeDropRef.current?.classList.remove("arr-drop");
    activeDropRef.current = null;
    setDraggingOver(false);
  };

  const handleDragOver = (ev: React.DragEvent<HTMLElement>) => {
    const types = Array.from(ev.dataTransfer.types);
    if (
      !types.includes(DRAG_PATTERN_TYPE) &&
      !types.includes(DRAG_SECTION_TYPE) &&
      !types.includes("text/plain")
    ) {
      return;
    }
    ev.preventDefault();
    ev.dataTransfer.dropEffect = types.includes(DRAG_SECTION_TYPE) ? "move" : "copy";
    const target = (ev.target as HTMLElement | null)?.closest?.("[data-drop]") as HTMLElement | null;
    if (target !== activeDropRef.current) {
      activeDropRef.current?.classList.remove("arr-drop");
      target?.classList.add("arr-drop");
      activeDropRef.current = target;
    }
    if (!draggingOver) setDraggingOver(true);
  };

  const handleDragLeave = (ev: React.DragEvent<HTMLElement>) => {
    if (gridHostRef.current?.contains(ev.relatedTarget as Node | null)) return;
    clearDropHighlight();
  };

  const handleDrop = (ev: React.DragEvent<HTMLElement>) => {
    ev.preventDefault();
    const target = (ev.target as HTMLElement | null)?.closest?.("[data-drop]") as HTMLElement | null;
    clearDropHighlight();

    const movedCol = ev.dataTransfer.getData(DRAG_SECTION_TYPE);
    if (movedCol !== "") {
      if (target?.dataset.column !== undefined) {
        moveSection(Number(movedCol), Number(target.dataset.column));
      }
      return;
    }

    const patternName = ev.dataTransfer.getData(DRAG_PATTERN_TYPE) || ev.dataTransfer.getData("text/plain");
    if (!patternName) return;

    const columnAttr = target?.dataset.column;
    const column = columnAttr !== undefined ? Number(columnAttr) : null;
    if (target?.dataset.drop === "new-section" || (sections.length === 0 && column === null)) {
      addSection([patternName]);
      return;
    }

    addLane(patternName);
    if (column !== null && !sections[column]?.layers.includes(patternName)) {
      toggleCell(patternName, column);
    }
  };

  const primaryBpm = timings.find((t) => typeof t.bpm === "number")?.bpm ?? 120;
  const patternByName = useMemo(
    () => new Map((library?.patterns ?? []).map((pat) => [pat.name, pat])),
    [library],
  );

  return (
    <div className="space-y-3">
      {/* Top Song Selector, Save Bar & Timeline/Text Mode */}
      <div className="flex flex-wrap items-center gap-2">
        <SelectField
          aria-label="Open a saved song"
          value={savedMatch}
          disabled={songs.length === 0}
          onValueChange={(value) => {
            const chosen = songs.find((s) => s.name === value);
            if (chosen) openSong(chosen);
          }}
          className="min-w-40 max-w-56 rounded-sm border border-line bg-te-white px-2 py-1 font-mono text-xs text-te-ink disabled:opacity-50"
          items={[
            {
              value: "",
              label: songs.length
                ? `${messages.song.openSongPrefix} (${songs.length})…`
                : messages.song.noSavedSongs,
            },
            ...songs.map(({ name }) => ({ value: name, label: name })),
          ]}
        />

        <Input
          type="text"
          value={name}
          onChange={(ev) => setName(ev.currentTarget.value)}
          placeholder={messages.song.songNamePlaceholder}
          spellCheck={false}
          aria-label="Song name"
          className="min-w-32 max-w-52 flex-1 rounded-sm border border-line bg-te-white px-2.5 py-1 font-mono text-xs text-te-ink focus:outline-2 focus:outline-te-orange"
        />

        <Button size="sm" variant="primary" onClick={() => void saveSong()}>
          <SaveIcon className="size-3.5" aria-hidden="true" />
          {messages.song.save}
        </Button>

        {savedMatch ? (
          <Button
            size="sm"
            variant={confirmDelete ? "dark" : "ghost"}
            onClick={() => {
              if (!confirmDelete) {
                setConfirmDelete(true);
                return;
              }
              setConfirmDelete(false);
              void deleteSong(savedMatch);
            }}
          >
            <Trash2Icon className="size-3.5" aria-hidden="true" />
            {confirmDelete ? messages.song.confirmDelete : messages.song.delete}
          </Button>
        ) : null}

        <Button size="sm" variant="ghost" onClick={clear}>
          <FilePlus2Icon className="size-3.5" aria-hidden="true" />
          {messages.song.new}
        </Button>

        <div className="ml-auto">
          <Tabs
            value={viewMode}
            onValueChange={(next) => {
              if (next) setViewMode(next as "timeline" | "text");
            }}
          >
            <TabsList aria-label="Song view mode">
              <TabsTab value="timeline">PROJECT.01</TabsTab>
              <TabsTab value="text">{messages.beat.tabText}</TabsTab>
              <TabsIndicator />
            </TabsList>
          </Tabs>
        </div>
      </div>

      {viewMode === "timeline" ? (
        <div className="space-y-2.5">
          {/* PROJECT.01 2.5D Stacked Header */}
          <div className="rounded-sm border border-te-ink bg-te-orange px-4 py-1 text-center font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-te-white shadow-te-stack">
            PROJECT.01 · {(name.trim() || "UNTITLED").toUpperCase()}
          </div>

          {/* Interactive Arranger Grid */}
          <section
            ref={gridHostRef}
            aria-label="Song arrangement timeline grid"
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`thin-scroll overflow-x-auto rounded-sm border border-te-ink bg-te-white ${
              draggingOver ? "outline-2 outline-dashed outline-te-orange outline-offset-2" : ""
            }`}
          >
            <div className="grid min-w-max" style={{ gridTemplateColumns }}>
              <div className="flex min-w-0 flex-col justify-between gap-1 border-r border-b border-r-te-ink border-b-te-ink bg-te-plate px-2 py-1.5">
                <LcdReadout value={Math.round(primaryBpm)} unit="BPM" tone="white" size="sm" />
                <span className="font-num text-[10px] font-bold tabular-nums text-te-ink-2">
                  {totalSeconds > 0 ? formatSeconds(totalSeconds) : "0s"}
                </span>
              </div>

              {sections.map((section, col) => {
                const timing = timings[col] ?? { empty: true };
                let detail = messages.song.emptySectionDetail;
                if (timing.problem) detail = messages.song.cantPlaySection;
                else if (timing.song && timing.seconds) detail = `song · ${formatSeconds(timing.seconds)}`;
                else if (timing.seconds && timing.beats && timing.bpm) {
                  const barNum = +(timing.beats / 4).toFixed(2);
                  detail = `${barNum} ${timing.beats === 4 ? messages.beat.barUnit : messages.beat.barsUnit} · ${formatSeconds(timing.seconds)}`;
                }
                const sceneCode = `S.${String(col + 1).padStart(2, "0")}`;

                return (
                  <div
                    key={section.id}
                    data-column={col}
                    data-drop="section"
                    title={timing.problem}
                    className={`group relative min-w-0 cursor-grab select-none border-r border-b border-r-te-line-soft border-b-te-ink px-1.5 pt-1 pb-2 [&.arr-drop]:ring-2 [&.arr-drop]:ring-inset [&.arr-drop]:ring-te-orange [&.arr-playing]:bg-te-orange-soft/50 [&.arr-playing_.arr-progress]:w-[calc(var(--arr-progress,0)*100%)] ${
                      timing.problem ? "bg-warn/25" : "bg-te-plate"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <PlainButton
                        type="button"
                        draggable
                        aria-label={`Drag section ${col + 1} to reorder`}
                        title="Drag to reorder section"
                        onDragStart={(ev) => {
                          ev.dataTransfer.setData(DRAG_SECTION_TYPE, String(col));
                          ev.dataTransfer.effectAllowed = "move";
                        }}
                        className="cursor-grab border-0 bg-transparent p-0 text-left font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-te-ink"
                      >
                        {sceneCode}
                      </PlainButton>
                      <span className="inline-flex items-center gap-0.5 font-num text-xs">
                        <PlainButton
                          type="button"
                          className={ARR_TOOL_CLS}
                          aria-label={`Play section ${col + 1} fewer times`}
                          title="Play it fewer times"
                          onClick={() => stepRepeat(col, -1)}
                        >
                          −
                        </PlainButton>
                        <span className="font-bold">×{section.repeat}</span>
                        <PlainButton
                          type="button"
                          className={ARR_TOOL_CLS}
                          aria-label={`Play section ${col + 1} more times`}
                          title="Play it more times"
                          onClick={() => stepRepeat(col, 1)}
                        >
                          +
                        </PlainButton>
                      </span>
                    </div>
                    <div
                      className={`mt-0.5 truncate font-num text-[10px] ${
                        timing.problem ? "text-te-red" : "text-te-ink-2"
                      }`}
                    >
                      {detail}
                    </div>
                    <div className="mt-0.5 flex items-center justify-between">
                      <div className="flex gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                        <PlainButton
                          type="button"
                          className={ARR_TOOL_CLS}
                          aria-label={`Move section ${col + 1} earlier`}
                          title="Move earlier"
                          onClick={() => moveSection(col, col - 1)}
                        >
                          ←
                        </PlainButton>
                        <PlainButton
                          type="button"
                          className={ARR_TOOL_CLS}
                          aria-label={`Move section ${col + 1} later`}
                          title="Move later"
                          onClick={() => moveSection(col, col + 1)}
                        >
                          →
                        </PlainButton>
                        <PlainButton
                          type="button"
                          className={ARR_TOOL_CLS}
                          aria-label={`Duplicate section ${col + 1}`}
                          title="Duplicate"
                          onClick={() => duplicateSection(col)}
                        >
                          ⧉
                        </PlainButton>
                        <PlainButton
                          type="button"
                          className={ARR_TOOL_CLS}
                          aria-label={`Remove section ${col + 1}`}
                          title="Remove this section"
                          onClick={() => removeSection(col)}
                        >
                          ✕
                        </PlainButton>
                      </div>
                      {/* Graduated tick strip */}
                      <div className="flex items-end gap-1.5" aria-hidden="true">
                        {[1, 2, 3, 4].map((tick) => (
                          <span key={tick} className="flex flex-col items-center">
                            <span className="font-num text-[8px] leading-none text-te-ink-2">{tick}</span>
                            <span className="h-1 w-px bg-te-grey" />
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="arr-progress absolute bottom-0 left-0 h-0.5 w-0 bg-te-orange" />
                  </div>
                );
              })}

              <PlainButton
                type="button"
                data-drop="new-section"
                style={{ gridArea: `1 / ${sections.length + 2}` }}
                aria-label="Add section"
                title="Add a section (copy of last one), or drop a pattern here"
                onClick={() => {
                  const last = sections.at(-1);
                  addSection(last ? last.layers : []);
                }}
                className="min-w-0 cursor-pointer border-b border-b-te-ink bg-paper-2 text-lg font-light text-te-ink-2 hover:bg-te-orange-soft/65 hover:text-te-ink [&.arr-drop]:ring-2 [&.arr-drop]:ring-inset [&.arr-drop]:ring-te-orange"
              >
                +
              </PlainButton>

              {lanes.map((lane, laneIdx) => {
                const missing = !knownNames.has(lane);
                const keycapLabel = KEYCAP_GROUPS[laneIdx % KEYCAP_GROUPS.length] ?? String(laneIdx + 1);
                const pat = patternByName.get(lane);
                const clipContent = deriveClipContent(lane, laneIdx, pat?.text);

                return (
                  <div key={lane} className="contents">
                    <div
                      data-lane={lane}
                      data-drop="lane"
                      title={missing ? `no pattern or song named '${lane}'` : undefined}
                      className={`group ${ARR_LANE_BASE_CLS}`}
                    >
                      <KeycapBadge label={keycapLabel} tone="grey" size="sm" />
                      <PlainButton
                        type="button"
                        title="Click to hear it once"
                        onClick={() => void auditionOnce(lane)}
                        className={`min-w-0 flex-1 cursor-pointer truncate border-0 bg-transparent p-0 text-left font-mono text-xs font-semibold hover:text-te-orange ${
                          missing ? "text-te-red line-through" : "text-te-ink"
                        }`}
                      >
                        {lane}
                      </PlainButton>
                      <span className="inline-flex opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                        <PlainButton
                          type="button"
                          className={ARR_TOOL_CLS}
                          aria-label={`Move lane ${lane} up`}
                          title="Move lane up (top lit lane sets section BPM)"
                          onClick={() => moveLane(lane, -1)}
                        >
                          ↑
                        </PlainButton>
                        <PlainButton
                          type="button"
                          className={ARR_TOOL_CLS}
                          aria-label={`Move lane ${lane} down`}
                          title="Move lane down"
                          onClick={() => moveLane(lane, 1)}
                        >
                          ↓
                        </PlainButton>
                        <PlainButton
                          type="button"
                          className={ARR_TOOL_CLS}
                          aria-label={`Remove lane ${lane}`}
                          title="Remove lane from song"
                          onClick={() => removeLane(lane)}
                        >
                          ✕
                        </PlainButton>
                      </span>
                    </div>

                    {sections.map((section, col) => {
                      const on = section.layers.includes(lane);
                      const clipTitle =
                        section.repeat > 1 ? `${lane.toUpperCase()} ×${section.repeat}` : lane.toUpperCase();

                      return (
                        <PlainButton
                          key={`${lane}-${section.id}`}
                          type="button"
                          data-column={col}
                          data-lane={lane}
                          data-drop="cell"
                          aria-pressed={on}
                          aria-label={`${on ? "Disable" : "Enable"} ${lane} in section ${col + 1}`}
                          title={
                            on
                              ? `${lane} in section ${col + 1} · click to toggle, double-click to edit`
                              : `Play ${lane} in section ${col + 1}`
                          }
                          onClick={() => toggleCell(lane, col)}
                          onDoubleClick={() => {
                            if (on && pat) {
                              useEditorStore.getState().loadPattern(pat.name, pat.text);
                              useStudioStore.getState().setView("beat");
                            }
                          }}
                          className="relative flex min-h-13 min-w-0 cursor-pointer items-center border-r border-b border-r-te-line-soft border-b-te-line-soft bg-transparent p-1.5 text-left outline-none focus-visible:outline-2 focus-visible:outline-te-orange focus-visible:-outline-offset-3 [&.arr-drop]:ring-2 [&.arr-drop]:ring-inset [&.arr-drop]:ring-te-orange [&.arr-playing]:bg-te-orange-soft/35"
                        >
                          {on ? (
                            <ClipCapsule label={clipTitle} {...clipContent} />
                          ) : (
                            <span className="h-9 w-full rounded-sm border border-dashed border-te-line-soft hover:border-te-ink/45" />
                          )}
                        </PlainButton>
                      );
                    })}

                    <div className="min-w-0 border-r border-b border-r-te-line-soft border-b-te-line-soft bg-paper-2" />
                  </div>
                );
              })}

              <div
                data-drop="new-lane"
                title="Drag a pattern from the list onto this row to add a lane"
                className={`${ARR_LANE_BASE_CLS} border-b-0 text-[11px] italic ${
                  draggingOver ? "text-te-ink" : "text-te-muted"
                }`}
              >
                {messages.song.dropPatternHere}
              </div>
              {sections.map((section, col) => (
                <div
                  key={`empty-${section.id}`}
                  data-column={col}
                  data-drop="new-lane"
                  className={`relative min-h-11 min-w-0 border-r border-te-line-soft bg-transparent p-1.5 [&.arr-drop]:ring-2 [&.arr-drop]:ring-inset [&.arr-drop]:ring-te-orange ${
                    draggingOver ? "opacity-100" : "opacity-40"
                  }`}
                >
                  <div className="h-full w-full rounded-sm border border-dashed border-te-line-soft" />
                </div>
              ))}
              <div className="min-w-0 border-r border-te-line-soft bg-paper-2" />
            </div>

            {sections.length === 0 && lanes.length === 0 ? (
              <p className="m-0 p-3.5 text-xs text-te-muted">{messages.song.emptyState}</p>
            ) : null}
          </section>
        </div>
      ) : (
        <div className="space-y-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-te-muted">
            {messages.song.asText}
          </span>
          <Textarea
            value={arrangement}
            onChange={(ev) => setText(ev.currentTarget.value)}
            placeholder={messages.song.asTextPlaceholder}
            spellCheck={false}
            aria-label="Arrangement as text"
            className="min-h-28 w-full resize-y rounded-sm border border-line bg-te-white px-2.5 py-2 font-mono text-xs text-te-ink focus:outline-2 focus:outline-te-orange"
          />
        </div>
      )}

      {issue ? (
        <div className="rounded-xs border-l-4 border-te-red bg-paper-2 px-2.5 py-1.5 font-mono text-xs text-te-ink">
          {issue}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={playingSong ? "dark" : "primary"}
          onClick={() => (playingSong ? void stopPlayback() : void playWhat("song"))}
        >
          {playingSong ? (
            <SquareIcon className="size-3 fill-current" aria-hidden="true" />
          ) : (
            <PlayIcon className="size-3" aria-hidden="true" />
          )}
          {playingSong ? messages.song.stop : messages.song.playSong}
        </Button>

        <Toggle pressed={loop} onPressedChange={setLoop} aria-label="Loop song playback">
          <RepeatIcon className="size-3" aria-hidden="true" />
          {messages.song.loop}
        </Toggle>
      </div>
    </div>
  );
}
