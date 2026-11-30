"use client";

import {
  createToaster,
  ToastAction as ToastActionPrimitive,
  ToastClose as ToastClosePrimitive,
  ToastDescription as ToastDescriptionPrimitive,
  Toast as ToastPrimitive,
  ToastRegion as ToastRegionPrimitive,
  ToastTitle as ToastTitlePrimitive,
  toast,
} from "@ui-sdk/react/toast";
import type * as React from "react";
import { cn } from "./cn";

export type {
  ToastActionProps,
  ToastData,
  ToastOptions,
  ToastRegionProps,
  ToastType,
} from "@ui-sdk/react/toast";
export { createToaster, toast };

export function ToastRegion({ className, ...props }: React.ComponentProps<typeof ToastRegionPrimitive>) {
  return (
    <ToastRegionPrimitive
      data-slot="toast-region"
      className={(state) =>
        cn(
          "fixed right-4 bottom-4 z-50 flex w-[min(340px,calc(100vw-2rem))] flex-col gap-2 outline-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function Toast({ className, ...props }: React.ComponentProps<typeof ToastPrimitive>) {
  return (
    <ToastPrimitive
      data-slot="toast"
      className={(state) =>
        cn(
          "flex items-start gap-2.5 rounded-[6px] border border-te-ink/20 bg-paper px-3 py-2.5 text-te-ink shadow-[var(--shadow-te)]",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function ToastTitle({ className, ...props }: React.ComponentProps<typeof ToastTitlePrimitive>) {
  return (
    <ToastTitlePrimitive
      data-slot="toast-title"
      className={cn("font-mono text-xs font-bold text-te-ink", className)}
      {...props}
    />
  );
}

export function ToastDescription({
  className,
  ...props
}: React.ComponentProps<typeof ToastDescriptionPrimitive>) {
  return (
    <ToastDescriptionPrimitive
      data-slot="toast-description"
      className={cn("mt-0.5 text-[11px] leading-snug text-te-ink-2", className)}
      {...props}
    />
  );
}

export function ToastAction({ className, ...props }: React.ComponentProps<typeof ToastActionPrimitive>) {
  return (
    <ToastActionPrimitive
      data-slot="toast-action"
      className={(state) =>
        cn(
          "rounded-[3px] border border-te-ink/25 bg-paper-2 px-2 py-0.5 font-mono text-[10px] font-bold text-te-ink hover:border-te-ink cursor-pointer",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function ToastClose({ className, ...props }: React.ComponentProps<typeof ToastClosePrimitive>) {
  return (
    <ToastClosePrimitive
      data-slot="toast-close"
      className={(state) =>
        cn(
          "rounded-[3px] p-0.5 text-te-muted hover:bg-paper-2 hover:text-te-ink cursor-pointer",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}
