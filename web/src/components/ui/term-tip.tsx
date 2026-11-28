import { useEffect, useRef, useState } from "react";
import type { TermId } from "@/i18n";
import { cn } from "@/lib/cn";
import { useI18n } from "@/stores/i18n-store";

export interface TermTipProps {
  id: TermId;
  className?: string;
}

/**
 * Inline `?` glossary badge for technical audio / EP-133 concepts.
 * Shows explanation on hover OR click in Beginner Mode; renders nothing in Pro Mode.
 */
export function TermTip({ id, className }: TermTipProps) {
  const { messages, isBeginner } = useI18n();
  const [pinned, setPinned] = useState(false);
  const rootRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!pinned) return;
    const onPointerDown = (ev: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        setPinned(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") setPinned(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [pinned]);

  if (!isBeginner) return null;

  const term = messages.terms[id];

  return (
    <span ref={rootRef} className={cn("group/ttip relative inline-flex items-center", className)}>
      <button
        type="button"
        aria-label={term.title}
        aria-expanded={pinned}
        title={`${term.title}: ${term.body}`}
        onClick={(ev) => {
          ev.stopPropagation();
          setPinned((prev) => !prev);
        }}
        className={`inline-flex size-4 items-center justify-center rounded-full border font-mono text-[9px] font-bold leading-none transition-colors cursor-pointer ${
          pinned
            ? "border-te-orange bg-te-orange text-te-ink"
            : "border-te-ink/40 bg-paper text-te-muted hover:border-te-orange hover:text-te-orange"
        }`}
      >
        ?
      </button>

      <div
        role="note"
        className={`absolute left-0 top-full z-40 mt-1.5 w-64 rounded-[3px] border-[1.5px] border-te-ink bg-paper p-2.5 text-left shadow-te transition-opacity duration-100 ${
          pinned
            ? "visible opacity-100"
            : "pointer-events-none invisible opacity-0 group-hover/ttip:visible group-hover/ttip:opacity-100"
        }`}
      >
        <div className="font-mono text-[11px] font-bold text-te-ink">{term.title}</div>
        <p className="mt-1 text-[11px] leading-snug text-te-ink-2">{term.body}</p>
        {term.hardwareRef ? (
          <p className="mt-1.5 border-t border-te-ink/15 pt-1 font-mono text-[10px] font-semibold text-te-orange">
            {term.hardwareRef}
          </p>
        ) : null}
      </div>
    </span>
  );
}
