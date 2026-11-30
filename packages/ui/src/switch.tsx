"use client";

import { Switch as SwitchPrimitive, SwitchThumb as SwitchThumbPrimitive } from "@ui-sdk/react/switch";
import type * as React from "react";
import { cn } from "./cn";

export type SwitchProps = React.ComponentProps<typeof SwitchPrimitive>;

export function Switch({ className, children, ...props }: SwitchProps) {
  return (
    <SwitchPrimitive
      data-slot="switch"
      className={(state) =>
        cn(
          "group relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border border-line-strong bg-paper-3 p-0.5 transition-colors outline-none cursor-pointer",
          "data-[checked]:border-te-orange data-[checked]:bg-te-orange",
          "focus-visible:border-te-orange focus-visible:ring-2 focus-visible:ring-te-orange/30",
          "aria-invalid:border-te-red aria-invalid:ring-2 aria-invalid:ring-te-red/20",
          "disabled:opacity-45 disabled:pointer-events-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    >
      {children ?? (
        <SwitchThumbPrimitive
          data-slot="switch-thumb"
          className="block size-3.5 rounded-full border border-te-ink/20 bg-te-white shadow-te-key transition-transform duration-150 group-data-[checked]:translate-x-4"
        />
      )}
    </SwitchPrimitive>
  );
}

export function SwitchThumb({ className, ...props }: React.ComponentProps<typeof SwitchThumbPrimitive>) {
  return (
    <SwitchThumbPrimitive
      data-slot="switch-thumb"
      className={(state) =>
        cn(
          "block size-3.5 rounded-full border border-te-ink/20 bg-te-white shadow-te-key transition-transform duration-150 data-[checked]:translate-x-4",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}
