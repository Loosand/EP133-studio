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
          "inline-flex h-7 items-center overflow-hidden rounded-md border border-line bg-white text-te-ink shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] transition-colors hover:border-line-strong focus-within:border-te-orange focus-within:ring-2 focus-within:ring-te-orange/30 has-[[aria-invalid=true]]:border-te-red has-[[aria-invalid=true]]:ring-2 has-[[aria-invalid=true]]:ring-te-red/20 data-[disabled]:opacity-45 data-[disabled]:pointer-events-none",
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
          "h-full w-14 bg-transparent px-1.5 text-center font-num text-xs font-bold tabular-nums text-te-ink outline-none disabled:cursor-not-allowed",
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
          "inline-flex h-full w-6 shrink-0 items-center justify-center border-r border-line-subtle bg-paper-2 text-te-ink transition-colors hover:bg-paper-3 active:bg-te-ink/10 disabled:opacity-45 disabled:pointer-events-none cursor-pointer",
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
          "inline-flex h-full w-6 shrink-0 items-center justify-center border-l border-line-subtle bg-paper-2 text-te-ink transition-colors hover:bg-paper-3 active:bg-te-ink/10 disabled:opacity-45 disabled:pointer-events-none cursor-pointer",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    >
      {children ?? <PlusIcon className="size-3" aria-hidden="true" />}
    </NumberInputIncrementPrimitive>
  );
}
