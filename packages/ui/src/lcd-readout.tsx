"use client";

import {
  NumberInput as NumberInputPrimitive,
  NumberInputControl,
  NumberInputScrubArea,
} from "@ui-sdk/react/number-input";
import type * as React from "react";
import { cn } from "./cn";

export type LcdReadoutTone = "white" | "orange" | "red" | "blue" | "magenta" | "sand";

const TONE_CLASS: Record<LcdReadoutTone, string> = {
  white: "text-te-screen-text",
  orange: "text-te-screen-orange",
  red: "text-te-red",
  blue: "text-te-screen-blue",
  magenta: "text-te-screen-magenta",
  sand: "text-te-screen-sand",
};

const SIZE_CLASS = {
  sm: "h-6 px-2 text-xs",
  md: "h-7 px-2.5 text-sm",
} as const;

export interface LcdReadoutProps {
  value: number | string;
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: number;
  label?: React.ReactNode;
  unit?: React.ReactNode;
  formatValue?: (v: number) => string;
  tone?: LcdReadoutTone;
  size?: "sm" | "md";
  disabled?: boolean;
  "aria-label"?: string;
  className?: string;
}

export function LcdReadout({
  value,
  onValueChange,
  min,
  max,
  step = 1,
  defaultValue,
  label,
  unit,
  formatValue,
  tone = "white",
  size = "sm",
  disabled = false,
  "aria-label": ariaLabel,
  className,
}: LcdReadoutProps) {
  const numericValue = typeof value === "number" ? value : Number(value);
  const interactive = typeof onValueChange === "function" && Number.isFinite(numericValue);

  if (!interactive) {
    const formatted =
      typeof value === "number" && formatValue ? formatValue(value) : String(value);

    return (
      <div
        data-slot="lcd-readout"
        aria-label={ariaLabel}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-xs border border-te-ink bg-te-screen font-num font-bold tabular-nums select-none",
          SIZE_CLASS[size],
          TONE_CLASS[tone],
          disabled && "opacity-45",
          className,
        )}
      >
        {label ? (
          <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-te-screen-text/60">
            {label}
          </span>
        ) : null}
        <span>{formatted}</span>
        {unit ? (
          <span className="font-mono text-[9.5px] font-medium uppercase text-te-screen-text/65">
            {unit}
          </span>
        ) : null}
      </div>
    );
  }

  return (
    <NumberInputPrimitive
      data-slot="lcd-readout"
      value={numericValue}
      onValueChange={(next) => {
        if (next !== null && Number.isFinite(next)) onValueChange(next);
      }}
      min={min}
      max={max}
      step={step}
      smallStep={step / 10}
      largeStep={step * 10}
      disabled={disabled}
      wheel
      className={cn(
        "inline-flex items-center gap-1 rounded-xs border border-te-ink bg-te-screen font-num font-bold tabular-nums focus-within:border-te-orange focus-within:ring-2 focus-within:ring-te-orange/35 data-[disabled]:opacity-45 data-[disabled]:pointer-events-none",
        SIZE_CLASS[size],
        TONE_CLASS[tone],
        className,
      )}
      onDoubleClick={() => {
        if (!disabled && defaultValue !== undefined) {
          onValueChange(defaultValue);
        }
      }}
    >
      <NumberInputScrubArea
        orientation="vertical"
        className={cn(
          "inline-flex items-center gap-1.5 select-none",
          disabled ? "cursor-not-allowed" : "cursor-ns-resize",
        )}
      >
        {label ? (
          <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.06em] text-te-screen-text/60">
            {label}
          </span>
        ) : null}
        <NumberInputControl
          aria-label={ariaLabel ?? (typeof label === "string" ? label : "LCD Readout")}
          className="w-12 bg-transparent text-center font-num font-bold tabular-nums text-current outline-none"
        />
        {unit ? (
          <span className="font-mono text-[9.5px] font-medium uppercase text-te-screen-text/65">
            {unit}
          </span>
        ) : null}
      </NumberInputScrubArea>
    </NumberInputPrimitive>
  );
}
