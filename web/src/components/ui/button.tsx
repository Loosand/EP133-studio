import { Button as ButtonPrimitive } from "@ui-sdk/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/cn";

export { ButtonPrimitive as PlainButton };

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap select-none rounded-[3px] border-[1.5px] border-te-ink font-medium text-sm transition-[transform,box-shadow,background-color] duration-75 cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-te-orange focus-visible:outline-offset-2 active:translate-y-[2px] active:shadow-none disabled:opacity-50 disabled:pointer-events-none data-[pending]:opacity-75",
  {
    variants: {
      variant: {
        default: "bg-paper text-te-ink shadow-te-key hover:bg-white",
        primary: "bg-te-orange text-te-ink shadow-te-key hover:bg-[#ff6c36]",
        dark: "bg-te-ink text-paper shadow-te-key hover:bg-te-ink-2",
        ghost: "bg-transparent text-te-ink shadow-none border-transparent hover:bg-paper hover:border-te-ink",
        outline: "bg-te-plate text-te-ink shadow-te-key hover:bg-white",
      },
      size: {
        default: "px-3 py-1.5 text-sm",
        sm: "px-2 py-0.5 text-xs",
        lg: "px-4 py-2 text-sm",
        icon: "p-1.5",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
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
