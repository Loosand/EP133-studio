"use client";

import { Input as InputPrimitive } from "@ui-sdk/react/input";
import { Textarea as TextareaPrimitive } from "@ui-sdk/react/textarea";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "./cn";

export const inputVariants = cva(
  "font-mono text-te-ink outline-none transition-colors disabled:opacity-45 disabled:cursor-not-allowed aria-invalid:border-te-red aria-invalid:ring-2 aria-invalid:ring-te-red/20",
  {
    variants: {
      variant: {
        default:
          "h-7 rounded-md border border-line bg-white px-2.5 text-xs hover:border-line-strong focus-visible:border-te-orange focus-visible:ring-2 focus-visible:ring-te-orange/30",
        subtle:
          "h-7 rounded-md border border-line bg-[#faf9f6] px-2.5 text-xs font-bold hover:border-line-strong focus-visible:border-te-orange focus-visible:ring-2 focus-visible:ring-te-orange/30",
        compact:
          "h-7 rounded-md border border-line-strong bg-paper px-2 font-num text-xs text-te-ink focus-visible:border-te-orange focus-visible:ring-2 focus-visible:ring-te-orange/30",
        oled: "w-10 bg-transparent text-right text-[13px] font-bold tabular-nums text-[#f4f1ea] focus-visible:text-te-orange",
      },
      inputSize: {
        sm: "",
        default: "",
      },
    },
    compoundVariants: [{ variant: ["default", "subtle", "compact"], inputSize: "default", class: "h-8" }],
    defaultVariants: {
      variant: "default",
      inputSize: "sm",
    },
  },
);

export type InputProps = React.ComponentProps<typeof InputPrimitive> & VariantProps<typeof inputVariants>;

export function Input({ className, variant, inputSize, ...props }: InputProps) {
  return (
    <InputPrimitive
      data-slot="input"
      className={(state) =>
        cn(
          inputVariants({ variant, inputSize }),
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export const textareaVariants = cva(
  "w-full rounded-md border border-line bg-white font-mono text-te-ink outline-none transition-colors hover:border-line-strong focus-visible:border-te-orange focus-visible:ring-2 focus-visible:ring-te-orange/30 aria-invalid:border-te-red aria-invalid:ring-2 aria-invalid:ring-te-red/20 disabled:opacity-45 disabled:cursor-not-allowed",
  {
    variants: {
      variant: {
        default: "p-2.5 text-xs",
        notation:
          "min-h-[200px] resize-y rounded-md px-3.5 py-2.5 text-[13px] leading-[22px] [tab-size:4] bg-[repeating-linear-gradient(transparent_0_21px,var(--color-paper-2)_21px_22px)] [background-position:0_10px] [background-attachment:local]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export type TextareaProps = React.ComponentProps<typeof TextareaPrimitive> &
  VariantProps<typeof textareaVariants>;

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
