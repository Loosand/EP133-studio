import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "./cn";

export const surfaceVariants = cva("", {
  variants: {
    variant: {
      plate: "rounded-sm border border-line bg-paper",
      flush: "border-t border-te-line-soft bg-transparent",
      physical: "rounded-md border border-te-ink bg-te-white shadow-te-bevel",
    },
  },
  defaultVariants: {
    variant: "plate",
  },
});

export type SurfaceProps = React.HTMLAttributes<HTMLDivElement> & VariantProps<typeof surfaceVariants>;

export function Card({ className, variant, ...props }: SurfaceProps) {
  return (
    <div
      data-slot="card"
      className={cn(surfaceVariants({ variant }), className)}
      {...props}
    />
  );
}

export function Panel({ className, variant, ...props }: SurfaceProps) {
  return (
    <div
      data-slot="panel"
      className={cn(surfaceVariants({ variant }), className)}
      {...props}
    />
  );
}
