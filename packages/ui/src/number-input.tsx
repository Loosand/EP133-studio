"use client";

import {
  NumberInputControl as NumberInputControlPrimitive,
  NumberInputDecrement as NumberInputDecrementPrimitive,
  NumberInputGroup as NumberInputGroupPrimitive,
  NumberInputIncrement as NumberInputIncrementPrimitive,
  NumberInput as NumberInputPrimitive,
  NumberInputScrubArea as NumberInputScrubAreaPrimitive,
} from "@ui-sdk/react/number-input";
import { MinusIcon, PlusIcon } from "lucide-react";
import type * as React from "react";
import { cn } from "./cn";

export function NumberInput({ className, ...props }: React.ComponentProps<typeof NumberInputPrimitive>) {
  return (
    <NumberInputPrimitive
      data-slot="number-input"
      className={(state) =>
        cn("inline-flex flex-col gap-1", typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}

export function NumberInputScrubArea({
  className,
  ...props
}: React.ComponentProps<typeof NumberInputScrubAreaPrimitive>) {
  return (
    <NumberInputScrubAreaPrimitive
      data-slot="number-input-scrub"
      className={(state) =>
        cn(
          "cursor-ew-resize select-none font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-te-ink-2",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function NumberInputGroup({
  className,
  ...props
}: React.ComponentProps<typeof NumberInputGroupPrimitive>) {
  return (
    <NumberInputGroupPrimitive
      data-slot="number-input-group"
      className={(state) =>
        cn(
          "inline-flex h-7 items-center overflow-hidden rounded-[4px] border border-te-ink/20 bg-white text-te-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] focus-within:border-te-orange focus-within:outline-2 focus-within:outline-te-orange/30",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function NumberInputControl({
  className,
  ...props
}: React.ComponentProps<typeof NumberInputControlPrimitive>) {
  return (
    <NumberInputControlPrimitive
      data-slot="number-input-control"
      className={(state) =>
        cn(
          "h-full w-14 bg-transparent px-1.5 text-center font-num text-xs font-bold tabular-nums text-te-ink outline-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function NumberInputDecrement({
  className,
  children,
  ...props
}: React.ComponentProps<typeof NumberInputDecrementPrimitive>) {
  return (
    <NumberInputDecrementPrimitive
      data-slot="number-input-decrement"
      className={(state) =>
        cn(
          "inline-flex h-full w-6 shrink-0 items-center justify-center border-r border-te-ink/14 bg-paper-2 text-te-ink transition-colors hover:bg-paper-3 active:bg-te-ink/10 disabled:opacity-40 cursor-pointer",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    >
      {children ?? <MinusIcon className="size-3" aria-hidden="true" />}
    </NumberInputDecrementPrimitive>
  );
}

export function NumberInputIncrement({
  className,
  children,
  ...props
}: React.ComponentProps<typeof NumberInputIncrementPrimitive>) {
  return (
    <NumberInputIncrementPrimitive
      data-slot="number-input-increment"
      className={(state) =>
        cn(
          "inline-flex h-full w-6 shrink-0 items-center justify-center border-l border-te-ink/14 bg-paper-2 text-te-ink transition-colors hover:bg-paper-3 active:bg-te-ink/10 disabled:opacity-40 cursor-pointer",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    >
      {children ?? <PlusIcon className="size-3" aria-hidden="true" />}
    </NumberInputIncrementPrimitive>
  );
}
