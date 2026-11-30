"use client";

import {
  SliderControl,
  SliderIndicator,
  Slider as SliderPrimitive,
  SliderThumb,
  SliderTrack,
} from "@ui-sdk/react/slider";
import { cn } from "./cn";

export interface SliderProps {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  largeStep?: number;
  orientation?: "horizontal" | "vertical";
  accent?: "orange" | "ink";
  disabled?: boolean;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  className?: string;
}

export function Slider({
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  largeStep,
  orientation = "horizontal",
  accent = "orange",
  disabled,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  className,
}: SliderProps) {
  const vertical = orientation === "vertical";

  return (
    <SliderPrimitive<number>
      data-slot="slider"
      value={value}
      onValueChange={(next) => {
        if (typeof next === "number" && Number.isFinite(next)) onValueChange(next);
      }}
      min={min}
      max={max}
      step={step}
      largeStep={largeStep}
      orientation={orientation}
      disabled={disabled}
      className={cn(
        vertical ? "flex h-24 w-6 items-center justify-center" : "flex w-full items-center",
        className,
      )}
    >
      <SliderControl
        data-slot="slider-control"
        className={cn(
          "relative flex select-none touch-none items-center justify-center",
          vertical ? "h-full w-6 cursor-ns-resize" : "h-5 w-full cursor-pointer",
        )}
      >
        <SliderTrack
          data-slot="slider-track"
          className={cn("relative rounded-full bg-te-ink/14", vertical ? "h-full w-1.5" : "h-1.5 w-full")}
        >
          <SliderIndicator
            data-slot="slider-indicator"
            className={cn("rounded-full", accent === "ink" ? "bg-te-ink/80" : "bg-te-orange")}
          />
          <SliderThumb
            data-slot="slider-thumb"
            aria-label={ariaLabel}
            aria-labelledby={ariaLabelledBy}
            className={cn(
              "border bg-white shadow-[0_1px_2px_rgba(0,0,0,0.24)] outline-none transition-transform focus-visible:border-te-orange focus-visible:ring-2 focus-visible:ring-te-orange/35",
              vertical
                ? "h-3 w-5 rounded-xs border-line-strong hover:scale-105"
                : "size-3.5 rounded-full border-line-strong hover:scale-110",
            )}
          />
        </SliderTrack>
      </SliderControl>
    </SliderPrimitive>
  );
}
