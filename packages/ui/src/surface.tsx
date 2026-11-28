import type * as React from "react";
import { cn } from "./cn";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="card"
      className={cn(
        "rounded-[8px] border border-te-ink/14 bg-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.85),var(--shadow-te)]",
        className,
      )}
      {...props}
    />
  );
}

export function Panel({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-slot="panel"
      className={cn(
        "rounded-[8px] border border-te-ink/13 bg-paper shadow-[inset_0_1px_0_rgba(255,255,255,0.8),var(--shadow-te-sm)]",
        className,
      )}
      {...props}
    />
  );
}
