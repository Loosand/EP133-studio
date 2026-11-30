"use client";

import type * as React from "react";
import { Button } from "./button";
import { cn } from "./cn";

export interface CommandTapeEntry {
  id: string;
  tool: string;
  summary: string;
  timestamp: string;
  status: "running" | "done" | "undone" | "error";
  canAudition?: boolean;
  canLocate?: boolean;
  canUndo?: boolean;
}

export interface CommandTapeProps {
  entries: readonly CommandTapeEntry[];
  onAudition?: (id: string) => void;
  onLocate?: (id: string) => void;
  onUndo?: (id: string) => void;
  emptyLabel?: React.ReactNode;
  labels?: {
    audition?: string;
    locate?: string;
    undo?: string;
    undone?: string;
  };
  className?: string;
}

const STATUS_DOT: Record<CommandTapeEntry["status"], string> = {
  running: "bg-te-screen-orange animate-pulse motion-reduce:animate-none",
  done: "bg-te-screen-text",
  undone: "bg-te-screen-text/30",
  error: "bg-te-red",
};

export function CommandTape({
  entries,
  onAudition,
  onLocate,
  onUndo,
  emptyLabel = "NO AGENT OPERATIONS",
  labels,
  className,
}: CommandTapeProps) {
  const auditionText = labels?.audition ?? "AUDITION";
  const locateText = labels?.locate ?? "LOCATE";
  const undoText = labels?.undo ?? "UNDO";
  const undoneText = labels?.undone ?? "UNDONE";

  return (
    <div
      data-slot="command-tape"
      className={cn(
        "flex flex-col overflow-hidden rounded-sm border border-te-ink bg-te-screen text-te-screen-text",
        className,
      )}
    >
      {entries.length === 0 ? (
        <div className="px-3 py-4 text-center font-mono text-[10px] tracking-[0.08em] text-te-screen-text/45 uppercase">
          {emptyLabel}
        </div>
      ) : (
        <ul className="divide-y divide-te-white/10">
          {entries.map((entry) => (
            <li
              key={entry.id}
              className={cn(
                "flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px]",
                entry.status === "undone" && "opacity-55",
              )}
            >
              <div className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn("size-1.5 shrink-0 rounded-full", STATUS_DOT[entry.status])}
                />
                <span className="shrink-0 font-num text-[10px] tabular-nums text-te-screen-text/50">
                  {entry.timestamp}
                </span>
                <span className="shrink-0 font-mono text-[10px] font-bold uppercase text-te-screen-orange">
                  {entry.tool}
                </span>
                <span className="truncate font-sans text-[11px] text-te-screen-text/90">
                  {entry.summary}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {entry.canAudition && onAudition ? (
                  <Button
                    variant="ghost-dark"
                    size="xs"
                    onClick={() => onAudition(entry.id)}
                  >
                    {auditionText}
                  </Button>
                ) : null}
                {entry.canLocate && onLocate ? (
                  <Button
                    variant="ghost-dark"
                    size="xs"
                    onClick={() => onLocate(entry.id)}
                  >
                    {locateText}
                  </Button>
                ) : null}
                {entry.status === "undone" ? (
                  <span className="px-1.5 font-mono text-[9.5px] uppercase text-te-screen-text/45">
                    {undoneText}
                  </span>
                ) : entry.canUndo && onUndo ? (
                  <Button
                    variant="ghost-dark"
                    size="xs"
                    onClick={() => onUndo(entry.id)}
                  >
                    {undoText}
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
