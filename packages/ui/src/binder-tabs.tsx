"use client";

import { TabsList, Tabs as TabsPrimitive, TabsTab } from "@ui-sdk/react/tabs";
import * as React from "react";
import { cn } from "./cn";

export interface BinderTabItem {
  value: string;
  label: string;
  range?: string;
  count?: number;
  dark?: boolean;
}

export interface BinderTabsProps {
  value: string;
  onValueChange: (value: string) => void;
  items: readonly BinderTabItem[];
  onDropOnTab?: (tabValue: string, event: React.DragEvent) => void;
  className?: string;
}

export function BinderTabs({
  value,
  onValueChange,
  items,
  onDropOnTab,
  className,
}: BinderTabsProps) {
  const [dragOverTab, setDragOverTab] = React.useState<string | null>(null);

  return (
    <TabsPrimitive
      data-slot="binder-tabs"
      orientation="vertical"
      value={value}
      onValueChange={(next) => {
        if (next !== null) onValueChange(next);
      }}
      className={cn("flex flex-col", className)}
    >
      <TabsList className="flex flex-col items-start gap-1">
        {items.map((item) => {
          const isDropHover = dragOverTab === item.value;
          return (
            <div key={item.value} className="flex items-center gap-1.5">
              <TabsTab
                value={item.value}
                onDragOver={
                  onDropOnTab
                    ? (event) => {
                        event.preventDefault();
                        setDragOverTab(item.value);
                      }
                    : undefined
                }
                onDragLeave={
                  onDropOnTab
                    ? () => setDragOverTab((curr) => (curr === item.value ? null : curr))
                    : undefined
                }
                onDrop={
                  onDropOnTab
                    ? (event) => {
                        event.preventDefault();
                        setDragOverTab(null);
                        onDropOnTab(item.value, event);
                      }
                    : undefined
                }
                className={cn(
                  "group relative inline-flex h-6 min-w-14 items-center justify-start gap-1.5 rounded-r-xs border border-l-0 border-te-ink px-2 font-mono text-[10px] font-bold uppercase tracking-[0.06em] transition-transform cursor-pointer outline-none select-none focus-visible:ring-2 focus-visible:ring-te-orange/40",
                  item.dark
                    ? "bg-te-ink text-te-white data-[selected]:translate-x-0.5"
                    : "bg-te-plate text-te-ink-2 hover:bg-te-white hover:text-te-ink data-[selected]:translate-x-0.5 data-[selected]:bg-te-white data-[selected]:text-te-ink",
                  isDropHover && "ring-2 ring-te-orange bg-te-orange-soft/60",
                )}
              >
                <span
                  aria-hidden="true"
                  className="size-1.5 shrink-0 rounded-full bg-transparent group-data-[selected]:bg-te-orange"
                />
                <span>{item.label}</span>
              </TabsTab>

              {item.range ? (
                <span className="font-num text-[9.5px] font-semibold tabular-nums text-te-ink-2">
                  {item.range}
                </span>
              ) : item.count !== undefined ? (
                <span className="font-num text-[9.5px] font-semibold tabular-nums text-te-ink-2">
                  {item.count}
                </span>
              ) : null}
            </div>
          );
        })}
      </TabsList>
    </TabsPrimitive>
  );
}
