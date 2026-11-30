import type * as React from "react";

export function DemoStack({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex flex-wrap items-center gap-3 ${className}`}>{children}</div>;
}

export function DemoGrid({
  children,
  columns = 2,
  className = "",
}: {
  children: React.ReactNode;
  columns?: 2 | 3 | 4;
  className?: string;
}) {
  const colCls =
    columns === 4
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
      : columns === 3
        ? "grid-cols-1 sm:grid-cols-3"
        : "grid-cols-1 sm:grid-cols-2";
  return <div className={`grid gap-4 ${colCls} ${className}`}>{children}</div>;
}

export function DemoSection({
  title,
  description,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`flex flex-col gap-2.5 ${className}`}>
      <div className="flex flex-col gap-0.5">
        <h4 className="font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-te-ink-2">{title}</h4>
        {description ? <p className="text-xs text-te-muted">{description}</p> : null}
      </div>
      <div>{children}</div>
    </section>
  );
}

export function DemoCaption({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <span className={`font-mono text-[10.5px] text-te-muted ${className}`}>{children}</span>;
}

export function DarkSurface({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div
      className={`inline-flex flex-wrap items-center gap-3 rounded-[6px] border border-white/10 bg-te-ink px-4 py-3 text-paper ${className}`}
    >
      {children}
    </div>
  );
}
