import { Button, PlainButton } from "@ep133/ui/button";
import { Input } from "@ep133/ui/input";
import { SelectField } from "@ep133/ui/select";
import { Slider } from "@ep133/ui/slider";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SourceEdit } from "@/api/types";
import { getPreviewOutput } from "@/audio/preview-output";
import { drawWave } from "@/components/sounds/design-draw";
import { useConfirmAction } from "@/components/sounds/use-confirm-action";
import { TermTip } from "@/components/ui/term-tip";
import { useDesignerStore } from "@/stores/designer-store";
import { useI18n } from "@/stores/i18n-store";
import { useStudioStore } from "@/stores/studio-store";

interface FrameSelection {
  start: number;
  end: number;
}

function editLabel(step: SourceEdit): string {
  switch (step.op) {
    case "trim":
      return `trim ${step.start.toFixed(3)}–${step.end.toFixed(3)}s`;
    case "trim_silence":
      return "trim silence";
    case "fade":
      return `fades ${Math.round(step.in * 1000)}/${Math.round(step.out * 1000)} ms`;
    case "reverse":
      return "reverse";
    case "normalise":
      return "normalise";
    case "mono":
      return "mono";
    case "pitch":
      return `pitch ${step.semitones > 0 ? "+" : ""}${step.semitones} st`;
    case "stretch":
      return `stretch ×${step.factor}`;
  }
}

function buildEditKeys(edits: SourceEdit[]): string[] {
  const counts = new Map<string, number>();
  return edits.map((step) => {
    const base = `${step.op}:${JSON.stringify(step)}`;
    const seen = (counts.get(base) ?? 0) + 1;
    counts.set(base, seen);
    return `${base}#${seen}`;
  });
}

