import { cn } from "@ep133/ui/cn";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@ui-sdk/react/popover";
import { useState } from "react";
import type { TermId } from "@/i18n";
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

  if (!isBeginner) return null;

  const term = messages.terms[id];

  return (
    <span className={cn("inline-flex items-center", className)}>
      <Popover openOnHover delay={0} onOpenChange={(open) => !open && setPinned(false)}>
        <PopoverTrigger
          aria-label={term.title}
          onClick={(event) => {
            event.stopPropagation();
            setPinned((previous) => !previous);
          }}
          className={cn(
            "inline-flex size-4 items-center justify-center rounded-full border font-mono text-[9px] font-bold leading-none transition-colors cursor-pointer",
            pinned
              ? "border-te-orange bg-te-orange text-te-ink"
              : "border-te-ink/40 bg-paper text-te-muted hover:border-te-orange hover:text-te-orange",
          )}
        >
          ?
        </PopoverTrigger>
        <PopoverContent
          initialFocus="none"
          align="start"
          sideOffset={6}
          collisionPadding={8}
          className={cn(
            "z-40 w-64 max-w-[calc(100dvw-16px)] max-h-[var(--available-height,100dvh)] overflow-auto rounded-[3px] border-[1.5px] border-te-ink bg-paper p-2.5 text-left shadow-te",
            !pinned && "pointer-events-none",
          )}
        >
          <PopoverTitle className="font-mono text-[11px] font-bold text-te-ink">{term.title}</PopoverTitle>
          <p className="mt-1 text-[11px] leading-snug text-te-ink-2">{term.body}</p>
          {term.hardwareRef ? (
            <p className="mt-1.5 border-t border-te-ink/15 pt-1 font-mono text-[10px] font-semibold text-te-orange">
              {term.hardwareRef}
            </p>
          ) : null}
        </PopoverContent>
      </Popover>
    </span>
  );
}
