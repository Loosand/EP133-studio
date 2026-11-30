import { Button, PlainButton } from "@ep133/ui/button";
import { Input, Textarea } from "@ep133/ui/input";
import { SelectField } from "@ep133/ui/select";
import { Toggle } from "@ep133/ui/toggle";
import { FilePlus2Icon, PlayIcon, RepeatIcon, SaveIcon, SquareIcon, Trash2Icon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SongSummary } from "@/api/types";
import { TermTip } from "@/components/ui/term-tip";
import {
  DRAG_PATTERN_TYPE,
  DRAG_SECTION_TYPE,
  formatSeconds,
  LANE_COLOURS,
  measureSection,
} from "@/domain/arranger";
import { useI18n } from "@/stores/i18n-store";
import { useSongStore } from "@/stores/song-store";
import { useStudioStore } from "@/stores/studio-store";

const EMPTY_SONGS: SongSummary[] = [];

const ARR_TOOL_CLS =
  "rounded-[3px] border border-transparent bg-transparent px-1 py-0.5 font-num text-[11px] leading-none text-te-ink-2 hover:border-te-ink/30 hover:bg-white hover:text-te-ink cursor-pointer";
const ARR_LANE_BASE_CLS =
  "flex min-h-[38px] min-w-0 items-center gap-1.5 border-r border-b border-r-te-ink/20 border-b-paper-3 bg-paper px-1.5 py-1 [&.arr-drop]:shadow-[inset_0_0_0_2px_var(--color-te-orange)]";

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

  return (
    <div className="space-y-3">
      {/* Top Song Selector & Save Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <SelectField
          aria-label="Open a saved song"
          value={savedMatch}
          disabled={songs.length === 0}
          onValueChange={(value) => {
            const chosen = songs.find((s) => s.name === value);
            if (chosen) openSong(chosen);
          }}
          className="min-w-[160px] max-w-[220px] rounded-[4px] border border-te-ink/20 bg-white px-2 py-1 font-mono text-xs text-te-ink disabled:opacity-50"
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
          className="min-w-[130px] flex-1 max-w-[200px] rounded-[4px] border border-te-ink/20 bg-white px-2.5 py-1 font-mono text-xs text-te-ink focus:outline-2 focus:outline-te-orange"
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
      </div>

      <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.07em] text-te-muted">
        <span>{messages.song.arrangeHint}</span>
        <TermTip id="sectionLayer" />
      </div>

      {/* Interactive Arranger Grid */}
      <section
        ref={gridHostRef}
        aria-label="Song arrangement timeline grid"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`thin-scroll overflow-x-auto rounded-[6px] border border-te-ink/20 bg-white shadow-[var(--shadow-te-sm)] ${
          draggingOver ? "outline-2 outline-dashed outline-te-orange outline-offset-2" : ""
        }`}
      >
        <div className="grid min-w-max" style={{ gridTemplateColumns }}>
          <div className="flex min-w-0 flex-col justify-between border-r border-b border-r-te-ink/20 border-b-te-ink/20 bg-paper px-2 py-1.5">
            <span className="font-num text-[9px] uppercase tracking-[0.08em] text-te-muted">
              {messages.song.cornerLabel}
            </span>
            {totalSeconds > 0 ? (
              <span className="font-num text-[15px] font-bold text-te-ink">
                {formatSeconds(totalSeconds)}
              </span>
            ) : null}
          </div>

          {sections.map((section, col) => {
            const timing = timings[col] ?? { empty: true };
            let detail = messages.song.emptySectionDetail;
            if (timing.problem) detail = messages.song.cantPlaySection;
            else if (timing.song && timing.seconds) detail = `song · ${formatSeconds(timing.seconds)}`;
            else if (timing.seconds && timing.beats && timing.bpm) {
              const barNum = +(timing.beats / 4).toFixed(2);
              detail = `${barNum} ${timing.beats === 4 ? messages.beat.barUnit : messages.beat.barsUnit} · ${timing.bpm} · ${formatSeconds(timing.seconds)}`;
            }

            return (
              <div
                key={section.id}
                data-column={col}
                data-drop="section"
                title={timing.problem}
                className={`group relative min-w-0 cursor-grab select-none border-r border-b border-r-paper-3 border-b-te-ink/20 px-1.5 pt-1.5 pb-[7px] [&.arr-drop]:shadow-[inset_0_0_0_2px_var(--color-te-orange)] [&.arr-playing]:bg-te-orange-soft/65 [&.arr-playing_.arr-progress]:w-[calc(var(--arr-progress,0)*100%)] ${
                  timing.problem ? "bg-[#ffe9c2]" : "bg-paper"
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
                    className="cursor-grab border-0 bg-transparent p-0 text-left font-num text-[14px] font-bold text-te-ink"
                  >
                    {col + 1}
                  </PlainButton>
                  <span className="inline-flex items-center gap-[1px] font-num text-xs">
                    <PlainButton
                      type="button"
                      className={ARR_TOOL_CLS}
                      aria-label={`Play section ${col + 1} fewer times`}
                      title="Play it fewer times"
                      onClick={() => stepRepeat(col, -1)}
                    >
                      −
                    </PlainButton>
                    <span>×{section.repeat}</span>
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
                    timing.problem ? "text-[#9a5b00]" : "text-te-muted"
                  }`}
                >
                  {detail}
                </div>
                <div className="mt-[3px] flex gap-[1px] opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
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
                <div className="arr-progress absolute -bottom-[1px] left-0 h-[3px] w-0 bg-te-orange" />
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
            className="min-w-0 cursor-pointer border-b border-b-te-ink/20 bg-paper-2 text-[20px] font-light text-te-ink-2 hover:bg-te-orange-soft/65 hover:text-te-ink [&.arr-drop]:shadow-[inset_0_0_0_2px_var(--color-te-orange)]"
          >
            +
          </PlainButton>

          {lanes.map((lane, laneIdx) => {
            const color = LANE_COLOURS[laneIdx % LANE_COLOURS.length] ?? "#ff5a1f";
            const missing = !knownNames.has(lane);
            return (
              <div key={lane} className="contents">
                <div
                  data-lane={lane}
                  data-drop="lane"
                  title={missing ? `no pattern or song named '${lane}'` : undefined}
                  className={`group ${ARR_LANE_BASE_CLS}`}
                >
                  <span
                    className="size-2.5 flex-none rounded-[2px] border border-te-ink/35"
                    style={{ background: color }}
                  />
                  <PlainButton
                    type="button"
                    title="Click to hear it once"
                    onClick={() => void auditionOnce(lane)}
                    className={`min-w-0 flex-1 cursor-pointer truncate border-0 bg-transparent p-0 text-left font-mono text-xs font-semibold hover:text-te-orange ${
                      missing ? "text-[#c23b0b] line-through" : "text-te-ink"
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
                  return (
                    <PlainButton
                      key={`${lane}-${section.id}`}
                      type="button"
                      data-column={col}
                      data-lane={lane}
                      data-drop="cell"
                      aria-pressed={on}
                      aria-label={`${on ? "Disable" : "Enable"} ${lane} in section ${col + 1}`}
                      title={`${on ? "Stop playing" : "Play"} ${lane} in section ${col + 1}`}
                      onClick={() => toggleCell(lane, col)}
                      className={`relative min-h-[38px] min-w-0 cursor-pointer border-r border-b border-r-paper-3 border-b-paper-3 bg-transparent p-0 outline-none focus-visible:outline-2 focus-visible:outline-te-orange focus-visible:-outline-offset-3 [&.arr-drop]:shadow-[inset_0_0_0_2px_var(--color-te-orange)] [&.arr-playing]:bg-te-orange-soft/55 before:absolute before:inset-x-[5px] before:inset-y-[7px] before:rounded-[4px] before:content-[''] ${
                        on
                          ? "before:border before:border-te-ink/35 before:[background:var(--lane,var(--color-te-orange))] before:shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_1px_2px_rgba(35,31,32,0.18)]"
                          : "before:border before:border-dashed before:border-paper-3 hover:before:border-te-ink-2"
                      }`}
                      style={on ? ({ "--lane": color } as React.CSSProperties) : undefined}
                    >
                      {on && section.repeat > 1 ? (
                        <span className="relative z-[1] float-right mr-[9px] font-num text-[10px] font-bold text-te-ink">
                          ×{section.repeat}
                        </span>
                      ) : null}
                    </PlainButton>
                  );
                })}

                <div className="min-w-0 border-r border-b border-r-paper-3 border-b-paper-3 bg-paper-2" />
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
              className={`relative min-h-[38px] min-w-0 border-r border-r-paper-3 bg-transparent before:absolute before:inset-x-[5px] before:inset-y-[7px] before:rounded-[4px] before:border before:border-dashed before:content-[''] [&.arr-drop]:shadow-[inset_0_0_0_2px_var(--color-te-orange)] ${
                draggingOver ? "before:border-paper-3" : "before:border-transparent"
              }`}
            />
          ))}
          <div className="min-w-0 border-r border-r-paper-3 bg-paper-2" />
        </div>

        {sections.length === 0 && lanes.length === 0 ? (
          <p className="m-0 p-3.5 text-xs text-te-muted">{messages.song.emptyState}</p>
        ) : null}
      </section>

      {issue ? (
        <div className="rounded-[2px] border-l-4 border-te-red bg-paper-2 px-2.5 py-1.5 font-mono text-xs text-te-ink">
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

      <div className="space-y-1">
        <span className="font-num text-[10px] font-semibold uppercase tracking-[0.08em] text-te-muted">
          {messages.song.asText}
        </span>
        <Textarea
          value={arrangement}
          onChange={(ev) => setText(ev.currentTarget.value)}
          placeholder={messages.song.asTextPlaceholder}
          spellCheck={false}
          aria-label="Arrangement as text"
          className="w-full min-h-[46px] resize-y rounded-[5px] border border-te-ink/20 bg-white px-2.5 py-1.5 font-mono text-xs text-te-ink focus:outline-2 focus:outline-te-orange"
        />
      </div>
    </div>
  );
}
