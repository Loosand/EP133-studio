"use client";

import { Toggle as TogglePrimitive } from "@ui-sdk/react/toggle";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "./cn";

export const toggleVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none rounded-md border font-mono font-semibold transition-colors cursor-pointer outline-none focus-visible:border-te-orange focus-visible:ring-2 focus-visible:ring-te-orange/30 disabled:opacity-45 disabled:pointer-events-none",
  {
    variants: {
      variant: {
        default:
          "border-line bg-white text-te-ink-2 hover:border-line-strong hover:text-te-ink data-[pressed]:border-line-strong data-[pressed]:bg-white data-[pressed]:text-te-ink data-[pressed]:shadow-[0_1px_2px_rgba(0,0,0,0.06)]",
        hardware:
          "border-te-orange/45 bg-white text-te-ink font-bold hover:bg-te-orange-soft/45 data-[pressed]:border-te-orange/70 data-[pressed]:bg-te-orange data-[pressed]:text-te-ink data-[pressed]:shadow-[0_1px_2px_rgba(241,90,34,0.22)]",
        accent:
          "border-line bg-paper-2 text-te-ink-2 hover:text-te-ink data-[pressed]:border-te-orange/55 data-[pressed]:bg-te-orange data-[pressed]:text-te-ink",
        "accent-soft":
          "border-line-subtle bg-white text-te-muted hover:text-te-ink data-[pressed]:border-te-orange/40 data-[pressed]:bg-te-orange-soft/65 data-[pressed]:text-te-ink",
        dark: "border-line bg-transparent text-te-muted hover:text-te-ink data-[pressed]:border-te-ink data-[pressed]:bg-te-ink data-[pressed]:text-paper",
        icon: "border-transparent bg-transparent text-te-muted hover:bg-paper-2 hover:text-te-ink data-[pressed]:bg-te-orange-soft/75 data-[pressed]:text-te-ink",
      },
      size: {
        "2xs": "h-5 px-1.5 text-[9.5px]",
        xs: "h-6 px-2 text-[10.5px]",
        sm: "h-7 px-2.5 text-[11px]",
        default: "h-8 px-3 text-xs",
        "icon-sm": "size-7 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "sm",
    },
  },
);

export type ToggleProps = React.ComponentProps<typeof TogglePrimitive> & VariantProps<typeof toggleVariants>;

export function Toggle({ className, variant, size, ...props }: ToggleProps) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={(state) =>
        cn(toggleVariants({ variant, size }), typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}
