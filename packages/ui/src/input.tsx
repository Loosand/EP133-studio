"use client";

import { Input as InputPrimitive } from "@ui-sdk/react/input";
import { Textarea as TextareaPrimitive } from "@ui-sdk/react/textarea";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "./cn";

export const inputVariants = cva(
  "font-mono text-te-ink outline-none transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        default:
          "rounded-[5px] border border-te-ink/16 bg-white px-2.5 py-1 text-xs focus-visible:outline-2 focus-visible:outline-te-orange focus-visible:border-te-orange",
        subtle:
          "rounded-[5px] border border-te-ink/16 bg-[#faf9f6] px-2.5 py-1 text-xs font-bold focus-visible:outline-2 focus-visible:outline-te-orange",
        compact:
          "h-7 rounded-[4px] border border-te-ink/25 bg-paper px-2 font-num text-xs text-te-ink focus-visible:outline-2 focus-visible:outline-te-orange focus-visible:border-te-orange",
        oled:
          "w-10 bg-transparent text-right text-[13px] font-bold tabular-nums text-[#f4f1ea] focus-visible:text-te-orange",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export type InputProps = React.ComponentProps<typeof InputPrimitive> & VariantProps<typeof inputVariants>;

export function Input({ className, variant, ...props }: InputProps) {
  return (
    <InputPrimitive
      data-slot="input"
      className={(state) =>
        cn(inputVariants({ variant }), typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}

export const textareaVariants = cva(
  "w-full rounded-[5px] border border-te-ink/18 bg-white font-mono text-te-ink outline-none focus-visible:outline-2 focus-visible:outline-te-orange disabled:opacity-50 disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        default: "p-2 text-[11px]",
        notation:
          "min-h-[200px] resize-y rounded-[6px] px-3.5 py-2.5 text-[13px] leading-[22px] [tab-size:4] bg-[repeating-linear-gradient(transparent_0_21px,var(--color-paper-2)_21px_22px)] [background-position:0_10px] [background-attachment:local]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export type TextareaProps = React.ComponentProps<typeof TextareaPrimitive> & VariantProps<typeof textareaVariants>;

export function Textarea({ className, variant, ...props }: TextareaProps) {
  return (
    <TextareaPrimitive
      data-slot="textarea"
      className={(state) =>
        cn(textareaVariants({ variant }), typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}
