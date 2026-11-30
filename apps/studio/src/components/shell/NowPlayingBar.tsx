import { motion } from "@ep133/ui/motion";
import { useEffect, useRef } from "react";
import { useI18n } from "@/stores/i18n-store";
import { computePlaybackPosition } from "@/stores/realtime-bus";
import { useStudioStore } from "@/stores/studio-store";

export function NowPlayingBar() {
  const { messages } = useI18n();
  const pass = useStudioStore((s) => s.pass);
  const queued = useStudioStore((s) => s.queued);
  const fillRef = useRef<HTMLDivElement>(null);
  const posRef = useRef<HTMLSpanElement>(null);
  const labelsRef = useRef(messages.nowPlaying);
  labelsRef.current = messages.nowPlaying;

  useEffect(() => {
    const fill = fillRef.current;
    const posEl = posRef.current;
    if (!pass) {
      if (fill) fill.style.width = "0%";
      if (posEl) posEl.textContent = "—";
      return;
    }

    let raf = 0;
    const tick = () => {
      const pos = computePlaybackPosition(pass, Date.now());
      const { bar, beat } = labelsRef.current;
      if (fill) fill.style.width = `${(pos.fraction * 100).toFixed(2)}%`;
      if (posEl) {
        posEl.textContent = `${bar} ${pos.bar}/${pos.bars} · ${beat} ${pos.beat} · ${Math.round(pos.bpm)} BPM`;
      }
      if (pos.active) {
        raf = requestAnimationFrame(tick);
      }
    };

    tick();
    return () => {
      if (raf) cancelAnimationFrame(raf);
    };
  }, [pass]);

  const title = pass
    ? pass.label.toUpperCase()
    : queued
      ? `${messages.nowPlaying.queuedPrefix} ${queued.label.toUpperCase()}`
      : messages.nowPlaying.idle;

  return (
    <div
      data-slot="now-playing"
      className="flex min-w-[136px] max-w-[172px] flex-col gap-1 rounded-[3px] border-[1.5px] border-te-ink bg-te-screen px-2 py-1 text-te-screen-text"
      aria-live="off"
    >
      <div className="flex items-center justify-between gap-2 font-mono text-[10px] leading-none">
        <span className="truncate font-semibold uppercase tracking-[0.06em] text-te-screen-orange">
          {title}
        </span>
        <span className="shrink-0 font-num text-[11px] tabular-nums text-te-screen-sand">
          <span ref={posRef}>—</span>
        </span>
      </div>
      <div className="h-[5px] w-full overflow-hidden rounded-[1px] bg-[#1f1d1d]">
        <motion.div
          ref={fillRef}
          className={pass ? "h-full bg-te-orange" : "h-full w-0 bg-te-orange"}
          style={
            pass
              ? {
                  backgroundImage:
                    "repeating-linear-gradient(-45deg, var(--color-te-orange) 0 4px, #ff7d4d 4px 8px)",
                  backgroundSize: "16px 16px",
                }
              : undefined
          }
          animate={pass ? { backgroundPositionX: ["0px", "16px"] } : { backgroundPositionX: "0px" }}
          transition={
            pass ? { repeat: Number.POSITIVE_INFINITY, duration: 0.8, ease: "linear" } : { duration: 0 }
          }
        />
      </div>
    </div>
  );
}
