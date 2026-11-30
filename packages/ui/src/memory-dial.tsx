"use client";

import { MeterLabel, Meter as MeterPrimitive, MeterValue } from "@ui-sdk/react/meter";
import type * as React from "react";
import { cn } from "./cn";

export interface MemoryDialProps {
  usedMb: number;
  totalMb: number;
  label?: React.ReactNode;
  tone?: "on-orange" | "on-plate";
  size?: "sm" | "md";
  className?: string;
}

export function MemoryDial({
  usedMb,
  totalMb,
  label,
  tone = "on-plate",
  size = "sm",
  className,
}: MemoryDialProps) {
  const safeTotal = Math.max(1, totalMb);
  const ratio = Math.min(1, Math.max(0, usedMb / safeTotal));
  const isDanger = ratio > 0.9;
  const px = size === "md" ? 28 : 20;
  const radius = px / 2 - 2;
  const cx = px / 2;
  const cy = px / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);

  return (
    <MeterPrimitive
      data-slot="memory-dial"
      aria-label={typeof label === "string" ? label : "Memory usage"}
      value={usedMb}
      min={0}
      max={safeTotal}
      className={cn("inline-flex items-center gap-2 select-none", className)}
    >
      <svg
        width={px}
        height={px}
        viewBox={`0 0 ${px} ${px}`}
        aria-hidden="true"
        className="shrink-0 -rotate-90"
      >
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill={tone === "on-orange" ? "var(--color-te-white)" : "var(--color-paper-2)"}
          fillOpacity={tone === "on-orange" ? 0.25 : 1}
          stroke={tone === "on-orange" ? "var(--color-te-white)" : "var(--color-te-ink)"}
          strokeOpacity={tone === "on-orange" ? 0.45 : 0.25}
          strokeWidth={2.5}
        />
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="none"
          stroke={
            isDanger
              ? "var(--color-te-red)"
              : tone === "on-orange"
                ? "var(--color-te-white)"
                : "var(--color-te-orange)"
          }
          strokeWidth={2.5}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="butt"
        />
      </svg>

      <div className="flex items-baseline gap-1.5">
        {label ? (
          <MeterLabel
            className={cn(
              "font-mono text-[10px] font-semibold uppercase tracking-[0.06em]",
              tone === "on-orange" ? "text-te-white/85" : "text-te-ink-2",
            )}
          >
            {label}
          </MeterLabel>
        ) : null}
        <MeterValue
          className={cn(
            "font-num text-[11px] font-bold tabular-nums",
            tone === "on-orange" ? "text-te-white" : isDanger ? "text-te-red" : "text-te-ink",
          )}
        >
          {`${usedMb.toFixed(1)} / ${totalMb.toFixed(0)} MB`}
        </MeterValue>
      </div>
    </MeterPrimitive>
  );
}
