"use client";

import {
  ScrollAreaContent as ScrollAreaContentPrimitive,
  ScrollAreaCorner as ScrollAreaCornerPrimitive,
  ScrollArea as ScrollAreaPrimitive,
  ScrollAreaScrollbar as ScrollAreaScrollbarPrimitive,
  ScrollAreaThumb as ScrollAreaThumbPrimitive,
  ScrollAreaViewport as ScrollAreaViewportPrimitive,
} from "@ui-sdk/react/scroll-area";
import type * as React from "react";
import { cn } from "./cn";

export function ScrollArea({ className, ...props }: React.ComponentProps<typeof ScrollAreaPrimitive>) {
  return (
    <ScrollAreaPrimitive
      data-slot="scroll-area"
      className={(state) =>
        cn("relative overflow-hidden", typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}

export function ScrollAreaViewport({
  className,
  ...props
}: React.ComponentProps<typeof ScrollAreaViewportPrimitive>) {
  return (
    <ScrollAreaViewportPrimitive
      data-slot="scroll-area-viewport"
      className={(state) =>
        cn("size-full outline-none", typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}

export function ScrollAreaContent({
  className,
  ...props
}: React.ComponentProps<typeof ScrollAreaContentPrimitive>) {
  return (
    <ScrollAreaContentPrimitive
      data-slot="scroll-area-content"
      className={(state) => cn("min-w-full", typeof className === "function" ? className(state) : className)}
      {...props}
    />
  );
}

export function ScrollAreaScrollbar({
  className,
  orientation = "vertical",
  ...props
}: React.ComponentProps<typeof ScrollAreaScrollbarPrimitive>) {
  return (
    <ScrollAreaScrollbarPrimitive
      data-slot="scroll-area-scrollbar"
      orientation={orientation}
      className={(state) =>
        cn(
          "flex touch-none select-none p-0.5 transition-opacity",
          orientation === "vertical" ? "w-2 flex-col" : "h-2 flex-row",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function ScrollAreaThumb({
  className,
  ...props
}: React.ComponentProps<typeof ScrollAreaThumbPrimitive>) {
  return (
    <ScrollAreaThumbPrimitive
      data-slot="scroll-area-thumb"
      className={(state) =>
        cn(
          "relative flex-1 rounded-full bg-te-ink/25 hover:bg-te-ink/45",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export const ScrollAreaCorner = ScrollAreaCornerPrimitive;
