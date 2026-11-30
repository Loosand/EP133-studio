import { Button, PlainButton } from "@ep133/ui/button";
import { Input } from "@ep133/ui/input";
import { PlayIcon, PlusIcon, SquareIcon, Trash2Icon } from "lucide-react";
import { useEffect, useState } from "react";
import type { PatternSummary } from "@/api/types";
import { studioToaster } from "@/components/ui/toast";
import { DRAG_PATTERN_TYPE } from "@/domain/arranger";
import { useEditorStore } from "@/stores/editor-store";
import { useI18n } from "@/stores/i18n-store";
import { useSongStore } from "@/stores/song-store";
import { useStudioStore } from "@/stores/studio-store";

const EMPTY_PATTERNS: PatternSummary[] = [];

export function PatternList() {
  const { messages } = useI18n();
  const patterns = useStudioStore((s) => s.server?.library?.patterns) ?? EMPTY_PATTERNS;
  const playingMark = useStudioStore((s) => s.playingMark);
  const toggleNamedPattern = useStudioStore((s) => s.toggleNamedPattern);
  const runCommand = useStudioStore((s) => s.runCommand);
  const refreshState = useStudioStore((s) => s.refreshState);

  const editorName = useEditorStore((s) => s.name);
  const loadPattern = useEditorStore((s) => s.loadPattern);
  const addSectionToSong = useSongStore((s) => s.addSection);

  const [filter, setFilter] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmDelete) return;
    const timer = window.setTimeout(() => setConfirmDelete(null), 2500);
    return () => window.clearTimeout(timer);
  }, [confirmDelete]);

  const trimmed = filter.trim().toLowerCase();
  const visible = trimmed ? patterns.filter((p) => p.name.toLowerCase().includes(trimmed)) : patterns;

  const handleDelete = async (name: string) => {
    if (confirmDelete !== name) {
      setConfirmDelete(name);
      return;
    }
    setConfirmDelete(null);
    const res = await runCommand("delete", { name }, "deletePatternFailed");
    if (res !== null) {
      studioToaster.info("patternDeleted", { name });
      await refreshState();
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <Input
          type="search"
          value={filter}
          onChange={(ev) => setFilter(ev.currentTarget.value)}
          placeholder={messages.beat.filterPlaceholder}
          aria-label={messages.beat.filterAria}
          className="min-w-0 flex-1 rounded-sm border border-line bg-te-white px-2.5 py-1 font-mono text-xs text-te-ink focus:outline-2 focus:outline-te-orange"
        />
        <span className="shrink-0 font-mono text-[11px] text-te-muted">
          {visible.length}/{patterns.length} {messages.beat.patternsCount}
        </span>
      </div>

      {patterns.length === 0 ? (
        <div className="flex min-h-0 flex-1 items-center justify-center rounded-xs border border-dashed border-paper-3 p-4 text-center font-mono text-xs text-te-muted">
          {messages.beat.emptyPatterns}
        </div>
      ) : visible.length === 0 ? (
        <div className="flex min-h-0 flex-1 items-center justify-center rounded-xs border border-dashed border-paper-3 p-4 text-center font-mono text-xs text-te-muted">
          {messages.beat.noMatchPatterns} &lsquo;{filter}&rsquo;.
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto thin-scroll divide-y divide-paper-3 border-t border-paper-3">
          {visible.map((p) => {
            const isCurrent = p.name === editorName;
            const isPlaying = playingMark === `name:${p.name}`;
            const confirming = confirmDelete === p.name;
            const barCount = p.beats
              ? `${+(p.beats / 4).toFixed(2)} ${p.beats === 4 ? messages.beat.barUnit : messages.beat.barsUnit}`
              : "error";

            return (
              <div
                key={p.name}
                className={`flex items-center gap-2 px-2 py-1.5 text-xs transition-colors ${
                  isCurrent ? "bg-te-orange-soft/55" : "hover:bg-paper-2"
                }`}
              >
                <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
                  <PlainButton
                    type="button"
                    draggable
                    onDragStart={(ev) => {
                      ev.dataTransfer.setData(DRAG_PATTERN_TYPE, p.name);
                      ev.dataTransfer.setData("text/plain", p.name);
                      ev.dataTransfer.effectAllowed = "copy";
                    }}
                    title="Open in the pattern editor (or drag to Song timeline)"
                    onClick={() => loadPattern(p.name, p.text)}
                    className="w-full truncate text-left font-mono font-semibold text-te-ink hover:text-te-orange cursor-pointer"
                  >
                    {p.name}
                  </PlainButton>
                  <span className="font-num text-[10px] text-te-muted">
                    {p.error ? (
                      <span className="text-te-red">{messages.beat.badParse}</span>
                    ) : (
                      `${barCount} · ${typeof p.bpm === "number" ? Math.round(p.bpm) : "—"} BPM`
                    )}
                  </span>
                </div>

                <Button
                  type="button"
                  size="icon-sm"
                  variant={isPlaying ? "primary" : "outline"}
                  aria-label={isPlaying ? `Stop ${p.name}` : `Play ${p.name}`}
                  title={isPlaying ? "Stop" : "Play pattern"}
                  onClick={() => void toggleNamedPattern(p.name)}
                  className="shrink-0"
                >
                  {isPlaying ? (
                    <SquareIcon className="size-3 fill-current" aria-hidden="true" />
                  ) : (
                    <PlayIcon className="size-3" aria-hidden="true" />
                  )}
                </Button>

                <Button
                  type="button"
                  size="icon-sm"
                  variant="outline"
                  aria-label={`Add ${p.name} to song`}
                  title="Add to the song as a new section"
                  onClick={() => {
                    addSectionToSong([p.name]);
                    studioToaster.info("patternAddedToSong", { name: p.name });
                  }}
                  className="shrink-0"
                >
                  <PlusIcon className="size-3.5" aria-hidden="true" />
                </Button>

                <PlainButton
                  type="button"
                  aria-label={confirming ? `Confirm delete ${p.name}` : `Delete ${p.name}`}
                  title={`Delete '${p.name}' from the library`}
                  onClick={() => void handleDelete(p.name)}
                  className={`inline-flex h-6 items-center justify-center rounded-xs border px-1.5 font-mono text-[10px] cursor-pointer ${
                    confirming
                      ? "border-te-ink bg-warn font-bold text-te-ink"
                      : "border-transparent text-te-muted hover:border-te-ink hover:bg-te-white hover:text-te-red"
                  }`}
                >
                  {confirming ? (
                    messages.beat.confirmDelete
                  ) : (
                    <Trash2Icon className="size-3.5" aria-hidden="true" />
                  )}
                </PlainButton>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
