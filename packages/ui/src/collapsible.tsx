"use client";

import {
  CollapsiblePanel as CollapsiblePanelPrimitive,
  Collapsible as CollapsiblePrimitive,
  CollapsibleTrigger as CollapsibleTriggerPrimitive,
} from "@ui-sdk/react/collapsible";
import type * as React from "react";
import { cn } from "./cn";

export function Collapsible({ className, ...props }: React.ComponentProps<typeof CollapsiblePrimitive>) {
  return (
    <CollapsiblePrimitive
      data-slot="collapsible"
      className={(state) => cn(typeof className === "function" ? className(state) : className)}
      {...props}
    />
  );
}

export function CollapsibleTrigger({
  className,
  ...props
}: React.ComponentProps<typeof CollapsibleTriggerPrimitive>) {
  return (
    <CollapsibleTriggerPrimitive
      data-slot="collapsible-trigger"
      className={(state) =>
        cn(
          "inline-flex items-center gap-1.5 rounded-sm font-mono text-xs font-semibold text-te-ink cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-te-orange/35",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function CollapsiblePanel({
  className,
  ...props
}: React.ComponentProps<typeof CollapsiblePanelPrimitive>) {
  return (
    <CollapsiblePanelPrimitive
      data-slot="collapsible-panel"
      className={(state) => cn(typeof className === "function" ? className(state) : className)}
      {...props}
    />
  );
}
