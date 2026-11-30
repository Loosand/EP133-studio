"use client";

import { CheckIcon } from "lucide-react";
import { cn } from "./cn";

export interface CoachRingProps {
  stepNumber: number;
  xPercent: number;
  yPercent: number;
  label?: string;
  active?: boolean;
  completed?: boolean;
  onClick?: () => void;
  className?: string;
}

export function CoachRing({
  stepNumber,
  xPercent,
  yPercent,
  label,
  active = false,
  completed = false,
  onClick,
  className,
}: CoachRingProps) {
  return (
    <button
      type="button"
      data-slot="coach-ring"
      aria-label={label ?? `Step ${stepNumber}`}
      title={label}
      onClick={onClick}
      style={{
        left: `${xPercent}%`,
        top: `${yPercent}%`,
      }}
      className={cn(
        "group absolute z-20 -translate-x-1/2 -translate-y-1/2 inline-flex size-6 items-center justify-center rounded-full border-2 font-num text-[11px] font-bold tabular-nums transition-transform outline-none select-none cursor-pointer focus-visible:ring-2 focus-visible:ring-te-orange/50",
        completed
          ? "border-te-ink bg-good text-te-white"
          : active
            ? "border-te-ink bg-te-orange text-te-white shadow-te-key scale-105"
            : "border-te-ink bg-te-white text-te-ink hover:bg-te-orange-soft",
        className,
      )}
    >
      {active && !completed ? (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1.5 rounded-full border border-te-orange animate-ping opacity-60 motion-reduce:animate-none"
        />
      ) : null}
      {completed ? (
        <CheckIcon className="size-3.5" aria-hidden="true" />
      ) : (
        <span>{stepNumber}</span>
      )}
    </button>
  );
}
