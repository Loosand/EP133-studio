"use client";

import { ChevronDownIcon } from "lucide-react";
import type * as React from "react";
import { cn } from "./cn";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "./collapsible";

export interface InstrumentSectionProps {
  index?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  variant?: "plate" | "flush";
  collapsible?: boolean;
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

export function InstrumentSection({
  index,
  title,
  subtitle,
  actions,
  variant = "plate",
  collapsible = false,
  defaultOpen = true,
  open,
  onOpenChange,
  className,
  bodyClassName,
  children,
}: InstrumentSectionProps) {
  const isFlush = variant === "flush";

  const containerCls = isFlush
    ? "border-t border-te-line-soft bg-transparent"
    : "overflow-hidden rounded-sm border border-line bg-paper";

  const headerCls = isFlush
    ? "flex items-center justify-between gap-2 py-2"
    : "flex items-center justify-between gap-2 border-b border-te-line-soft bg-te-plate px-3 py-1.5";

  const bodyCls = isFlush ? "pt-1 pb-2" : "p-3";

  const headerContent = (
    <>
      <div className="flex min-w-0 items-center gap-2">
        {index ? (
          <span className="inline-flex h-4 min-w-5 items-center justify-center rounded-xs border border-line bg-paper-2 px-1 font-num text-[10px] font-bold text-te-ink-2">
            {index}
          </span>
        ) : null}
        <h3 className="truncate font-mono text-[11px] font-bold uppercase tracking-[0.06em] text-te-ink">
          {title}
        </h3>
        {subtitle ? (
          <span className="hidden truncate font-sans text-[11px] text-te-muted sm:inline">{subtitle}</span>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
    </>
  );

  if (collapsible) {
    return (
      <Collapsible
        data-slot="instrument-section"
        data-variant={variant}
        defaultOpen={defaultOpen}
        open={open}
        onOpenChange={onOpenChange}
        className={cn(containerCls, className)}
      >
        <div className={headerCls}>
          <CollapsibleTrigger className="group min-w-0 flex-1 justify-start">
            <ChevronDownIcon
              className="size-3.5 shrink-0 -rotate-90 text-te-muted transition-transform duration-150 group-data-[open]:rotate-0"
              aria-hidden="true"
            />
            <div className="flex min-w-0 flex-1 items-center gap-2">{headerContent}</div>
          </CollapsibleTrigger>
        </div>
        <CollapsiblePanel className={cn(bodyCls, bodyClassName)}>{children}</CollapsiblePanel>
      </Collapsible>
    );
  }

  return (
    <section
      data-slot="instrument-section"
      data-variant={variant}
      className={cn(containerCls, className)}
    >
      <header className={headerCls}>{headerContent}</header>
      <div className={cn(bodyCls, bodyClassName)}>{children}</div>
    </section>
  );
}
