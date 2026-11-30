import { GROUPS, type GroupId, PAD_ROWS } from "@ep133/core/device";
import { Button, PlainButton } from "@ep133/ui/button";
import { extractWaveEnvelope, InkWave } from "@ep133/ui/ink-wave";
import { Slider } from "@ep133/ui/slider";
import { type DragEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import type { PadSettings, SampleDirectoryEntry } from "@/api/types";
import { drawWave } from "@/components/sounds/design-draw";
import { useI18n } from "@/stores/i18n-store";

interface Props {
  sound?: SampleDirectoryEntry;
  wave?: AudioBuffer;
  waveLoading: boolean;
  waveError?: string;
  onShowWave: () => void;
  pad?: PadSettings;
  selectedPad: string;
  group: GroupId;
  project: number | null;
  pads: Record<string, PadSettings>;
  selection: number[];
  linkedPads: string[];
  dropPad: string | null;
  locked: boolean;
  onGroup: (group: GroupId) => void;
  onPad: (pad: string) => void;
  onLocatePad: (pad: string) => void;
  onDropTarget: (label: string | null) => void;
  onDrop: (event: DragEvent, target: { pad?: string; group?: GroupId }) => void;
  onAssign: () => void;
  onAssignGroup: () => void;
  onTrim: (start: number, end: number) => void;
}

export function SampleLibraryInspector({
  sound,
  wave,
  waveLoading,
  waveError,
  onShowWave,
  pad,
  selectedPad,
  group,
  project,
  pads,
  selection,
  linkedPads,
  dropPad,
  locked,
  onGroup,
  onPad,
  onLocatePad,
  onDropTarget,
  onDrop,
  onAssign,
  onAssignGroup,
  onTrim,
}: Props) {
  const { locale, messages } = useI18n();
  const t = (zh: string, en: string) => (locale === "zh-CN" ? zh : en);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const waveform = useRef<HTMLDivElement | null>(null);
  const assigned = Boolean(sound && pad?.sound === sound.slot);
  const frames = wave?.length ?? 0;
  const sampleRate = wave?.sampleRate ?? sound?.samplerate;
  const originalStart = assigned ? Math.min(frames - 1, Math.max(0, pad?.trim_start ?? 0)) : 0;
  const originalEnd =
    assigned && (pad?.trim_end ?? -1) > 0 ? Math.min(frames, pad?.trim_end ?? frames) : frames;
  const mayTrim = assigned && frames > 0 && Boolean(wave);
  const [trim, setTrim] = useState({ start: 0, end: 0 });

  useEffect(() => {
    void selectedPad;
    void sound?.slot;
    setTrim({ start: originalStart, end: originalEnd });
  }, [selectedPad, sound?.slot, originalStart, originalEnd]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const draw = () => {
      const selection =
        mayTrim && wave
          ? {
              start: (trim.start / frames) * wave.length,
              end: (trim.end / frames) * wave.length,
            }
          : null;
      drawWave(element, wave ?? null, { selection });
    };
    draw();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(draw);
      observer.observe(element);
      return () => observer.disconnect();
    }
  }, [wave, mayTrim, frames, trim.start, trim.end]);

  function moveHandle(event: PointerEvent<HTMLButtonElement>, edge: "start" | "end") {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const rect = waveform.current?.getBoundingClientRect();
    if (!rect?.width) return;
    const value = Math.round(((event.clientX - rect.x) / rect.width) * frames);
    setTrim((previous) =>
      edge === "start"
        ? { ...previous, start: Math.min(previous.end - 1, Math.max(0, value)) }
        : { ...previous, end: Math.max(previous.start + 1, Math.min(frames, value)) },
    );
  }

  function allowDrop(event: DragEvent, label: string) {
    if (project === null) return;
    if (
      !event.dataTransfer.types.includes("Files") &&
      !event.dataTransfer.types.includes("application/x-ep133-slots")
    )
      return;
    event.preventDefault();
    onDropTarget(label);
  }

  return (
    <section
      className="min-w-0 space-y-2.5 rounded-sm border border-line bg-te-plate p-2.5"
      aria-label={t("Pad 与波形", "Pads and waveform")}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono font-semibold text-te-ink">
          {project === null ? t("真机 Pad", "Device pads") : `P${project} · ${selectedPad}`}
        </span>
        <fieldset className="m-0 flex gap-1 border-0 p-0" aria-label={t("Pad 分组", "Pad groups")}>
          {GROUPS.map((next) => (
            <Button
              key={next}
              type="button"
              size="xs"
              variant={group === next ? "dark" : "outline"}
              aria-label={t(`打开 ${next} 组`, `Open group ${next}`)}
              aria-pressed={group === next}
              className={dropPad === next ? "ring-2 ring-te-orange" : ""}
              onClick={() => onGroup(next)}
              onDragOver={(event) => allowDrop(event, next)}
              onDragLeave={() => onDropTarget(null)}
              onDrop={(event) => onDrop(event, { group: next })}
            >
              {next}
            </Button>
          ))}
        </fieldset>
      </div>
      <fieldset
        className="m-0 grid grid-cols-3 gap-1 border-0 p-0"
        aria-label={t("分配目标", "Assignment targets")}
      >
        {PAD_ROWS.flat().map((key) => {
          const label = group + key;
          const current = pads[label];
          const linked = Boolean(sound && current?.sound === sound.slot);
          return (
            <PlainButton
              key={label}
              type="button"
              aria-pressed={selectedPad === label}
              aria-label={`${label} · ${current?.name || current?.sound || messages.device.padEmpty}`}
              onClick={() => onPad(label)}
              onDragOver={(event) => allowDrop(event, label)}
              onDragLeave={() => onDropTarget(null)}
              onDrop={(event) => onDrop(event, { pad: label })}
              className={`min-w-0 rounded-xs border p-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-te-orange ${
                selectedPad === label
                  ? "border-te-ink bg-te-ink text-te-white shadow-te-key"
                  : "border-line bg-te-white text-te-ink hover:border-te-ink"
              } ${linked || dropPad === label ? "ring-1 ring-te-orange" : ""}`}
            >
              <span className="flex justify-between gap-1 font-mono text-[10px] font-bold">
                {label}
                {current?.sound ? <span className="font-normal opacity-70">#{current.sound}</span> : null}
              </span>
              <span className="block truncate text-[10px] leading-4 opacity-80">
                {current?.name ||
                  (current?.sound
                    ? t("已分配", "Assigned")
                    : current
                      ? messages.device.padEmpty
                      : messages.device.padUnread)}
              </span>
            </PlainButton>
          );
        })}
      </fieldset>
      <div className="flex flex-wrap gap-1.5">
        {linkedPads[0] !== undefined && !linkedPads.includes(selectedPad) && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={() => {
              const target = linkedPads[0];
              if (target) onLocatePad(target);
            }}
          >
            {t(`定位 ${linkedPads[0]}`, `Locate ${linkedPads[0]}`)}
          </Button>
        )}
        <Button
          type="button"
          size="xs"
          variant="outline"
          disabled={locked || !selection.length || project === null}
          onClick={onAssign}
        >
          {t(`分配到 ${selectedPad}`, `Assign to ${selectedPad}`)}
        </Button>
        {selection.length > 1 && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={locked || project === null}
            onClick={onAssignGroup}
          >
            {t(`按顺序分配到 ${group} 组`, `Assign in order to group ${group}`)}
          </Button>
        )}
      </div>

      <div className="space-y-2 border-t border-te-line-soft pt-2">
        <div className="flex min-w-0 items-baseline justify-between gap-2">
          <span className="truncate font-semibold text-te-ink">
            {sound?.name ?? t("选择采样以查看波形", "Select a sample to inspect")}
          </span>
          {sound && (
            <span className="shrink-0 font-num text-[10px] tabular-nums text-te-ink-2">
              #{sound.slot} · {sampleRate ? `${sampleRate} Hz · ` : ""}
              {(sound.bytes / 1024).toFixed(1)} KB
            </span>
          )}
        </div>
        {wave ? (
          <InkWave peaks={extractWaveEnvelope(wave.getChannelData(0), 64)} framed height={34} />
        ) : null}
        <div ref={waveform} className="relative overflow-hidden rounded-sm border border-te-ink bg-te-screen">
          <canvas ref={canvas} className="block h-20 w-full" />
          {sound && !wave && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-2 text-center font-mono text-[10px] text-te-screen-text/80">
              {waveLoading ? (
                <span role="status">{t("正在读取波形…", "Reading waveform…")}</span>
              ) : (
                <>
                  {waveError && (
                    <span role="status" className="line-clamp-2">
                      {waveError}
                    </span>
                  )}
                  <Button type="button" size="xs" variant="dark" disabled={locked} onClick={onShowWave}>
                    {waveError ? t("重试", "Retry") : t("查看波形", "Show waveform")}
                  </Button>
                </>
              )}
            </div>
          )}
          {mayTrim &&
            (["start", "end"] as const).map((edge) => (
              <PlainButton
                key={edge}
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                disabled={locked}
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => moveHandle(event, edge)}
                className={`absolute inset-y-0 w-6 touch-none border-te-orange text-[8px] text-paper hover:bg-te-orange/30 ${edge === "start" ? "border-l" : "-translate-x-full border-r"}`}
                style={{ left: `${(trim[edge] / frames) * 100}%` }}
              >
                {edge === "start" ? "IN" : "OUT"}
              </PlainButton>
            ))}
        </div>
        {mayTrim && (
          <div className="space-y-1">
            <div className="grid grid-cols-[2rem_minmax(0,1fr)_3.8rem] items-center gap-2 font-mono text-[10px]">
              <span>IN</span>
              <Slider
                aria-label={t("裁剪起点", "Trim start")}
                value={trim.start}
                max={Math.max(1, trim.end - 1)}
                disabled={locked || trim.end <= 1}
                onValueChange={(start) => setTrim({ ...trim, start })}
              />
              <span className="text-right">{(trim.start / (sampleRate ?? 46875)).toFixed(3)} s</span>
              <span>OUT</span>
              <Slider
                aria-label={t("裁剪终点", "Trim end")}
                value={trim.end}
                min={Math.min(frames - 1, trim.start + 1)}
                max={frames}
                accent="ink"
                disabled={locked || trim.start + 1 >= frames}
                onValueChange={(end) => setTrim({ ...trim, end })}
              />
              <span className="text-right">{(trim.end / (sampleRate ?? 46875)).toFixed(3)} s</span>
            </div>
            <Button
              type="button"
              size="xs"
              variant="primary"
              disabled={
                locked || trim.start >= trim.end || (trim.start === originalStart && trim.end === originalEnd)
              }
              onClick={() => onTrim(trim.start, trim.end)}
            >
              {t(`保存 ${selectedPad} 裁剪`, `Save trim for ${selectedPad}`)}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
