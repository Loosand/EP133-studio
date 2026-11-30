import { noteName, noteToPad } from "@ep133/core/device";
import { useEffect, useMemo, useRef } from "react";
import { realtimeBus } from "@/stores/realtime-bus";

const WHITE_PCS = new Set([0, 2, 4, 5, 7, 9, 11]);
const LOW_NOTE = 12;
const HIGH_NOTE = 71;
const MIN_LIT_MS = 90;

interface KeySpec {
  note: number;
  label: string;
  isWhite: boolean;
  leftPct: number;
  widthPct: number;
}

function buildPianoKeys(): KeySpec[] {
  const allNotes = Array.from({ length: HIGH_NOTE - LOW_NOTE + 1 }, (_, i) => LOW_NOTE + i);
  const whiteCount = allNotes.filter((n) => WHITE_PCS.has(n % 12)).length;
  let whiteIndex = 0;

  return allNotes.map((note) => {
    const isWhite = WHITE_PCS.has(note % 12);
    if (isWhite) {
      const spec: KeySpec = {
        note,
        label: noteName(note),
        isWhite: true,
        leftPct: (whiteIndex / whiteCount) * 100,
        widthPct: 100 / whiteCount,
      };
      whiteIndex++;
      return spec;
    }
    return {
      note,
      label: noteName(note),
      isWhite: false,
      leftPct: (whiteIndex / whiteCount) * 100 - 35 / whiteCount,
      widthPct: 70 / whiteCount,
    };
  });
}

export function PianoStrip() {
  const keys = useMemo(() => buildPianoKeys(), []);
  const keyRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    const off = realtimeBus.onNote((ev) => {
      // Only show pitched/channel notes or notes outside drum pad range on the mini keyboard
      const pad = noteToPad(ev.note);
      if (pad && ev.channel <= 1) return;
      const el = keyRefs.current[ev.note];
      if (!el) return;
      if (ev.on) {
        el.classList.add("on");
      } else {
        window.setTimeout(() => el.classList.remove("on"), MIN_LIT_MS);
      }
    });
    return off;
  }, []);

  return (
    <div className="mt-2">
      <div
        className="relative mx-auto h-[42px] max-w-[440px] overflow-hidden rounded-[4px] border border-te-ink/25 bg-te-ink shadow-[inset_0_1px_2px_rgba(0,0,0,0.25)]"
        role="img"
        aria-label="MIDI pitched note monitor keyboard"
      >
        {keys.map((k) => (
          <div
            key={k.note}
            ref={(el) => {
              keyRefs.current[k.note] = el;
            }}
            title={k.label}
            className={
              k.isWhite
                ? "absolute top-0 h-full border-r border-paper-3 bg-paper transition-colors [&.on]:!bg-te-orange"
                : "absolute top-0 z-[1] h-[58%] rounded-b-[2px] bg-te-ink transition-colors [&.on]:!bg-te-orange"
            }
            style={{ left: `${k.leftPct}%`, width: `${k.widthPct}%` }}
          >
            {k.isWhite && k.note % 12 === 0 ? (
              <span className="absolute bottom-[2px] left-[2px] font-num text-[8px] text-te-muted">
                {k.label}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}
