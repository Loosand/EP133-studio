import { SquareIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/stores/i18n-store";
import { useLiveAudioStore } from "@/stores/live-audio-store";

export function LiveStripBar() {
  const { messages } = useI18n();
  const metrics = useLiveAudioStore((s) => s.metrics);
  const attachCanvas = useLiveAudioStore((s) => s.attachCanvas);
  const initAutoStart = useLiveAudioStore((s) => s.initAutoStart);
  const stopListening = useLiveAudioStore((s) => s.stopListening);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    initAutoStart();
  }, [initAutoStart]);

  useEffect(() => {
    attachCanvas(metrics.listening ? canvasRef.current : null);
    return () => attachCanvas(null);
  }, [attachCanvas, metrics.listening]);

  if (!metrics.listening) return null;

  return (
    <div
      data-slot="live-strip"
      className="flex flex-wrap items-center justify-between gap-2 border-t border-paper-3 bg-paper px-3 py-1"
    >
      <div className="flex items-center gap-2">
        <Button size="sm" variant="primary" onClick={stopListening}>
          <SquareIcon className="size-3 fill-current" aria-hidden="true" />
          {messages.liveStrip.stop}
        </Button>
        <span className="font-mono text-[11px] text-te-ink-2">
          {metrics.deviceLabel ?? messages.liveStrip.deviceFallback}
        </span>
      </div>

      <div className="flex items-center gap-2.5">
        <canvas
          ref={canvasRef}
          width={240}
          height={24}
          aria-label="EP-133 stereo level and spectrum meter"
          className="h-[24px] w-[240px] rounded-[2px] border border-te-ink bg-[#141313]"
        />
        <span className="w-[54px] text-right font-num text-xs tabular-nums text-te-ink">
          {metrics.peakDb !== null ? `${metrics.peakDb.toFixed(1)} dB` : "-inf dB"}
        </span>
        <span
          className={`inline-block rounded-[2px] border border-te-ink px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
            metrics.clipping ? "bg-te-red text-paper" : "bg-paper-2 text-te-muted"
          }`}
        >
          CLIP
        </span>
      </div>
    </div>
  );
}
