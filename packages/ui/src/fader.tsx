"use client";

import {
  SliderControl,
  SliderIndicator,
  Slider as SliderPrimitive,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/react/slider";
import type * as React from "react";
import { cn } from "./cn";

export interface FaderProps {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  orientation?: "vertical" | "horizontal";
  accent?: "orange" | "ink";
  label?: React.ReactNode;
  displayValue?: React.ReactNode;
  disabled?: boolean;
  "aria-label"?: string;
  className?: string;
}

export function Fader({
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  orientation = "vertical",
  accent = "orange",
  label,
  displayValue,
  disabled,
  "aria-label": ariaLabel,
  className,
}: FaderProps) {
  const vertical = orientation === "vertical";

  return (
    <div
      data-slot="fader"
      className={cn(
        "inline-flex select-none",
        vertical ? "flex-col items-center gap-1.5" : "w-full items-center gap-2.5",
        className,
      )}
    >
      <SliderPrimitive<number>
        value={value}
        onValueChange={(next) => {
          if (typeof next === "number" && Number.isFinite(next)) onValueChange(next);
        }}
        min={min}
        max={max}
        step={step}
        orientation={orientation}
        disabled={disabled}
        className={cn("flex items-center justify-center", vertical ? "h-24 w-7" : "h-6 w-full")}
      >
        <SliderControl
          className={cn(
            "relative flex touch-none select-none items-center justify-center",
            vertical ? "h-full w-7 cursor-ns-resize" : "h-6 w-full cursor-ew-resize",
          )}
        >
          <SliderTrack
            className={cn(
              "relative rounded-xs border border-line bg-paper-2 shadow-[inset_0_1px_2px_rgba(35,31,32,0.16)]",
              vertical ? "h-full w-2" : "h-2 w-full",
            )}
          >
            <SliderIndicator
              className={cn("rounded-[1px]", accent === "ink" ? "bg-te-ink/75" : "bg-te-orange")}
            />
            <SliderThumb
              aria-label={ariaLabel ?? (typeof label === "string" ? label : undefined)}
              className={cn(
                "border border-line-strong bg-paper shadow-[0_1.5px_2px_rgba(35,31,32,0.28)] outline-none transition-transform focus-visible:border-te-orange focus-visible:ring-2 focus-visible:ring-te-orange/35",
                vertical
                  ? "h-3.5 w-6 rounded-xs after:absolute after:inset-x-1 after:top-1/2 after:h-px after:-translate-y-1/2 after:bg-te-ink/40"
                  : "h-5 w-3 rounded-xs",
              )}
            />
          </SliderTrack>
        </SliderControl>
      </SliderPrimitive>
      {label ? <span className="font-mono text-[10px] font-medium text-te-ink-2">{label}</span> : null}
      {displayValue !== undefined ? (
        <span className="font-num text-[10px] font-semibold tabular-nums text-te-ink">{displayValue}</span>
      ) : null}
    </div>
  );
}
