"use client";

import {
  TabsIndicator as TabsIndicatorPrimitive,
  TabsList as TabsListPrimitive,
  TabsPanel as TabsPanelPrimitive,
  Tabs as TabsPrimitive,
  TabsTab as TabsTabPrimitive,
} from "@ui-sdk/react/tabs";
import type * as React from "react";
import { createContext, useContext } from "react";
import { cn } from "./cn";

type TabsVariant = "indicator" | "underline" | "pill";

const TabsVariantContext = createContext<TabsVariant>("indicator");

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

export type TabsListProps = React.ComponentProps<typeof TabsListPrimitive> & {
  variant?: TabsVariant;
};

export function TabsList({ className, variant = "indicator", ...props }: TabsListProps) {
  return (
    <TabsVariantContext.Provider value={variant}>
      <TabsListPrimitive
        data-slot="tabs-list"
        className={(state) =>
          cn(
            variant === "indicator"
              ? "relative inline-flex items-center gap-1 rounded-md border border-line bg-paper-2 p-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]"
              : variant === "pill"
                ? "relative inline-flex items-center gap-0.5 rounded-md border border-line-subtle bg-paper-2 p-0.5"
                : "relative flex items-center gap-4",
            typeof className === "function" ? className(state) : className,
          )
        }
        {...props}
      />
    </TabsVariantContext.Provider>
  );
}

export type TabsTabProps = React.ComponentProps<typeof TabsTabPrimitive> & {
  variant?: TabsVariant;
  accent?: "ink" | "orange";
};

export function TabsTab({ className, variant, accent = "ink", ...props }: TabsTabProps) {
  const ctxVariant = useContext(TabsVariantContext);
  const resolved = variant ?? ctxVariant;

  return (
    <TabsTabPrimitive
      data-slot="tabs-tab"
      className={(state) =>
        cn(
          "relative z-1 inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none font-mono text-[11px] transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-te-orange/35 disabled:opacity-45 disabled:pointer-events-none",
          resolved === "indicator"
            ? "h-6 rounded-sm px-2.5 font-semibold uppercase tracking-[0.06em] text-te-ink-2 duration-100 hover:text-te-ink data-[selected]:text-paper"
            : resolved === "pill"
              ? "h-6 rounded-sm px-2.5 font-bold text-te-ink-2 hover:text-te-ink data-[selected]:bg-te-ink data-[selected]:text-paper"
              : cn(
                  "-mb-px border-b-2 border-transparent py-2 font-medium text-te-muted hover:text-te-ink data-[selected]:font-bold data-[selected]:text-te-ink",
                  accent === "orange" ? "data-[selected]:border-te-orange" : "data-[selected]:border-te-ink",
                ),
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
          "pointer-events-none absolute top-[var(--active-tab-top)] left-[var(--active-tab-left)] h-[var(--active-tab-height)] w-[var(--active-tab-width)] rounded-sm bg-te-ink transition-[top,left,width,height] duration-150 ease-out not-data-[visible]:opacity-0 data-[activation-direction=none]:transition-none",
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
