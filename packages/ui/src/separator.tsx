"use client";

import { Separator as SeparatorPrimitive } from "@ui-sdk/react/separator";
import type * as React from "react";
import { cn } from "./cn";

export function Separator({
  className,
  orientation = "horizontal",
  ...props
}: React.ComponentProps<typeof SeparatorPrimitive>) {
  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={orientation}
      className={(state) =>
        cn(
          "shrink-0 bg-line-subtle",
          orientation === "vertical" ? "h-4 w-px" : "h-px w-full",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}
