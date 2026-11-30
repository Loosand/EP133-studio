"use client";

import * as React from "react";
import { cn } from "./cn";
import { InkWave } from "./ink-wave";

export interface ClipMiniStep {
  lane: number;
  step: number;
  length?: number;
  accent?: boolean;
}

export interface ClipCurvePoint {
  x: number;
  y: number;
}

interface ClipCapsuleBaseProps {
  label: string;
  selected?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
  className?: string;
}

export type ClipCapsuleProps =
  | (ClipCapsuleBaseProps & {
      kind: "midi-grid";
      lanes?: number;
      totalSteps?: number;
      steps?: readonly ClipMiniStep[];
    })
  | (ClipCapsuleBaseProps & {
      kind: "ink-wave";
      peaks: readonly number[];
      stereo?: boolean;
      progress?: number;
    })
  | (ClipCapsuleBaseProps & {
      kind: "automation-curve";
      points: readonly ClipCurvePoint[];
      onPointChange?: (index: number, nextY: number) => void;
    });

function buildSmoothCurvePath(
  points: readonly ClipCurvePoint[],
  width: number,
  height: number,
  padX: number,
  padY: number,
): { d: string; coords: Array<{ x: number; y: number; value: number }> } {
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;
  const coords = points.map((p) => ({
    x: padX + Math.min(1, Math.max(0, p.x)) * usableW,
    y: padY + (1 - Math.min(1, Math.max(0, p.y))) * usableH,
    value: Math.round(Math.min(1, Math.max(0, p.y)) * 100),
  }));

  const first = coords[0];
  if (!first) return { d: "", coords };
  if (coords.length === 1) {
    return { d: `M ${padX} ${first.y} L ${width - padX} ${first.y}`, coords };
  }

  let d = `M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    if (!p0 || !p1) continue;
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    d += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  return { d, coords };
}

export function ClipCapsule(props: ClipCapsuleProps) {
  const { label, selected = false, onClick, onDoubleClick, className } = props;
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);
  const [dragIdx, setDragIdx] = React.useState<number | null>(null);
  const svgRef = React.useRef<SVGSVGElement | null>(null);

  const svgWidth = 220;
  const svgHeight = 30;
  const padX = 8;
  const padY = 5;

  const activePointIdx = dragIdx ?? hoverIdx;

  const handleCurvePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    if (props.kind !== "automation-curve" || dragIdx === null || !props.onPointChange) return;
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relY = (event.clientY - rect.top - padY) / Math.max(1, rect.height - padY * 2);
    const nextY = Number((1 - Math.min(1, Math.max(0, relY))).toFixed(2));
    props.onPointChange(dragIdx, nextY);
  };

  return (
    <div
      data-slot="clip-capsule"
      role={onClick || onDoubleClick ? "button" : undefined}
      tabIndex={onClick || onDoubleClick ? 0 : undefined}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onKeyDown={(event) => {
        if ((event.key === "Enter" || event.key === " ") && onClick) {
          event.preventDefault();
          onClick();
        }
      }}
      className={cn(
        "flex w-full flex-col gap-1 rounded-md border bg-paper-2 px-2 py-1 select-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-te-orange/35",
        selected
          ? "border-te-orange ring-1 ring-te-orange"
          : "border-te-ink hover:bg-te-plate",
        onClick || onDoubleClick ? "cursor-pointer" : "cursor-default",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate font-mono text-[9.5px] font-bold uppercase tracking-[0.06em] text-te-ink">
          {label}
        </span>
        {props.kind === "automation-curve" && activePointIdx !== null && props.points[activePointIdx] ? (
          <span className="font-num text-[9.5px] font-bold tabular-nums text-te-orange">
            {Math.round(props.points[activePointIdx].y * 100)}
          </span>
        ) : null}
      </div>

      {props.kind === "midi-grid" ? (
        <div
          className="grid gap-0.5 rounded-xs border border-line bg-te-white p-1"
          style={{
            gridTemplateRows: `repeat(${Math.max(2, props.lanes ?? 3)}, minmax(4px, 1fr))`,
            gridTemplateColumns: `repeat(${Math.max(4, props.totalSteps ?? 16)}, minmax(0, 1fr))`,
          }}
        >
          {(props.steps ?? []).map((step, idx) => (
            <span
              key={idx}
              style={{
                gridRowStart: Math.min(Math.max(1, step.lane + 1), props.lanes ?? 3),
                gridColumn: `${Math.max(1, step.step + 1)} / span ${Math.max(1, step.length ?? 1)}`,
              }}
              className={cn(
                "h-1.5 rounded-xs",
                step.accent ? "bg-te-orange" : "bg-te-ink",
              )}
            />
          ))}
        </div>
      ) : null}

      {props.kind === "ink-wave" ? (
        <InkWave
          peaks={props.peaks}
          stereo={props.stereo}
          progress={props.progress}
          height={props.stereo ? 36 : 26}
        />
      ) : null}

      {props.kind === "automation-curve" ? (() => {
        const { d, coords } = buildSmoothCurvePath(props.points, svgWidth, svgHeight, padX, padY);
        const midY = svgHeight / 2;

        return (
          <svg
            ref={svgRef}
            width="100%"
            height={svgHeight}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            preserveAspectRatio="none"
            className="block touch-none overflow-visible"
            onPointerMove={handleCurvePointerMove}
            onPointerUp={() => setDragIdx(null)}
            onPointerCancel={() => setDragIdx(null)}
          >
            <line
              x1={padX}
              y1={midY}
              x2={svgWidth - padX}
              y2={midY}
              stroke="var(--color-te-line-soft)"
              strokeWidth={1}
            />
            {d ? (
              <path
                d={d}
                fill="none"
                stroke="var(--color-te-ink)"
                strokeWidth={1.25}
                strokeLinecap="round"
              />
            ) : null}
            {coords.map((pt, idx) => {
              const isActive = activePointIdx === idx;
              return (
                <circle
                  key={idx}
                  cx={pt.x}
                  cy={pt.y}
                  r={2.5}
                  fill="var(--color-te-white)"
                  stroke={isActive ? "var(--color-te-orange)" : "var(--color-te-ink)"}
                  strokeWidth={1.25}
                  className={props.onPointChange ? "cursor-ns-resize" : "cursor-default"}
                  onPointerEnter={() => setHoverIdx(idx)}
                  onPointerLeave={() => setHoverIdx((curr) => (curr === idx ? null : curr))}
                  onPointerDown={(event) => {
                    if (!props.onPointChange) return;
                    event.stopPropagation();
                    (event.currentTarget as Element).setPointerCapture(event.pointerId);
                    setDragIdx(idx);
                  }}
                  onPointerUp={(event) => {
                    if (dragIdx === idx) {
                      (event.currentTarget as Element).releasePointerCapture(event.pointerId);
                      setDragIdx(null);
                    }
                  }}
                />
              );
            })}
          </svg>
        );
      })() : null}
    </div>
  );
}
