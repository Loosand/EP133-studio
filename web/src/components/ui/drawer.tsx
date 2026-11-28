import {
  DrawerBackdrop as DrawerBackdropPrimitive,
  DrawerClose as DrawerClosePrimitive,
  DrawerContent as DrawerContentPrimitive,
  DrawerDescription as DrawerDescriptionPrimitive,
  Drawer as DrawerPrimitive,
  DrawerTitle as DrawerTitlePrimitive,
  DrawerTrigger as DrawerTriggerPrimitive,
} from "@ui-sdk/react/drawer";
import type * as React from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export const Drawer = DrawerPrimitive;
export const DrawerTrigger = DrawerTriggerPrimitive;

export function DrawerBackdrop({
  className,
  ...props
}: React.ComponentProps<typeof DrawerBackdropPrimitive>) {
  return (
    <DrawerBackdropPrimitive
      data-slot="drawer-backdrop"
      className={(state) =>
        cn(
          "fixed inset-0 z-40 bg-te-ink/35 backdrop-blur-[1px]",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function DrawerContent({ className, ...props }: React.ComponentProps<typeof DrawerContentPrimitive>) {
  return (
    <DrawerContentPrimitive
      data-slot="drawer-content"
      className={(state) =>
        cn(
          "fixed z-50 flex flex-col border-te-ink bg-paper text-te-ink shadow-[-6px_0_0_rgba(35,31,32,0.18)] outline-none",
          "data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:w-[min(420px,92vw)] data-[side=right]:border-l-[2px]",
          "data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:w-[min(420px,92vw)] data-[side=left]:border-r-[2px]",
          "data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:max-h-[82dvh] data-[side=bottom]:border-t-[2px]",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function DrawerTitle({ className, ...props }: React.ComponentProps<typeof DrawerTitlePrimitive>) {
  return (
    <DrawerTitlePrimitive
      data-slot="drawer-title"
      className={cn("font-mono text-xs font-bold uppercase tracking-[0.08em] text-te-ink", className)}
      {...props}
    />
  );
}

export function DrawerDescription({
  className,
  ...props
}: React.ComponentProps<typeof DrawerDescriptionPrimitive>) {
  return (
    <DrawerDescriptionPrimitive
      data-slot="drawer-description"
      className={cn("text-xs text-te-muted", className)}
      {...props}
    />
  );
}

export function DrawerClose({ className, ...props }: React.ComponentProps<typeof DrawerClosePrimitive>) {
  return (
    <DrawerClosePrimitive
      data-slot="drawer-close"
      className={(state) =>
        cn(
          buttonVariants({ variant: "default", size: "sm" }),
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}
