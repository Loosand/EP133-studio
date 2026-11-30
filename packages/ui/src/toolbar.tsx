"use client";

import {
  ToolbarButton as ToolbarButtonPrimitive,
  ToolbarGroup as ToolbarGroupPrimitive,
  ToolbarInput as ToolbarInputPrimitive,
  ToolbarLink as ToolbarLinkPrimitive,
  Toolbar as ToolbarPrimitive,
  ToolbarSeparator as ToolbarSeparatorPrimitive,
} from "@ui-sdk/react/toolbar";
import type * as React from "react";
import { buttonVariants } from "./button";
import { cn } from "./cn";

export function Toolbar({ className, ...props }: React.ComponentProps<typeof ToolbarPrimitive>) {
  return (
    <ToolbarPrimitive
      data-slot="toolbar"
      className={(state) =>
        cn(
          "inline-flex flex-wrap items-center gap-1 rounded-[5px] border border-te-ink/15 bg-paper p-0.5",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function ToolbarGroup({ className, ...props }: React.ComponentProps<typeof ToolbarGroupPrimitive>) {
  return (
    <ToolbarGroupPrimitive
      data-slot="toolbar-group"
      className={(state) =>
        cn("inline-flex items-center gap-1", typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}

export function ToolbarButton({ className, ...props }: React.ComponentProps<typeof ToolbarButtonPrimitive>) {
  return (
    <ToolbarButtonPrimitive
      data-slot="toolbar-button"
      className={(state) =>
        cn(
          buttonVariants({ variant: "default", size: "sm" }),
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export const ToolbarInput = ToolbarInputPrimitive;
export const ToolbarLink = ToolbarLinkPrimitive;

export function ToolbarSeparator({
  className,
  ...props
}: React.ComponentProps<typeof ToolbarSeparatorPrimitive>) {
  return (
    <ToolbarSeparatorPrimitive
      data-slot="toolbar-separator"
      className={(state) =>
        cn("mx-0.5 h-4 w-px bg-te-ink/15", typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}
