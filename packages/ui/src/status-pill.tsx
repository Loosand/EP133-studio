"use client";

import type * as React from "react";
import { cn } from "./cn";
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "./popover";

export type StatusPillTone = "neutral" | "good" | "warn" | "orange" | "danger";

const TONE_CLASS: Record<StatusPillTone, string> = {
  neutral: "border-te-ink/18 bg-paper-2 text-te-ink-2",
  good: "border-good/40 bg-good/10 text-te-ink",
  warn: "border-warn/50 bg-warn/15 text-te-ink",
  orange: "border-te-orange/45 bg-te-orange-soft/45 text-te-ink",
  danger: "border-te-red/45 bg-te-red/10 text-te-red",
};

const DOT_CLASS: Record<StatusPillTone, string> = {
  neutral: "bg-te-muted",
  good: "bg-good",
  warn: "bg-warn",
  orange: "bg-te-orange",
  danger: "bg-te-red",
};

export interface StatusPillProps {
  tone?: StatusPillTone;
  label: React.ReactNode;
  count?: number;
  title?: string;
  details?: React.ReactNode;
  className?: string;
}

export function StatusPill({ tone = "neutral", label, count, title, details, className }: StatusPillProps) {
  const badge = (
    <span className="inline-flex items-center gap-1.5">
      <span className={cn("size-1.5 shrink-0 rounded-full", DOT_CLASS[tone])} aria-hidden="true" />
      <span className="truncate font-mono text-[11px] font-medium">{label}</span>
      {count !== undefined ? (
        <span className="rounded-[2px] bg-te-ink/10 px-1 font-num text-[10px] font-bold">{count}</span>
      ) : null}
    </span>
  );

  const pillCls = cn(
    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs",
    TONE_CLASS[tone],
    className,
  );

  if (!details) {
    return (
      <div data-slot="status-pill" className={pillCls}>
        {badge}
      </div>
    );
  }

  return (
    <Popover>
      <PopoverTrigger
        data-slot="status-pill"
        className={cn(pillCls, "h-auto rounded-full shadow-none hover:border-te-ink/40")}
      >
        {badge}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80">
        {title ? <PopoverTitle>{title}</PopoverTitle> : null}
        <PopoverDescription className={title ? "mt-1.5" : undefined}>{details}</PopoverDescription>
      </PopoverContent>
    </Popover>
  );
}
