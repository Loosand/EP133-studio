"use client";

import {
  MeterIndicator as MeterIndicatorPrimitive,
  MeterLabel as MeterLabelPrimitive,
  Meter as MeterPrimitive,
  MeterTrack as MeterTrackPrimitive,
  MeterValue as MeterValuePrimitive,
} from "@ui-sdk/react/meter";
import type * as React from "react";
import { cn } from "./cn";

export function Meter({ className, ...props }: React.ComponentProps<typeof MeterPrimitive>) {
  return (
    <MeterPrimitive
      data-slot="meter"
      className={(state) =>
        cn("flex flex-col gap-1", typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}

export function MeterLabel({ className, ...props }: React.ComponentProps<typeof MeterLabelPrimitive>) {
  return (
    <MeterLabelPrimitive
      data-slot="meter-label"
      className={(state) =>
        cn(
          "font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-te-ink-2",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function MeterValue({ className, ...props }: React.ComponentProps<typeof MeterValuePrimitive>) {
  return (
    <MeterValuePrimitive
      data-slot="meter-value"
      className={(state) =>
        cn(
          "font-num text-[11px] font-semibold tabular-nums text-te-ink",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function MeterTrack({ className, ...props }: React.ComponentProps<typeof MeterTrackPrimitive>) {
  return (
    <MeterTrackPrimitive
      data-slot="meter-track"
      className={(state) =>
        cn(
          "relative h-2 w-full overflow-hidden rounded-[2px] border border-te-ink/15 bg-paper-2",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function MeterIndicator({
  className,
  accent = "orange",
  ...props
}: React.ComponentProps<typeof MeterIndicatorPrimitive> & { accent?: "orange" | "ink" | "good" }) {
  return (
    <MeterIndicatorPrimitive
      data-slot="meter-indicator"
      className={(state) =>
        cn(
          "h-full transition-[width] duration-150",
          accent === "ink" ? "bg-te-ink" : accent === "good" ? "bg-good" : "bg-te-orange",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}
