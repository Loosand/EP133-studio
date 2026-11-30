"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { RotateCcwIcon, RotateCwIcon } from "lucide-react";
import type * as React from "react";
import { cn } from "./cn";

export const keycapVariants = cva(
  "relative inline-flex flex-col items-center justify-center rounded-sm border border-te-ink font-mono font-bold uppercase tracking-[0.05em] select-none transition-transform duration-100",
  {
    variants: {
      tone: {
        chassis: "bg-te-chassis text-te-ink shadow-te-key",
        grey: "bg-te-grey text-te-white shadow-te-key",
        ink: "bg-te-ink text-te-white shadow-te-key",
        orange: "bg-te-orange text-te-white shadow-te-key",
        white: "bg-te-white text-te-ink shadow-te-key",
      },
      size: {
        sm: "min-w-7 h-7 px-1.5 text-[10px]",
        md: "min-w-9 h-9 px-2 text-[11px]",
      },
    },
    defaultVariants: {
      tone: "chassis",
      size: "sm",
    },
  },
);

export type KeycapBadgeProps = VariantProps<typeof keycapVariants> & {
  label: React.ReactNode;
  sublabel?: React.ReactNode;
  active?: boolean;
  gesture?: "hold" | "tap" | "double-tap";
  onClick?: () => void;
  className?: string;
};

const GESTURE_TAG: Record<NonNullable<KeycapBadgeProps["gesture"]>, string> = {
  hold: "HOLD",
  tap: "TAP",
  "double-tap": "2×TAP",
};

export function KeycapBadge({
  label,
  sublabel,
  tone,
  size,
  active = false,
  gesture,
  onClick,
  className,
}: KeycapBadgeProps) {
  const content = (
    <span
      data-slot="keycap-badge"
      className={cn(
        keycapVariants({ tone, size }),
        active && "translate-y-0.5 shadow-none ring-2 ring-te-orange",
        onClick && "cursor-pointer active:translate-y-0.5 active:shadow-none",
        className,
      )}
    >
      {gesture ? (
        <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-xs border border-te-ink bg-te-orange px-1 font-mono text-[8px] leading-tight font-bold text-te-white">
          {GESTURE_TAG[gesture]}
        </span>
      ) : null}
      <span className="leading-none">{label}</span>
      {sublabel ? (
        <span className="mt-0.5 font-mono text-[8px] leading-none opacity-75">{sublabel}</span>
      ) : null}
    </span>
  );

  if (!onClick) return content;

  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-te-orange/40"
    >
      {content}
    </button>
  );
}

export type ComboStep =
  | ({
      type: "key";
    } & KeycapBadgeProps)
  | {
      type: "op";
      symbol: "+" | "→";
    }
  | {
      type: "knob";
      label: "X" | "Y" | "VOL";
      direction?: "cw" | "ccw" | "both";
    };

export interface ComboDiagramProps {
  steps: readonly ComboStep[];
  caption?: React.ReactNode;
  className?: string;
}

export function ComboDiagram({ steps, caption, className }: ComboDiagramProps) {
  const hasGesture = steps.some((step) => step.type === "key" && Boolean(step.gesture));

  return (
    <div data-slot="combo-diagram" className={cn("inline-flex flex-col gap-1.5", className)}>
      <div className={cn("flex flex-wrap items-center gap-1.5", hasGesture && "pt-2.5")}>
        {steps.map((step, idx) => {
          if (step.type === "op") {
            return (
              <span
                key={idx}
                aria-hidden="true"
                className="font-mono text-xs font-bold text-te-ink-2 select-none"
              >
                {step.symbol}
              </span>
            );
          }

          if (step.type === "knob") {
            return (
              <span
                key={idx}
                className="inline-flex items-center gap-1 rounded-full border border-te-ink bg-te-white px-2 py-1 font-mono text-[10px] font-bold text-te-ink shadow-te-key"
              >
                {step.direction === "ccw" ? (
                  <RotateCcwIcon className="size-3 text-te-orange" aria-hidden="true" />
                ) : (
                  <RotateCwIcon className="size-3 text-te-orange" aria-hidden="true" />
                )}
                <span>{step.label}</span>
              </span>
            );
          }

          const { type: _type, ...keyProps } = step;
          return <KeycapBadge key={idx} {...keyProps} />;
        })}
      </div>
      {caption ? (
        <p className="font-sans text-[11px] leading-snug text-te-ink-2">{caption}</p>
      ) : null}
    </div>
  );
}
