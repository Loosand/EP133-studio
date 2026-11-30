"use client";

import {
  TooltipArrow as TooltipArrowPrimitive,
  TooltipContent as TooltipContentPrimitive,
  Tooltip as TooltipPrimitive,
  TooltipShortcut as TooltipShortcutPrimitive,
  TooltipTrigger as TooltipTriggerPrimitive,
} from "@ui-sdk/react/tooltip";
import type * as React from "react";
import { cn } from "./cn";

export const Tooltip = TooltipPrimitive;
export const TooltipTrigger = TooltipTriggerPrimitive;
export const TooltipArrow = TooltipArrowPrimitive;

export function TooltipContent({
  className,
  sideOffset = 6,
  collisionPadding = 8,
  ...props
}: React.ComponentProps<typeof TooltipContentPrimitive>) {
  return (
    <TooltipContentPrimitive
      data-slot="tooltip-content"
      sideOffset={sideOffset}
      collisionPadding={collisionPadding}
      className={(state) =>
        cn(
          "pointer-events-none z-50 max-w-[calc(100dvw-16px)] rounded-[4px] border border-te-ink/20 bg-paper p-2.5 text-left text-xs text-te-ink shadow-[var(--shadow-te)] outline-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function TooltipShortcut({
  className,
  ...props
}: React.ComponentProps<typeof TooltipShortcutPrimitive>) {
  return (
    <TooltipShortcutPrimitive
      data-slot="tooltip-shortcut"
      className={(state) =>
        cn(
          "rounded-[2px] border border-te-ink/25 bg-paper-2 px-1 py-0.5 font-mono text-[9px] font-semibold text-te-ink",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}
