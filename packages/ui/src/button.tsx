"use client";

import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "./cn";

export { ButtonPrimitive as PlainButton };

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none rounded-sm border font-mono font-semibold transition-[transform,box-shadow,background-color,border-color,color,filter] duration-100 cursor-pointer outline-none focus-visible:border-te-orange focus-visible:ring-2 focus-visible:ring-te-orange/30 disabled:opacity-45 disabled:pointer-events-none data-[pending]:opacity-75",
  {
    variants: {
      variant: {
        default:
          "border-line bg-te-white text-te-ink shadow-none hover:border-line-strong hover:bg-paper",
        primary:
          "border-te-ink bg-te-orange text-te-white font-bold shadow-te-key hover:brightness-95 active:translate-y-0.5 active:shadow-none",
        dark: "border-te-ink bg-te-ink text-te-white font-bold shadow-te-key hover:opacity-92 active:translate-y-0.5 active:shadow-none",
        destructive:
          "border-te-ink bg-te-red text-te-white font-bold shadow-te-key hover:brightness-95 active:translate-y-0.5 active:shadow-none",
        danger:
          "border-te-ink bg-te-red text-te-white font-bold shadow-te-key hover:brightness-95 active:translate-y-0.5 active:shadow-none",
        outline:
          "border-line-strong bg-te-plate text-te-ink shadow-te-key hover:border-te-ink hover:bg-te-white active:translate-y-0.5 active:shadow-none",
        tactile:
          "border-te-ink bg-te-plate text-te-ink font-bold shadow-te-key hover:bg-te-white active:translate-y-0.5 active:shadow-none",
        subtle: "border-line bg-paper-2 text-te-ink hover:border-line-strong hover:bg-te-white",
        ghost:
          "border-transparent bg-transparent text-te-ink-2 shadow-none hover:bg-paper-2 hover:text-te-ink focus-visible:ring-te-orange/35",
        "ghost-dark":
          "border-transparent bg-transparent text-te-white/70 shadow-none hover:bg-te-white/15 hover:text-te-white focus-visible:ring-te-orange/45",
      },
      size: {
        xs: "h-6 px-2 text-[10.5px]",
        sm: "h-7 px-2.5 text-[11px]",
        md: "h-8 px-3 text-xs",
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
