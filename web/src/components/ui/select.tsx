import {
  SelectContent as SelectContentPrimitive,
  SelectGroup,
  SelectGroupLabel,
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
          "z-50 max-h-[min(260px,var(--available-height,260px))] min-w-[min(var(--anchor-width),calc(100dvw-16px))] max-w-[calc(100dvw-16px)] overflow-y-auto rounded-[4px] border-[1.5px] border-te-ink bg-paper p-1 text-te-ink shadow-te outline-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

type FieldOption = { value: string; label: string; disabled?: boolean };
type FieldGroup = { type: "group"; label: string; items: FieldOption[] };

interface SelectFieldProps
  extends Pick<React.ComponentProps<typeof SelectTriggerPrimitive>, "id" | "title" | "aria-label" | "aria-labelledby"> {
  items: (FieldOption | FieldGroup)[];
  value: string;
  onValueChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
}

/** Standard select interaction with the caller's existing field styling. */
export function SelectField({ items, value, onValueChange, disabled, className, ...props }: SelectFieldProps) {
  const byKey = new Map<string, FieldOption>();
  let selected: string | null = null;
  let firstLabel = "";
  let widthLabel = "";
  const rememberWidth = (label: string) => {
    if (label.length > widthLabel.length) widthLabel = label;
  };
  const optionEntry = (option: FieldOption) => {
    const key = String(byKey.size);
    if (byKey.size === 0) firstLabel = option.label;
    byKey.set(key, option);
    rememberWidth(option.label);
    if (selected === null && option.value === value) selected = key;
    return { ...option, value: key };
  };
  const entries = items.map((item) => {
    if (!("items" in item)) return optionEntry(item);
    rememberWidth(item.label);
    return { ...item, items: item.items.map(optionEntry) };
  });

  const renderOption = ({ value, label, disabled }: FieldOption) => (
    <SelectItem key={value} value={value} label={label} disabled={disabled} className="min-w-0">
      <span className="min-w-0 break-words">{label}</span>
    </SelectItem>
  );

  return (
    <Select<string>
      items={entries}
      value={selected}
      disabled={disabled}
      onValueChange={(next) => {
        const option = next === null ? undefined : byKey.get(next);
        if (option) onValueChange(option.value);
      }}
    >
      <SelectTriggerPrimitive
        data-width-label={widthLabel}
        className={cn(
          "inline-grid min-w-0 max-w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5 text-left before:invisible before:col-start-1 before:row-start-1 before:truncate before:content-[attr(data-width-label)] disabled:cursor-default",
          className,
        )}
        {...props}
      >
        <SelectValue className="col-start-1 row-start-1 min-w-0 truncate" placeholder={firstLabel} />
        <ChevronDownIcon className="col-start-2 row-start-1 size-2.5 shrink-0" aria-hidden="true" />
      </SelectTriggerPrimitive>
      <SelectContent align="start" alignItemWithTrigger={false}>
        {entries.map((item) => "items" in item ? (
          <SelectGroup key={item.label}>
            <SelectGroupLabel className="px-2 py-1 font-mono text-[10px] font-semibold text-te-muted">
              {item.label}
            </SelectGroupLabel>
            {item.items.map(renderOption)}
          </SelectGroup>
        ) : renderOption(item))}
      </SelectContent>
    </Select>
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
