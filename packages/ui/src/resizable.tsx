"use client";

import {
  createResizableController,
  ResizableHandle as ResizableHandlePrimitive,
  ResizablePanel as ResizablePanelPrimitive,
  Resizable as ResizablePrimitive,
} from "@ui-sdk/react/resizable";
import type * as React from "react";
import { cn } from "./cn";

export { createResizableController };

export function Resizable({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof ResizablePrimitive>) {
  return (
    <ResizablePrimitive
      data-slot="resizable"
      orientation={orientation}
      className={(state) =>
        cn(
          "flex min-h-0 min-w-0 overflow-hidden",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function ResizablePanel({
  className,
  ...props
}: React.ComponentProps<typeof ResizablePanelPrimitive>) {
  return (
    <ResizablePanelPrimitive
      data-slot="resizable-panel"
      className={(state) =>
        cn("min-h-0 min-w-0 overflow-hidden", typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}

export function ResizableHandle({
  className,
  children,
  ...props
}: React.ComponentProps<typeof ResizableHandlePrimitive>) {
  return (
    <ResizableHandlePrimitive
      data-slot="resizable-handle"
      className={(state) =>
        cn(
          "group relative z-10 flex shrink-0 items-center justify-center bg-[#f4f2ec] outline-none select-none touch-none transition-colors hover:bg-te-orange/15 focus-visible:bg-te-orange/20 data-[dragging]:bg-te-orange/20",
          state.orientation === "vertical" ? "h-2 w-full cursor-row-resize" : "h-full w-2 cursor-col-resize",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    >
      {(state) =>
        typeof children === "function" ? (
          children(state)
        ) : children !== undefined ? (
          children
        ) : (
          <span
            aria-hidden="true"
            className={cn(
              "rounded-full bg-te-ink/18 transition-colors group-hover:bg-te-orange group-data-[dragging]:bg-te-orange",
              state.orientation === "vertical" ? "h-[3px] w-10" : "h-10 w-[3px]",
            )}
          />
        )
      }
    </ResizableHandlePrimitive>
  );
}
