import { Toggle as TogglePrimitive } from "@ui-sdk/react/toggle";
import type * as React from "react";
import { cn } from "@/lib/cn";

export type ToggleProps = React.ComponentProps<typeof TogglePrimitive> & {
  size?: "default" | "sm";
};

export function Toggle({ className, size = "sm", ...props }: ToggleProps) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={(state) =>
        cn(
          "inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none rounded-[3px] border-[1.5px] border-te-ink bg-paper text-te-ink font-medium shadow-te-key transition-[transform,box-shadow,background-color,color] duration-75 cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-te-orange focus-visible:outline-offset-2 active:translate-y-[2px] active:shadow-none hover:bg-white disabled:opacity-50 disabled:pointer-events-none data-[pressed]:bg-te-orange data-[pressed]:text-te-ink data-[pressed]:font-semibold",
          size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}
