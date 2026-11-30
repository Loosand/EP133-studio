import { Button, PlainButton } from "@ep133/ui/button";
import { DownloadIcon, PlayIcon, SquareIcon, Trash2Icon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { exportScore } from "@/api/client";
import type { SongSummary } from "@/api/types";
import { downloadAsset } from "@/components/ui/download";
import { TermTip } from "@/components/ui/term-tip";
import { formatSeconds, measureSection, parseArrangement } from "@/domain/arranger";
import { useI18n } from "@/stores/i18n-store";
import { useSongStore } from "@/stores/song-store";
import { useStudioStore } from "@/stores/studio-store";

const EMPTY_SONGS: SongSummary[] = [];

export function SongExportPanel() {
  const { messages } = useI18n();
  const songs = useStudioStore((s) => s.server?.library?.songs) ?? EMPTY_SONGS;
  const library = useStudioStore((s) => s.server?.library);
  const playingMark = useStudioStore((s) => s.playingMark);
  const toggleNamedPattern = useStudioStore((s) => s.toggleNamedPattern);

  const currentName = useSongStore((s) => s.name);
  const arrangement = useSongStore((s) => s.arrangement);
  const sections = useSongStore((s) => s.sections);
  const lanes = useSongStore((s) => s.lanes);
  const openSong = useSongStore((s) => s.openSong);
  const deleteSong = useSongStore((s) => s.deleteSong);

  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!confirmDelete) return;
    const timer = window.setTimeout(() => setConfirmDelete(null), 2500);
    return () => window.clearTimeout(timer);
  }, [confirmDelete]);

  const totalSeconds = useMemo(() => {
    return sections.reduce(
      (sum, sec) => sum + (measureSection(sec.layers, sec.repeat, library, lanes).seconds ?? 0),
      0,
    );
  }, [sections, library, lanes]);

  const exportTarget = arrangement.trim() || currentName.trim();

  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-[5px] border border-te-ink/15 bg-paper-2/75 p-2.5 text-xs">
        <div className="flex items-center justify-between font-mono text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-te-muted">
            {messages.song.activeTimeline}
            <TermTip id="midiExport" />
          </span>
          <span className="font-num font-bold text-te-ink">
            {sections.length} {sections.length === 1 ? messages.song.sectionWord : messages.song.sectionsWord}{" "}
            · {totalSeconds > 0 ? formatSeconds(totalSeconds) : "0s"}
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          {exportTarget ? (
            <>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => void downloadAsset(exportScore("midi", exportTarget))}
              >
                <DownloadIcon className="size-3.5" aria-hidden="true" />
                {messages.song.downloadMidi}
              </Button>
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => void downloadAsset(exportScore("musicxml", exportTarget))}
              >
                <DownloadIcon className="size-3.5" aria-hidden="true" />
                {messages.song.downloadMusicXml}
              </Button>
            </>
          ) : (
            <p className="font-mono text-[11px] text-te-muted">{messages.song.exportEmptyHint}</p>
          )}
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between font-mono text-[11px]">
          <span className="text-te-muted">{messages.song.savedSongs}</span>
          <span className="font-num font-bold text-te-ink">{songs.length}</span>
        </div>

        {songs.length === 0 ? (
          <p className="rounded-[3px] border border-dashed border-paper-3 p-3 text-center font-mono text-xs text-te-muted">
            {messages.song.noSavedSongsList}
          </p>
        ) : (
          <div className="divide-y divide-paper-3 border-t border-paper-3">
            {songs.map((song, idx) => {
              const isCurrent = song.name === currentName.trim();
              const isPlaying = playingMark === `name:${song.name}`;
              const confirming = confirmDelete === song.name;
              const parsed = parseArrangement(song.arrangement);
              const count = parsed.sections?.length ?? 0;

              return (
                <div
                  key={song.name}
                  className={`flex items-center gap-2 px-1.5 py-1.5 text-xs ${
                    isCurrent ? "bg-te-orange-soft" : "hover:bg-paper-2"
                  }`}
                >
                  <span className="w-5 shrink-0 font-num text-[11px] text-te-muted">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <PlainButton
                    type="button"
                    onClick={() => openSong(song)}
                    title={`Open song '${song.name}'`}
                    className="min-w-0 flex-1 truncate text-left font-mono font-semibold text-te-ink hover:text-te-orange cursor-pointer"
                  >
                    {song.name}
                  </PlainButton>
                  <span className="shrink-0 font-num text-[11px] text-te-muted">
                    {count} sec{song.bpm ? ` · ${song.bpm} BPM` : ""}
                  </span>

                  <PlainButton
                    type="button"
                    aria-label={isPlaying ? `Stop ${song.name}` : `Play ${song.name}`}
                    onClick={() => void toggleNamedPattern(song.name)}
                    className={`inline-flex size-6 items-center justify-center rounded-[3px] border cursor-pointer ${
                      isPlaying
                        ? "border-te-orange bg-te-orange text-white"
                        : "border-te-ink/20 bg-paper text-te-ink hover:border-te-ink/40 hover:bg-white"
                    }`}
                  >
                    {isPlaying ? (
                      <SquareIcon className="size-3 fill-current" aria-hidden="true" />
                    ) : (
                      <PlayIcon className="size-3" aria-hidden="true" />
                    )}
                  </PlainButton>

                  <PlainButton
                    type="button"
                    aria-label={confirming ? `Confirm delete song ${song.name}` : `Delete song ${song.name}`}
                    onClick={() => {
                      if (!confirming) {
                        setConfirmDelete(song.name);
                        return;
                      }
                      setConfirmDelete(null);
                      void deleteSong(song.name);
                    }}
                    className={`inline-flex h-6 items-center justify-center rounded-[2px] border px-1.5 font-mono text-[10px] cursor-pointer ${
                      confirming
                        ? "border-te-ink bg-warn font-bold text-te-ink"
                        : "border-transparent text-te-muted hover:border-te-ink hover:bg-white hover:text-te-red"
                    }`}
                  >
                    {confirming ? "delete?" : <Trash2Icon className="size-3.5" aria-hidden="true" />}
                  </PlainButton>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
