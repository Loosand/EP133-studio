"use client";

import type * as React from "react";
import { cn } from "./cn";

export interface RulerScene {
  id: string;
  label: string;
  bars: number;
  repeats?: number;
  active?: boolean;
}

export interface RulerBarProps {
  scenes: readonly RulerScene[];
  beatsPerBar?: number;
  onSelectScene?: (id: string) => void;
  playheadRatio?: number;
  playheadRef?: React.RefObject<HTMLDivElement | null>;
  cornerContent?: React.ReactNode;
  cornerWidthClassName?: string;
  className?: string;
}

export function RulerBar({
  scenes,
  beatsPerBar = 4,
  onSelectScene,
  playheadRatio,
  playheadRef,
  cornerContent,
  cornerWidthClassName = "w-24",
  className,
}: RulerBarProps) {
  const totalBars = scenes.reduce(
    (sum, scene) => sum + Math.max(1, scene.bars) * Math.max(1, scene.repeats ?? 1),
    0,
  );
  const showPlayhead = playheadRef !== undefined || playheadRatio !== undefined;
  const clampedRatio =
    playheadRatio !== undefined ? Math.min(1, Math.max(0, playheadRatio)) : 0;

  return (
    <div
      data-slot="ruler-bar"
      className={cn(
        "relative flex w-full overflow-hidden rounded-t-sm border border-te-ink bg-te-plate select-none",
        className,
      )}
    >
      {cornerContent !== undefined ? (
        <div
          className={cn(
            "flex shrink-0 items-center justify-center border-r border-te-ink bg-te-plate px-2 py-1",
            cornerWidthClassName,
          )}
        >
          {cornerContent}
        </div>
      ) : null}

      <div className="relative flex min-w-0 flex-1">
        {scenes.map((scene, sceneIdx) => {
          const spanBars = Math.max(1, scene.bars) * Math.max(1, scene.repeats ?? 1);
          const displayBars = Math.max(1, scene.bars);

          return (
            <div
              key={scene.id}
              style={{ flexGrow: spanBars, flexBasis: 0 }}
              className={cn(
                "flex min-w-0 flex-col",
                sceneIdx > 0 && "border-l border-te-ink",
              )}
            >
              <button
                type="button"
                onClick={() => onSelectScene?.(scene.id)}
                disabled={!onSelectScene}
                className={cn(
                  "flex h-6 w-full items-center justify-between gap-1 border-b border-te-ink px-2 text-left font-mono text-[10px] font-bold uppercase tracking-[0.06em] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-te-orange/45",
                  scene.active
                    ? "bg-te-orange text-te-white"
                    : "bg-te-plate text-te-ink hover:bg-te-white",
                  onSelectScene ? "cursor-pointer" : "cursor-default",
                )}
              >
                <span className="truncate">{scene.label}</span>
                {(scene.repeats ?? 1) > 1 ? (
                  <span
                    className={cn(
                      "shrink-0 rounded-xs px-1 font-num text-[9.5px] font-bold tabular-nums",
                      scene.active
                        ? "bg-te-ink/20 text-te-white"
                        : "bg-paper-2 text-te-ink-2",
                    )}
                  >
                    ×{scene.repeats}
                  </span>
                ) : null}
              </button>

              <div className="flex h-5 w-full bg-te-white">
                {Array.from({ length: displayBars }, (_, barIdx) => (
                  <div
                    key={barIdx}
                    className={cn(
                      "relative flex flex-1 items-end justify-between",
                      barIdx > 0 && "border-l border-te-ink",
                    )}
                  >
                    <span className="absolute top-0.5 left-1 font-num text-[9px] leading-none font-bold tabular-nums text-te-ink-2">
                      {barIdx + 1}
                    </span>
                    <div className="flex h-2.5 w-full items-end justify-between px-0.5">
                      {Array.from({ length: beatsPerBar * 2 }, (_, subIdx) => (
                        <span
                          key={subIdx}
                          className={cn(
                            "w-px",
                            subIdx === 0
                              ? "h-0"
                              : subIdx % 2 === 0
                                ? "h-2 bg-te-grey"
                                : "h-1 bg-te-line-soft",
                          )}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        {showPlayhead && totalBars > 0 ? (
          <div
            ref={playheadRef}
            aria-hidden="true"
            style={
              playheadRatio !== undefined
                ? { left: `${clampedRatio * 100}%` }
                : undefined
            }
            className="pointer-events-none absolute inset-y-0 z-10 -translate-x-1/2"
          >
            <div className="mx-auto size-0 border-x-4 border-t-[5px] border-x-transparent border-t-te-orange" />
            <div className="mx-auto h-full w-0.5 bg-te-orange" />
          </div>
        ) : null}
      </div>
    </div>
  );
}
