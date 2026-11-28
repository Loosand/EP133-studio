import { Tooltip, TooltipContent, TooltipTrigger } from "@ui-sdk/react/tooltip";
import type * as React from "react";
import type { HoverTipId } from "@/i18n";
import { useI18n } from "@/stores/i18n-store";

export interface HoverTipProps {
  id: HoverTipId;
  align?: "start" | "center" | "end";
  children: React.ReactElement;
}

/**
 * Attaches an official-guide-grounded hover/focus explanation card to topbar and transport controls.
 * Hidden automatically when switched to Pro Mode.
 */
export function HoverTip({ id, align = "center", children }: HoverTipProps) {
  const { messages, isBeginner } = useI18n();
  const tip = messages.hoverTips[id];

  if (!isBeginner) {
    return <span title={tip.title}>{children}</span>;
  }

  return (
    <Tooltip type="description" delay={0}>
      <TooltipTrigger render={children} />
      <TooltipContent
        side="bottom"
        align={align}
        sideOffset={8}
        collisionPadding={8}
        className="pointer-events-none z-50 w-64 max-w-[calc(100dvw-16px)] rounded-[3px] border-[1.5px] border-te-ink bg-paper p-2.5 text-left shadow-te"
      >
        <span className="flex items-center justify-between gap-2">
          <span className="font-mono text-[11px] font-bold text-te-ink">{tip.title}</span>
          {tip.shortcut ? (
            <kbd className="rounded-xs border border-te-ink/40 bg-paper-2 px-1 py-0.5 font-mono text-[9px] font-semibold text-te-ink">
              {tip.shortcut}
            </kbd>
          ) : null}
        </span>
        <span className="mt-1 block text-[11px] leading-snug text-te-ink-2">{tip.body}</span>
        {tip.hardwareRef ? (
          <span className="mt-1.5 block border-t border-te-ink/15 pt-1 font-mono text-[10px] text-te-orange font-semibold">
            {tip.hardwareRef}
          </span>
        ) : null}
      </TooltipContent>
    </Tooltip>
  );
}
