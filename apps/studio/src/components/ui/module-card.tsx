import { PlainButton } from "@ep133/ui/button";
import { cn } from "@ep133/ui/cn";
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon, ChevronRightIcon, EyeOffIcon } from "lucide-react";
import type * as React from "react";
import type { ModuleSpan } from "@/stores/layout-store";

export interface ModuleCardProps {
  id: string;
  index: string;
  title: string;
  subtitle?: string;
  span: ModuleSpan;
  collapsed?: boolean;
  editing?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  headerRight?: React.ReactNode;
  unconstrained?: boolean;
  className?: string;
  bodyClassName?: string;
  onMove?: (dir: -1 | 1) => void;
  onSpanChange?: (span: ModuleSpan) => void;
  onToggleCollapse?: () => void;
  onHide?: () => void;
  children: React.ReactNode;
}

const SPAN_CLASS: Record<ModuleSpan, string> = {
  1: "col-span-12 min-[900px]:col-span-5 xl:col-span-4",
  2: "col-span-12 min-[900px]:col-span-7 xl:col-span-8",
  3: "col-span-12",
};

export function ModuleCard({
  id,
  index,
  title,
  subtitle,
  span,
  collapsed = false,
  editing = false,
  canMoveUp = true,
  canMoveDown = true,
  headerRight,
  unconstrained = false,
  className,
  bodyClassName,
  onMove,
  onSpanChange,
  onToggleCollapse,
  onHide,
  children,
}: ModuleCardProps) {
  return (
    <section
      data-module={id}
      data-span={span}
      data-collapsed={collapsed ? "true" : undefined}
      className={cn(
        "flex min-h-0 min-w-0 flex-col rounded-[6px] border border-te-ink/15 bg-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.8),var(--shadow-te-sm)]",
        !unconstrained && SPAN_CLASS[span],
        editing && "outline-2 outline-dashed outline-te-orange/70 outline-offset-2",
        className,
      )}
    >
      <header className="flex min-h-[34px] shrink-0 items-center justify-between gap-2 border-b border-te-ink/10 bg-paper-2/60 px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-2" title={subtitle}>
          {index && (
            <span className="inline-flex h-4 min-w-5 items-center justify-center rounded-[2px] border border-te-ink/18 bg-paper px-1 font-num text-[10px] font-bold tracking-[0.04em] text-te-orange">
              {index}
            </span>
          )}
          <h2 className="truncate font-mono text-[11px] font-bold uppercase tracking-[0.07em] text-te-ink">
            {title}
          </h2>
          {editing && subtitle ? (
            <span className="hidden truncate text-[11px] text-te-muted sm:inline">{subtitle}</span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {!editing ? headerRight : null}
          {editing ? (
            <fieldset
              className="m-0 flex items-center gap-1 border-0 p-0"
              aria-label={`Layout controls for ${title}`}
            >
              <PlainButton
                type="button"
                aria-label="Move module earlier"
                disabled={!canMoveUp}
                onClick={() => onMove?.(-1)}
                className="inline-flex size-5 items-center justify-center rounded-[3px] border border-te-ink/20 bg-paper text-te-ink hover:border-te-ink/40 hover:bg-white disabled:opacity-35"
              >
                <ArrowUpIcon className="size-3" aria-hidden="true" />
              </PlainButton>
              <PlainButton
                type="button"
                aria-label="Move module later"
                disabled={!canMoveDown}
                onClick={() => onMove?.(1)}
                className="inline-flex size-5 items-center justify-center rounded-[3px] border border-te-ink/20 bg-paper text-te-ink hover:border-te-ink/40 hover:bg-white disabled:opacity-35"
              >
                <ArrowDownIcon className="size-3" aria-hidden="true" />
              </PlainButton>
              {([1, 2, 3] as const).map((cols) => (
                <PlainButton
                  key={cols}
                  type="button"
                  aria-label={`Set width to ${cols} of 3 columns`}
                  aria-pressed={span === cols}
                  onClick={() => onSpanChange?.(cols)}
                  className={cn(
                    "h-5 rounded-[3px] border px-1.5 font-mono text-[10px] font-semibold",
                    span === cols
                      ? "border-te-orange bg-te-orange text-white"
                      : "border-te-ink/20 bg-paper text-te-ink-2 hover:border-te-ink/40 hover:bg-white",
                  )}
                >
                  {cols}
                </PlainButton>
              ))}
              <PlainButton
                type="button"
                aria-label={collapsed ? "Expand module" : "Collapse module"}
                aria-pressed={collapsed}
                onClick={() => onToggleCollapse?.()}
                className="inline-flex size-5 items-center justify-center rounded-[3px] border border-te-ink/20 bg-paper text-te-ink hover:border-te-ink/40 hover:bg-white"
              >
                {collapsed ? (
                  <ChevronRightIcon className="size-3" aria-hidden="true" />
                ) : (
                  <ChevronDownIcon className="size-3" aria-hidden="true" />
                )}
              </PlainButton>
              <PlainButton
                type="button"
                aria-label={`Hide ${title}`}
                onClick={() => onHide?.()}
                className="inline-flex size-5 items-center justify-center rounded-[3px] border border-te-ink/20 bg-paper text-te-ink hover:border-te-red hover:bg-te-red hover:text-paper"
              >
                <EyeOffIcon className="size-3" aria-hidden="true" />
              </PlainButton>
            </fieldset>
          ) : (
            onToggleCollapse && (
              <PlainButton
                type="button"
                aria-label={collapsed ? `Expand ${title}` : `Collapse ${title}`}
                aria-expanded={!collapsed}
                onClick={onToggleCollapse}
                className="inline-flex size-5 items-center justify-center rounded-[2px] text-te-muted hover:bg-paper-3 hover:text-te-ink"
              >
                {collapsed ? (
                  <ChevronRightIcon className="size-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDownIcon className="size-3.5" aria-hidden="true" />
                )}
              </PlainButton>
            )
          )}
        </div>
      </header>

      {!collapsed && <div className={cn("min-h-0 flex-1 overflow-auto p-3", bodyClassName)}>{children}</div>}
    </section>
  );
}
