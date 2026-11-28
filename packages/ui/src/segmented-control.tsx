"use client";

import {
  SegmentedControlItem as SegmentedControlItemPrimitive,
  SegmentedControl as SegmentedControlPrimitive,
  type SegmentedControlController,
} from "@ui-sdk/react/segmented-control";
import { createContext, useContext } from "react";
import type * as React from "react";
import { cn } from "./cn";

type SegmentedVariant = "dark" | "paper";
type SegmentedSize = "xs" | "sm";

const SegmentedStyleContext = createContext<{ variant: SegmentedVariant; size: SegmentedSize }>({
  variant: "dark",
  size: "sm",
});

export type SegmentedControlProps<T extends string = string> = Omit<
  React.ComponentProps<typeof SegmentedControlPrimitive>,
  "value" | "defaultValue" | "onValueChange" | "controller"
> & {
  value?: T | null;
  defaultValue?: T | null;
  onValueChange?: React.ComponentProps<typeof SegmentedControlPrimitive<T>>["onValueChange"];
  controller?: SegmentedControlController<T>;
  variant?: SegmentedVariant;
  size?: SegmentedSize;
};

export function SegmentedControl<T extends string = string>({
  className,
  variant = "dark",
  size = "sm",
  ...props
}: SegmentedControlProps<T>) {
  return (
    <SegmentedStyleContext.Provider value={{ variant, size }}>
      <SegmentedControlPrimitive<T>
        data-slot="segmented-control"
        className={(state) =>
          cn(
            "inline-flex flex-wrap items-center gap-0.5 rounded-[5px] border border-te-ink/12 bg-paper-2 p-0.5 font-mono font-bold",
            typeof className === "function" ? className(state) : className,
          )
        }
        {...(props as React.ComponentProps<typeof SegmentedControlPrimitive<T>>)}
      />
    </SegmentedStyleContext.Provider>
  );
}

export function SegmentedControlItem({
  className,
  ...props
}: React.ComponentProps<typeof SegmentedControlItemPrimitive>) {
  const { variant, size } = useContext(SegmentedStyleContext);
  return (
    <SegmentedControlItemPrimitive
      data-slot="segmented-control-item"
      className={(state) =>
        cn(
          "inline-flex items-center justify-center gap-1 whitespace-nowrap select-none rounded-[3px] transition-colors cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-te-orange focus-visible:outline-offset-1 disabled:opacity-45 disabled:pointer-events-none",
          size === "xs" ? "px-1.5 py-0.5 text-[10px]" : "px-2.5 py-0.5 text-[10.5px]",
          variant === "paper"
            ? "text-te-muted hover:text-te-ink data-[checked]:bg-white data-[checked]:text-te-ink data-[checked]:shadow-[0_1px_1px_rgba(0,0,0,0.06)]"
            : "text-te-ink-2 hover:text-te-ink data-[checked]:bg-te-ink data-[checked]:text-paper",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}
