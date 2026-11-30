"use client";

import * as React from "react";
import { cn } from "./cn";

export interface KnobProps {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: number;
  label?: React.ReactNode;
  displayValue?: React.ReactNode;
  accent?: "orange" | "ink";
  cap?: "white" | "orange" | "ink";
  labelPlacement?: "top" | "bottom";
  size?: "sm" | "md";
  disabled?: boolean;
  "aria-label"?: string;
  className?: string;
}

function clampAndStep(raw: number, min: number, max: number, step: number): number {
  const clamped = Math.min(max, Math.max(min, raw));
  if (step <= 0) return clamped;
  const decimals = (step.toString().split(".")[1] ?? "").length;
  const snapped = Math.round((clamped - min) / step) * step + min;
  return Number(Math.min(max, Math.max(min, snapped)).toFixed(decimals));
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = Math.abs(endAngle - startAngle) <= 180 ? "0" : "1";
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

export function Knob({
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  defaultValue,
  label,
  displayValue,
  accent = "orange",
  cap = "white",
  labelPlacement = "top",
  size = "md",
  disabled = false,
  "aria-label": ariaLabel,
  className,
}: KnobProps) {
  const dragRef = React.useRef<{ startY: number; startValue: number } | null>(null);
  const span = max - min || 1;
  const ratio = Math.min(1, Math.max(0, (value - min) / span));
  const angle = -135 + ratio * 270;

  const boxSize = size === "sm" ? 40 : 48;
  const cx = boxSize / 2;
  const cy = boxSize / 2;
  const arcR = size === "sm" ? 16 : 20;
  const capR = size === "sm" ? 11 : 13.5;

  const commit = React.useCallback(
    (next: number, fine: boolean) => {
      const effectiveStep = fine ? step / 10 : step;
      onValueChange(clampAndStep(next, min, max, effectiveStep));
    },
    [max, min, onValueChange, step],
  );

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus();
    dragRef.current = { startY: event.clientY, startValue: value };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || disabled) return;
    const dy = drag.startY - event.clientY;
    const sensitivity = event.shiftKey ? 450 : 140;
    const next = drag.startValue + (dy / sensitivity) * span;
    commit(next, event.shiftKey);
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      dragRef.current = null;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    }
  };

  const onWheel = (event: React.WheelEvent<HTMLDivElement>) => {
    if (disabled) return;
    event.preventDefault();
    const delta = event.deltaY < 0 ? 1 : -1;
    const mult = event.shiftKey ? 0.1 : 1;
    commit(value + delta * step * mult, event.shiftKey);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const mult = event.shiftKey ? 10 : 1;
    if (event.key === "ArrowUp" || event.key === "ArrowRight") {
      event.preventDefault();
      commit(value + step * mult, false);
    } else if (event.key === "ArrowDown" || event.key === "ArrowLeft") {
      event.preventDefault();
      commit(value - step * mult, false);
    } else if (event.key === "Home") {
      event.preventDefault();
      onValueChange(min);
    } else if (event.key === "End") {
      event.preventDefault();
      onValueChange(max);
    }
  };

  const onDoubleClick = () => {
    if (disabled || defaultValue === undefined) return;
    onValueChange(clampAndStep(defaultValue, min, max, step));
  };

  const strokeColor = accent === "ink" ? "var(--color-te-ink)" : "var(--color-te-orange)";
  const capFill =
    cap === "orange"
      ? "var(--color-te-orange)"
      : cap === "ink"
        ? "var(--color-te-ink)"
        : "var(--color-te-white)";
  const capStroke = "var(--color-te-ink)";
  const pointerStroke = cap === "white" ? strokeColor : "var(--color-te-white)";
  const trackPath = describeArc(cx, cy, arcR, -135, 135);
  const activePath = ratio > 0.005 ? describeArc(cx, cy, arcR, -135, angle) : null;

  const labelEl = label ? (
    <span className="whitespace-nowrap text-center font-mono text-[10px] leading-tight font-semibold uppercase tracking-[0.04em] text-te-ink-2">
      {label}
    </span>
  ) : null;

  return (
    <div data-slot="knob" className={cn("inline-flex flex-col items-center gap-1 select-none", className)}>
      {labelPlacement === "top" ? labelEl : null}
      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={ariaLabel ?? (typeof label === "string" ? label : undefined)}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-disabled={disabled || undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        onKeyDown={onKeyDown}
        onDoubleClick={onDoubleClick}
        className={cn(
          "relative inline-flex items-center justify-center touch-none outline-none rounded-full focus-visible:ring-2 focus-visible:ring-te-orange/35",
          disabled ? "opacity-45 cursor-not-allowed" : "cursor-ns-resize",
        )}
        style={{ width: boxSize, height: boxSize }}
      >
        <svg width={boxSize} height={boxSize} viewBox={`0 0 ${boxSize} ${boxSize}`} aria-hidden="true">
          <path
            d={trackPath}
            fill="none"
            stroke="var(--color-line)"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          {activePath ? (
            <path d={activePath} fill="none" stroke={strokeColor} strokeWidth={2.5} strokeLinecap="round" />
          ) : null}
          <circle cx={cx} cy={cy} r={capR} fill={capFill} stroke={capStroke} strokeWidth={1.25} />
          <g transform={`rotate(${angle} ${cx} ${cy})`}>
            <line
              x1={cx}
              y1={cy - 3}
              x2={cx}
              y2={cy - capR + 2.5}
              stroke={pointerStroke}
              strokeWidth={2}
              strokeLinecap="round"
            />
          </g>
        </svg>
      </div>
      {labelPlacement === "bottom" ? labelEl : null}
      {displayValue !== undefined ? (
        <span className="font-num text-[10px] font-semibold tabular-nums text-te-ink">{displayValue}</span>
      ) : null}
    </div>
  );
}
