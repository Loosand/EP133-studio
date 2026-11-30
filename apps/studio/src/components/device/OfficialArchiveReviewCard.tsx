import { buttonVariants, PlainButton } from "@ep133/ui/button";
import { FileInput, FileInputTrigger } from "@ep133/ui/file-input";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ArchiveReview, ArchiveSummary } from "@/api/ep133/archive-review";
import type { DeviceSound } from "@/api/types";
import { useI18n } from "@/stores/i18n-store";

interface OfficialArchiveReviewCardProps {
  deviceSounds: DeviceSound[];
}

export default function OfficialArchiveReviewCard({ deviceSounds }: OfficialArchiveReviewCardProps) {
  const { messages } = useI18n();
  const t = messages.device.archiveReview;
  const workerRef = useRef<Worker | null>(null);

  const [fileName, setFileName] = useState<string | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [summary, setSummary] = useState<ArchiveSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const deviceBySlot = useMemo(() => {
    const map = new Map<number, DeviceSound>();
    for (const s of deviceSounds) map.set(s.slot, s);
    return map;
  }, [deviceSounds]);

  const stats = useMemo(() => {
    if (!summary) return null;
    let conflicts = 0;
    let totalBytes = 0;
    for (const sample of summary.samples) {
      totalBytes += sample.pcmBytes;
      if (deviceBySlot.has(sample.slot)) conflicts += 1;
    }
    return {
      conflicts,
      free: summary.samples.length - conflicts,
      megabytes: (totalBytes / 1e6).toFixed(1),
    };
  }, [summary, deviceBySlot]);

  function handleSelectFile(file: File): void {
    workerRef.current?.terminate();
    setFileName(file.name);
    setInspecting(true);
    setSummary(null);
    setError(null);

    const worker = new Worker(new URL("../../api/ep133/archive-review-worker.ts", import.meta.url), {
      type: "module",
    });
    workerRef.current = worker;
    worker.onmessage = ({ data }: MessageEvent<ArchiveReview>) => {
      worker.terminate();
      if (workerRef.current === worker) workerRef.current = null;
      setInspecting(false);
      if ("error" in data) {
        setError(data.error);
      } else {
        setSummary(data.summary);
      }
    };
    worker.onerror = (ev) => {
      worker.terminate();
      if (workerRef.current === worker) workerRef.current = null;
      setInspecting(false);
      setError(ev.message || "Failed to inspect archive.");
    };
    worker.postMessage(file);
  }

  function handleClear(): void {
    workerRef.current?.terminate();
    workerRef.current = null;
    setFileName(null);
    setInspecting(false);
    setSummary(null);
    setError(null);
  }

  return (
    <div className="space-y-2 rounded-[6px] border border-te-ink/15 bg-paper-2/60 p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-te-muted">
          {t.title}
        </span>
        <div className="flex items-center gap-1.5">
          {summary && (
            <PlainButton
              type="button"
              onClick={handleClear}
              className="font-mono text-[10px] text-te-muted hover:text-te-ink cursor-pointer"
            >
              {t.clear}
            </PlainButton>
          )}
          <FileInput
            value={[]}
            accept=".pak,.ppak"
            disabled={inspecting}
            onValueChange={(files) => {
              const file = files[0];
              if (file) handleSelectFile(file);
            }}
          >
            <FileInputTrigger className={buttonVariants({ variant: "outline", size: "sm" })}>
              {inspecting ? t.inspecting : t.chooseFile}
            </FileInputTrigger>
          </FileInput>
        </div>
      </div>

      {!summary && !error && !inspecting && (
        <p className="font-mono text-[10px] text-te-muted">{t.emptyHint}</p>
      )}

      {fileName && (error || summary) && (
        <p className="font-mono text-[10px] text-te-ink truncate">
          {fileName}
          {summary && (
            <span className="text-te-muted">
              {" "}
              · {summary.kind === "system" ? t.kindSystem : t.kindProject}
              {summary.firmware ? ` · FW ${summary.firmware}` : ""}
            </span>
          )}
        </p>
      )}

      {error && <p className="font-mono text-[11px] text-te-red">{error}</p>}

      {summary && stats && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[2px] border border-te-ink/20 bg-paper px-2 py-1 font-mono text-[10px]">
            <span className="font-semibold text-te-ink">
              {summary.samples.length} {t.samplesCount} · {stats.megabytes} MB
            </span>
            {summary.projects.length > 0 && (
              <span className="text-te-muted">
                {summary.projects.length} {t.projectsCount}
              </span>
            )}
            {deviceSounds.length > 0 && (
              <span className={stats.conflicts > 0 ? "font-semibold text-te-orange" : "text-te-muted"}>
                {stats.conflicts} {t.conflictsCount} · {stats.free} {t.newSlotsCount}
              </span>
            )}
          </div>

          <p className="font-mono text-[10px] text-te-muted">{t.readonlyNote}</p>

          {summary.samples.length > 0 && (
            <div className="max-h-[180px] overflow-y-auto thin-scroll rounded-[2px] border border-te-ink/20 bg-paper p-1 space-y-0.5">
              {summary.samples.map((sample) => {
                const seconds =
                  sample.pcmBytes / (2 * Math.max(1, sample.channels) * Math.max(1, sample.sampleRate));
                const conflict = deviceBySlot.get(sample.slot);
                return (
                  <div
                    key={`${sample.slot}-${sample.crc32}`}
                    className="flex items-center justify-between gap-2 rounded-[2px] px-1.5 py-0.5 font-mono text-[10px] odd:bg-paper-2/50"
                  >
                    <span className="font-num shrink-0 font-bold text-te-ink">
                      {String(sample.slot).padStart(3, "0")}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-te-ink">{sample.name}</span>
                    {conflict && (
                      <span
                        title={`${conflict.slot} ${conflict.name}`}
                        className="shrink-0 rounded-[2px] bg-te-orange/15 px-1 py-0.5 text-[9px] font-semibold text-te-orange"
                      >
                        {t.conflictBadge}
                      </span>
                    )}
                    <span className="font-num shrink-0 text-te-muted">
                      {seconds.toFixed(2)}s{sample.channels === 2 ? " · st" : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
