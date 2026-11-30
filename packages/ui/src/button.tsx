"use client";

import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "./cn";

export { ButtonPrimitive as PlainButton };

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none rounded-md border font-mono font-semibold transition-[transform,box-shadow,background-color,border-color,color,filter] duration-100 cursor-pointer outline-none focus-visible:border-te-orange focus-visible:ring-2 focus-visible:ring-te-orange/30 disabled:opacity-45 disabled:pointer-events-none data-[pending]:opacity-75",
  {
    variants: {
      variant: {
        default:
          "border-line bg-white text-te-ink shadow-[0_1px_1px_rgba(0,0,0,0.04)] hover:border-line-strong hover:bg-paper",
        primary:
          "border-te-orange/70 bg-te-orange text-te-ink font-bold shadow-[0_1.5px_0_rgba(35,31,32,0.22)] hover:brightness-95 active:translate-y-px active:shadow-none",
        dark: "border-te-ink bg-te-ink text-paper font-bold shadow-[0_1.5px_0_rgba(35,31,32,0.22)] hover:opacity-92 active:translate-y-px active:shadow-none",
        destructive:
          "border-te-red/75 bg-te-red text-paper font-bold shadow-[0_1.5px_0_rgba(35,31,32,0.22)] hover:brightness-95 active:translate-y-px active:shadow-none",
        outline:
          "border-line-strong bg-te-plate text-te-ink shadow-[0_1.5px_0_rgba(35,31,32,0.18)] hover:border-te-ink hover:bg-white active:translate-y-px active:shadow-none",
        tactile:
          "border-line-strong bg-paper text-te-ink font-bold shadow-[0_1.5px_0_rgba(35,31,32,0.24),inset_0_1px_0_rgba(255,255,255,0.45)] hover:bg-white active:translate-y-px active:shadow-none",
        subtle: "border-line bg-paper-2 text-te-ink hover:border-line-strong hover:bg-white",
        ghost:
          "border-transparent bg-transparent text-te-ink-2 shadow-none hover:bg-paper-2 hover:text-te-ink focus-visible:ring-te-orange/35",
        "ghost-dark":
          "border-transparent bg-transparent text-white/70 shadow-none hover:bg-white/15 hover:text-white focus-visible:ring-te-orange/45",
      },
      size: {
        xs: "h-6 px-2 text-[10.5px]",
        sm: "h-7 px-2.5 text-[11px]",
        default: "h-8 px-3 text-xs",
        lg: "h-9 px-4 text-xs",
        "icon-sm": "size-7 p-0",
        icon: "size-8 p-0",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "sm",
    },
  },
);

type ButtonPrimitiveProps = React.ComponentProps<typeof ButtonPrimitive>;

export type ButtonProps = ButtonPrimitiveProps & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={(state) =>
        cn(buttonVariants({ variant, size }), typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}
