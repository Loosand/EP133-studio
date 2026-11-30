"use client";

import {
  PopoverClose as PopoverClosePrimitive,
  PopoverContent as PopoverContentPrimitive,
  PopoverDescription as PopoverDescriptionPrimitive,
  Popover as PopoverPrimitive,
  PopoverTitle as PopoverTitlePrimitive,
  PopoverTrigger as PopoverTriggerPrimitive,
} from "@ui-sdk/react/popover";
import type * as React from "react";
import { buttonVariants } from "./button";
import { cn } from "./cn";

export const Popover = PopoverPrimitive;

export function PopoverTrigger({
  className,
  ...props
}: React.ComponentProps<typeof PopoverTriggerPrimitive>) {
  return (
    <PopoverTriggerPrimitive
      data-slot="popover-trigger"
      className={(state) =>
        cn(
          buttonVariants({ variant: "default", size: "sm" }),
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function PopoverContent({
  className,
  sideOffset = 6,
  ...props
}: React.ComponentProps<typeof PopoverContentPrimitive>) {
  return (
    <PopoverContentPrimitive
      data-slot="popover-content"
      sideOffset={sideOffset}
      className={(state) =>
        cn(
          "z-50 w-72 max-w-[calc(100dvw-16px)] max-h-[var(--available-height,100dvh)] overflow-y-auto rounded-[8px] border border-te-ink/16 bg-paper p-3 text-xs text-te-ink shadow-[var(--shadow-te)] outline-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function PopoverTitle({ className, ...props }: React.ComponentProps<typeof PopoverTitlePrimitive>) {
  return (
    <PopoverTitlePrimitive
      data-slot="popover-title"
      className={cn("font-mono text-[11px] font-bold uppercase text-te-ink", className)}
      {...props}
    />
  );
}

export function PopoverDescription({
  className,
  ...props
}: React.ComponentProps<typeof PopoverDescriptionPrimitive>) {
  return (
    <PopoverDescriptionPrimitive
      data-slot="popover-description"
      className={cn("text-[11px] leading-relaxed text-te-ink-2", className)}
      {...props}
    />
  );
}

export function PopoverClose({ className, ...props }: React.ComponentProps<typeof PopoverClosePrimitive>) {
  return (
    <PopoverClosePrimitive
      data-slot="popover-close"
      className={(state) =>
        cn(
          "font-mono text-[10px] font-bold text-te-muted hover:text-te-ink cursor-pointer",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}
