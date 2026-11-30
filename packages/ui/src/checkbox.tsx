"use client";

import { CheckboxIndicator, Checkbox as CheckboxPrimitive } from "@ui-sdk/react/checkbox";
import { CheckIcon } from "lucide-react";
import type * as React from "react";
import { cn } from "./cn";

export type CheckboxProps = React.ComponentProps<typeof CheckboxPrimitive>;

export function Checkbox({ className, ...props }: CheckboxProps) {
  return (
    <CheckboxPrimitive
      data-slot="checkbox"
      className={(state) =>
        cn(
          "inline-flex size-4 shrink-0 items-center justify-center rounded-sm border border-line-strong bg-white text-te-ink transition-colors cursor-pointer outline-none hover:border-te-ink focus-visible:border-te-orange focus-visible:ring-2 focus-visible:ring-te-orange/30 aria-invalid:border-te-red aria-invalid:ring-2 aria-invalid:ring-te-red/20 disabled:opacity-45 disabled:pointer-events-none data-[checked]:border-te-orange data-[checked]:bg-te-orange",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    >
      <CheckboxIndicator
        data-slot="checkbox-indicator"
        className="flex items-center justify-center text-te-ink"
      >
        <CheckIcon className="size-3 stroke-[2.75]" aria-hidden="true" />
      </CheckboxIndicator>
    </CheckboxPrimitive>
  );
}
