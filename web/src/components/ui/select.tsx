import {
  SelectContent as SelectContentPrimitive,
  SelectItemIndicator as SelectItemIndicatorPrimitive,
  SelectItem as SelectItemPrimitive,
  Select as SelectPrimitive,
  SelectTrigger as SelectTriggerPrimitive,
  SelectValue as SelectValuePrimitive,
} from "@ui-sdk/react/select";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import type * as React from "react";
import { cn } from "@/lib/cn";

export const Select = SelectPrimitive;
export const SelectValue = SelectValuePrimitive;

export function SelectTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectTriggerPrimitive>) {
  return (
    <SelectTriggerPrimitive
      data-slot="select-trigger"
      className={(state) =>
        cn(
          "inline-flex items-center justify-between gap-1.5 rounded-[3px] border-[1.5px] border-te-ink bg-paper px-2.5 py-1 text-xs font-medium text-te-ink shadow-te-key cursor-pointer outline-none focus-visible:outline-2 focus-visible:outline-te-orange focus-visible:outline-offset-2 hover:bg-white disabled:opacity-50 disabled:pointer-events-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    >
      {children ?? (
        <>
          <SelectValue />
          <ChevronDownIcon className="size-3.5 text-te-muted" aria-hidden="true" />
        </>
      )}
    </SelectTriggerPrimitive>
  );
}

export function SelectContent({
  className,
  sideOffset = 6,
  ...props
}: React.ComponentProps<typeof SelectContentPrimitive>) {
  return (
    <SelectContentPrimitive
      data-slot="select-content"
      sideOffset={sideOffset}
      className={(state) =>
        cn(
          "z-50 max-h-[260px] min-w-[var(--anchor-width)] overflow-y-auto rounded-[4px] border-[1.5px] border-te-ink bg-paper p-1 text-te-ink shadow-te outline-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function SelectItem({
  className,
  children,
  ...props
}: Omit<React.ComponentProps<typeof SelectItemPrimitive>, "children"> & {
  children?: React.ReactNode;
}) {
  return (
    <SelectItemPrimitive
      data-slot="select-item"
      className={(state) =>
        cn(
          "flex items-center justify-between gap-2 rounded-[2px] px-2 py-1.5 text-xs text-te-ink outline-none select-none cursor-pointer data-[highlighted]:bg-paper-2 data-[selected]:font-semibold data-[disabled]:opacity-45",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    >
      {children}
      <SelectItemIndicatorPrimitive className="text-te-orange">
        <CheckIcon className="size-3.5" aria-hidden="true" />
      </SelectItemIndicatorPrimitive>
    </SelectItemPrimitive>
  );
}
