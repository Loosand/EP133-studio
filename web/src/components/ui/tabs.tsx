import {
  TabsIndicator as TabsIndicatorPrimitive,
  TabsList as TabsListPrimitive,
  TabsPanel as TabsPanelPrimitive,
  Tabs as TabsPrimitive,
  TabsTab as TabsTabPrimitive,
} from "@ui-sdk/react/tabs";
import type * as React from "react";
import { cn } from "@/lib/cn";

export function Tabs({ className, ...props }: React.ComponentProps<typeof TabsPrimitive>) {
  return (
    <TabsPrimitive
      data-slot="tabs"
      className={(state) =>
        cn("flex flex-col", typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}

export function TabsList({ className, ...props }: React.ComponentProps<typeof TabsListPrimitive>) {
  return (
    <TabsListPrimitive
      data-slot="tabs-list"
      className={(state) =>
        cn(
          "relative inline-flex items-center gap-1 rounded-[3px] border-[1.5px] border-te-ink bg-paper-2 p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function TabsTab({ className, ...props }: React.ComponentProps<typeof TabsTabPrimitive>) {
  return (
    <TabsTabPrimitive
      data-slot="tabs-tab"
      className={(state) =>
        cn(
          "relative z-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none rounded-[2px] px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-te-ink-2 transition-colors duration-100 cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-te-orange focus-visible:outline-offset-2 hover:text-te-ink disabled:opacity-45 disabled:pointer-events-none data-[selected]:text-paper",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function TabsIndicator({ className, ...props }: React.ComponentProps<typeof TabsIndicatorPrimitive>) {
  return (
    <TabsIndicatorPrimitive
      data-slot="tabs-indicator"
      className={(state) =>
        cn(
          "pointer-events-none absolute top-[var(--active-tab-top)] left-[var(--active-tab-left)] h-[var(--active-tab-height)] w-[var(--active-tab-width)] rounded-[2px] bg-te-ink transition-[top,left,width,height] duration-150 ease-out not-data-[visible]:opacity-0 data-[activation-direction=none]:transition-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function TabsPanel({ className, ...props }: React.ComponentProps<typeof TabsPanelPrimitive>) {
  return (
    <TabsPanelPrimitive
      data-slot="tabs-panel"
      className={(state) =>
        cn(
          "outline-none focus-visible:outline-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}
