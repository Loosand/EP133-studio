import {
  MenuContent as MenuContentPrimitive,
  MenuGroupLabel as MenuGroupLabelPrimitive,
  MenuGroup as MenuGroupPrimitive,
  MenuItem as MenuItemPrimitive,
  Menu as MenuPrimitive,
  MenuSeparator as MenuSeparatorPrimitive,
  MenuTrigger as MenuTriggerPrimitive,
} from "@ui-sdk/react/menu";
import type * as React from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export const Menu = MenuPrimitive;
export const MenuGroup = MenuGroupPrimitive;

export function MenuTrigger({ className, ...props }: React.ComponentProps<typeof MenuTriggerPrimitive>) {
  return (
    <MenuTriggerPrimitive
      data-slot="menu-trigger"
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

export function MenuContent({
  className,
  sideOffset = 6,
  ...props
}: React.ComponentProps<typeof MenuContentPrimitive>) {
  return (
    <MenuContentPrimitive
      data-slot="menu-content"
      sideOffset={sideOffset}
      className={(state) =>
        cn(
          "z-50 min-w-[min(230px,calc(100dvw-16px))] max-w-[min(320px,calc(100dvw-16px))] max-h-[var(--available-height,100dvh)] overflow-y-auto rounded-[4px] border-[1.5px] border-te-ink bg-paper p-1.5 text-te-ink shadow-te outline-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function MenuItem({ className, ...props }: React.ComponentProps<typeof MenuItemPrimitive>) {
  return (
    <MenuItemPrimitive
      data-slot="menu-item"
      className={(state) =>
        cn(
          "flex w-full items-center justify-between gap-2 rounded-[2px] px-2 py-1.5 text-left text-xs text-te-ink outline-none select-none cursor-pointer data-[highlighted]:bg-paper-2 data-[disabled]:opacity-45 data-[disabled]:pointer-events-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function MenuGroupLabel({
  className,
  ...props
}: React.ComponentProps<typeof MenuGroupLabelPrimitive>) {
  return (
    <MenuGroupLabelPrimitive
      data-slot="menu-group-label"
      className={cn(
        "px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-te-muted",
        className,
      )}
      {...props}
    />
  );
}

export function MenuSeparator({ className, ...props }: React.ComponentProps<typeof MenuSeparatorPrimitive>) {
  return (
    <MenuSeparatorPrimitive
      data-slot="menu-separator"
      className={cn("my-1 h-[1px] bg-paper-3", className)}
      {...props}
    />
  );
}