export function SampleTab() {
  const { messages } = useI18n();
  const library = useDesignerStore((s) => s.library);
  const selectedSourceId = useDesignerStore((s) => s.selectedSourceId);
  const sourceAudio = useDesignerStore((s) => s.sourceAudio);
  const sourceBuffer = useDesignerStore((s) => s.sourceBuffer);
  const sourceEdits = useDesignerStore((s) => s.sourceEdits);
  const sourcePlaying = useDesignerStore((s) => s.sourcePlaying);
  const chopMode = useDesignerStore((s) => s.chopMode);
  const chopCount = useDesignerStore((s) => s.chopCount);
  const chopSensitivity = useDesignerStore((s) => s.chopSensitivity);
  const slices = useDesignerStore((s) => s.slices);
  const sliceMarkers = useDesignerStore((s) => s.sliceMarkers);
  const chopSummary = useDesignerStore((s) => s.chopSummary);
  const recording = useDesignerStore((s) => s.recording);
  const bouncing = useDesignerStore((s) => s.bouncing);
  const samplerStatus = useDesignerStore((s) => s.samplerStatus);

  const selectSource = useDesignerStore((s) => s.selectSource);
  const addSourceEdit = useDesignerStore((s) => s.addSourceEdit);
  const removeSourceEdit = useDesignerStore((s) => s.removeSourceEdit);
  const keepSourceEdits = useDesignerStore((s) => s.keepSourceEdits);
  const designWithSource = useDesignerStore((s) => s.designWithSource);
  const uploadCurrentSource = useDesignerStore((s) => s.uploadCurrentSource);
  const deleteCurrentSource = useDesignerStore((s) => s.deleteCurrentSource);
  const playSource = useDesignerStore((s) => s.playSource);
  const stopSource = useDesignerStore((s) => s.stopSource);
  const setChopMode = useDesignerStore((s) => s.setChopMode);
  const setChopCount = useDesignerStore((s) => s.setChopCount);
  const setChopSensitivity = useDesignerStore((s) => s.setChopSensitivity);
  const chopCurrentSource = useDesignerStore((s) => s.chopCurrentSource);
  const uploadSlices = useDesignerStore((s) => s.uploadSlices);
  const loadAudioFile = useDesignerStore((s) => s.loadAudioFile);
  const startRecording = useDesignerStore((s) => s.startRecording);
  const stopRecording = useDesignerStore((s) => s.stopRecording);
  const bouncePlayable = useDesignerStore((s) => s.bouncePlayable);
  const setSamplerStatus = useDesignerStore((s) => s.setSamplerStatus);

  const studioLibrary = useStudioStore((s) => s.server?.library);

  const [bounceChoice, setBounceChoice] = useState("current");
  const [semitones, setSemitones] = useState("0");
  const [stretchFactor, setStretchFactor] = useState("1");
  const [selection, setSelection] = useState<FrameSelection | null>(null);
  const anchorRef = useRef<number | null>(null);
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const { isConfirming, confirmOrRun, reset } = useConfirmAction();

  // biome-ignore lint/correctness/useExhaustiveDependencies: reset transient selection and confirms when active source switches
  useEffect(() => {
    setSelection(null);
    reset();
  }, [selectedSourceId, reset]);

  const drawWaveCanvas = useCallback(() => {
    const playhead = sourcePlaying ? getPreviewOutput().position() : null;
    drawWave(waveCanvasRef.current, sourceBuffer, {
      selection,
      markers: sliceMarkers,
      playhead,
    });
  }, [sourceBuffer, selection, sliceMarkers, sourcePlaying]);

  useEffect(() => {
    drawWaveCanvas();
  }, [drawWaveCanvas]);

  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => drawWaveCanvas());
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [drawWaveCanvas]);

  useEffect(() => {
    if (!sourcePlaying) return;
    let raf = 0;
    const tick = () => {
      drawWaveCanvas();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [sourcePlaying, drawWaveCanvas]);

  const editKeys = useMemo(() => buildEditKeys(sourceEdits), [sourceEdits]);

  const frameAt = (clientX: number): number => {
    const canvas = waveCanvasRef.current;
    if (!canvas || !sourceBuffer) return 0;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const frac = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return Math.round(frac * sourceBuffer.length);
  };

  const handleTrimSelection = () => {
    if (!sourceBuffer || !selection || selection.end <= selection.start) {
      setSamplerStatus("Drag across the waveform to select a region first.");
      return;
    }
    const rate = sourceBuffer.sampleRate;
    void addSourceEdit({
      op: "trim",
      start: selection.start / rate,
      end: selection.end / rate,
    });
  };

  const patterns = studioLibrary?.patterns ?? [];
  const songs = studioLibrary?.songs ?? [];

  return (
    <div className="space-y-3 text-xs">
      {/* Capture toolbar */}
      <div className="flex flex-wrap items-center gap-2 rounded-[3px] border-[1.5px] border-te-ink/30 bg-paper-2/70 p-2">
        <Button
          type="button"
          size="sm"
          variant={recording ? "primary" : "dark"}
          onClick={() => {
            if (recording) void stopRecording({ save: true });
            else void startRecording(undefined, "device");
          }}
        >
          {recording ? messages.sounds.stopRec : messages.sounds.recordEp133}
        </Button>

        {!recording && (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void startRecording(undefined, "mic")}
            >
              {messages.sounds.recordMic}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void startRecording(undefined, "tab")}
            >
              {messages.sounds.recordTab}
            </Button>
          </>
        )}

        <Button type="button" size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>
          {messages.sounds.loadFile}
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void loadAudioFile(file);
          }}
        />

        <div className="flex items-center gap-1 ml-auto">
          <TermTip id="bounce" />
          <SelectField
            aria-label="Bounce target"
            value={bounceChoice}
            onValueChange={setBounceChoice}
            className="h-7 rounded-[2px] border-[1.5px] border-te-ink/40 bg-paper px-1.5 text-xs text-te-ink"
            items={[
              { value: "current", label: messages.sounds.currentPattern },
              ...patterns.map(({ name }) => ({ value: name, label: `pattern · ${name}` })),
              ...songs.map(({ name }) => ({ value: name, label: `song · ${name}` })),
            ]}
          />
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={recording || bouncing}
            onClick={() => {
              void bouncePlayable(bounceChoice);
            }}
          >
            {bouncing ? messages.sounds.bouncing : messages.sounds.bounce}
          </Button>
        </div>
      </div>

      {/* Sources + Editor */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-4 space-y-1 max-h-[260px] overflow-y-auto thin-scroll rounded-[3px] border-[1.5px] border-te-ink/30 bg-paper p-2">
          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-te-muted">
            {messages.sounds.sourcesHeader} ({library.sources.length})
          </div>
          {library.sources.length === 0 ? (
            <p className="py-4 text-center text-[11px] text-te-muted">{messages.sounds.noSources}</p>
          ) : (
            library.sources.map((src) => {
              const active = src.id === selectedSourceId;
              return (
                <PlainButton
                  key={src.id}
                  type="button"
                  onClick={() => {
                    void selectSource(src.id);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-[2px] border px-2 py-1 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-te-ink bg-te-ink text-paper"
                      : "border-transparent bg-paper-2/60 text-te-ink hover:border-te-ink/30"
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate font-medium">{src.name}</span>
                  <span className="font-num shrink-0 text-[10px] opacity-75">
                    {src.seconds.toFixed(2)}s{src.bpm ? ` · ${src.bpm}bpm` : ""}
                  </span>
                </PlainButton>
              );
            })
          )}
        </div>

        <div className="lg:col-span-8 space-y-2">
          <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
            <span className="font-semibold text-te-ink truncate">
              {sourceAudio
                ? `${sourceAudio.info.name} · ${sourceAudio.info.origin}` +
                  (sourceAudio.fits_device ? "" : " · >20s device limit")
                : messages.sounds.noSourceSelected}
            </span>
            <span className="text-te-muted truncate">{samplerStatus}</span>
          </div>

          <div className="overflow-hidden rounded-[3px] border-[1.5px] border-te-ink bg-[#0b0b0c]">
            <canvas
              ref={waveCanvasRef}
              onPointerDown={(e) => {
                if (!sourceBuffer) return;
                anchorRef.current = frameAt(e.clientX);
                setSelection(null);
                e.currentTarget.setPointerCapture?.(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (anchorRef.current === null) return;
                const here = frameAt(e.clientX);
                setSelection({
                  start: Math.min(anchorRef.current, here),
                  end: Math.max(anchorRef.current, here),
                });
              }}
              onPointerUp={() => {
                anchorRef.current = null;
                setSelection((prev) => {
                  if (prev && prev.end - prev.start < 64) return null;
                  if (prev && sourceBuffer) {
                    const r = sourceBuffer.sampleRate;
                    setSamplerStatus(
                      `Selection ${(prev.start / r).toFixed(3)}–${(prev.end / r).toFixed(3)} s`,
                    );
                  } else {
                    setSamplerStatus("");
                  }
                  return prev;
                });
              }}
              className="block h-[118px] w-full cursor-crosshair touch-none"
            />
          </div>

          {/* Transport + Edit buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={sourcePlaying ? "primary" : "dark"}
              disabled={!sourceBuffer}
              onClick={() => {
                if (sourcePlaying) stopSource();
                else playSource(selection);
              }}
            >
              {sourcePlaying ? messages.sounds.stop : messages.sounds.play}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!sourceBuffer}
              onClick={handleTrimSelection}
            >
              {messages.sounds.trimSel}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!sourceBuffer}
              onClick={() => void addSourceEdit({ op: "trim_silence" })}
            >
              {messages.sounds.trimSilence}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!sourceBuffer}
              onClick={() => void addSourceEdit({ op: "fade", in: 0.002, out: 0.03 })}
            >
              {messages.sounds.fade}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!sourceBuffer}
              onClick={() => void addSourceEdit({ op: "reverse" })}
            >
              {messages.sounds.reverse}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!sourceBuffer}
              onClick={() => void addSourceEdit({ op: "normalise" })}
            >
              {messages.sounds.normalise}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={!sourceBuffer}
              onClick={() => void addSourceEdit({ op: "mono" })}
            >
              {messages.sounds.monoOp}
            </Button>

            <div className="flex items-center gap-1">
              <Input
                variant="compact"
                type="number"
                aria-label="Pitch semitones"
                min={-24}
                max={24}
                step={1}
                value={semitones}
                onChange={(e) => setSemitones(e.target.value)}
                className="h-6 w-11 rounded-[2px] border-[1.5px] border-te-ink/35 px-1 text-center text-[11px]"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!sourceBuffer}
                onClick={() =>
                  void addSourceEdit({
                    op: "pitch",
                    semitones: Number(semitones) || 0,
                    keep_length: true,
                  })
                }
              >
                {messages.sounds.pitch}
              </Button>
            </div>

            <div className="flex items-center gap-1">
              <Input
                variant="compact"
                type="number"
                aria-label="Stretch factor"
                min={0.25}
                max={4}
                step={0.05}
                value={stretchFactor}
                onChange={(e) => setStretchFactor(e.target.value)}
                className="h-6 w-12 rounded-[2px] border-[1.5px] border-te-ink/35 px-1 text-center text-[11px]"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!sourceBuffer}
                onClick={() =>
                  void addSourceEdit({
                    op: "stretch",
                    factor: Number(stretchFactor) || 1,
                  })
                }
              >
                {messages.sounds.stretch}
              </Button>
            </div>
          </div>

          {/* Active edit chain */}
          <div className="flex flex-wrap items-center gap-1.5">
            {sourceEdits.length === 0 ? (
              <span className="font-mono text-[10px] text-te-muted">
                {sourceBuffer ? messages.sounds.noEdits : messages.sounds.pickSourceHint}
              </span>
            ) : (
              sourceEdits.map((step, i) => (
                <PlainButton
                  key={editKeys[i] ?? step.op}
                  type="button"
                  onClick={() => void removeSourceEdit(i)}
                  title="Remove this edit"
                  className="rounded-[2px] border border-te-ink/40 bg-paper-2 px-1.5 py-0.5 font-mono text-[10px] text-te-ink hover:border-te-red hover:text-te-red cursor-pointer"
                >
                  {editLabel(step)} ✕
                </PlainButton>
              ))
            )}
          </div>

          {/* Output actions + Chop */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-te-ink/20 pt-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!sourceBuffer || sourceEdits.length === 0}
                onClick={() => void keepSourceEdits()}
              >
                {messages.sounds.keepEdits}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!sourceBuffer}
                onClick={() => void designWithSource()}
              >
                {messages.sounds.openInDesigner}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={isConfirming("upload-src") ? "primary" : "dark"}
                disabled={!sourceBuffer}
                onClick={() => confirmOrRun("upload-src", () => uploadCurrentSource())}
              >
                {isConfirming("upload-src")
                  ? `Upload “${sourceAudio?.info.name ?? ""}”?`
                  : messages.sounds.uploadAsIs}
              </Button>
              <Button
                type="button"
                size="sm"
                variant={isConfirming("delete-src") ? "primary" : "ghost"}
                disabled={!sourceBuffer}
                onClick={() => confirmOrRun("delete-src", () => deleteCurrentSource())}
              >
                {isConfirming("delete-src") ? "Delete source?" : messages.sounds.delete}
              </Button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <TermTip id="onsets" />
              <SelectField
                aria-label="Chop mode"
                value={chopMode}
                onValueChange={(value) => setChopMode(value as "onset" | "even")}
                className="h-7 rounded-[2px] border-[1.5px] border-te-ink/40 bg-paper px-1.5 text-xs text-te-ink"
                items={[
                  { value: "onset", label: messages.sounds.chopOnsets },
                  { value: "even", label: messages.sounds.chopEven },
                ]}
              />
              {chopMode === "even" ? (
                <Input
                  variant="compact"
                  type="number"
                  aria-label="Slice count"
                  min={2}
                  max={24}
                  value={String(chopCount)}
                  onChange={(e) => setChopCount(Math.max(2, Number(e.target.value) || 8))}
                  className="w-14 rounded-[2px] border-[1.5px] border-te-ink/40 px-1.5 text-center"
                />
              ) : (
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-te-muted">
                  <span>{messages.sounds.sens}</span>
                  <Slider
                    min={10}
                    max={95}
                    value={chopSensitivity}
                    aria-label={messages.sounds.sens}
                    onValueChange={setChopSensitivity}
                    className="w-20"
                  />
                </div>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={!sourceBuffer}
                onClick={() => void chopCurrentSource()}
              >
                {messages.sounds.chop}
              </Button>
              {slices.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant={isConfirming("upload-slices") ? "primary" : "dark"}
                  onClick={() => confirmOrRun("upload-slices", () => uploadSlices())}
                >
                  {isConfirming("upload-slices")
                    ? `Upload ${Math.min(12, slices.length)} slices?`
                    : messages.sounds.uploadSlices}
                </Button>
              )}
            </div>
          </div>

          {chopSummary && <p className="font-mono text-[11px] text-te-ink-2">{chopSummary}</p>}
        </div>
      </div>
    </div>
  );
}
