"use client";

import {
  createFileInputController,
  FileInputDropzone as FileInputDropzonePrimitive,
  FileInputItem as FileInputItemPrimitive,
  FileInputItemRemove as FileInputItemRemovePrimitive,
  FileInputList as FileInputListPrimitive,
  FileInput as FileInputPrimitive,
  FileInputTrigger as FileInputTriggerPrimitive,
  formatFileSize,
} from "@ui-sdk/react/file-input";
import type * as React from "react";
import { buttonVariants } from "./button";
import { cn } from "./cn";

export { createFileInputController, formatFileSize };

export function FileInput({ className, ...props }: React.ComponentProps<typeof FileInputPrimitive>) {
  return (
    <FileInputPrimitive
      data-slot="file-input"
      className={(state) =>
        cn("inline-flex flex-col gap-1.5", typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}

export function FileInputTrigger({
  className,
  ...props
}: React.ComponentProps<typeof FileInputTriggerPrimitive>) {
  return (
    <FileInputTriggerPrimitive
      data-slot="file-input-trigger"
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

export function FileInputDropzone({
  className,
  ...props
}: React.ComponentProps<typeof FileInputDropzonePrimitive>) {
  return (
    <FileInputDropzonePrimitive
      data-slot="file-input-dropzone"
      className={(state) =>
        cn(
          "rounded-[6px] border border-dashed border-te-ink/25 bg-paper p-3 text-center transition-colors",
          "data-[dragging]:border-te-orange data-[dragging]:bg-te-orange-soft/35",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function FileInputList({ className, ...props }: React.ComponentProps<typeof FileInputListPrimitive>) {
  return (
    <FileInputListPrimitive
      data-slot="file-input-list"
      className={(state) =>
        cn("flex flex-col gap-1", typeof className === "function" ? className(state) : className)
      }
      {...props}
    />
  );
}

export function FileInputItem({ className, ...props }: React.ComponentProps<typeof FileInputItemPrimitive>) {
  return (
    <FileInputItemPrimitive
      data-slot="file-input-item"
      className={(state) =>
        cn(
          "flex items-center justify-between gap-2 rounded-[4px] border border-te-ink/15 bg-white px-2.5 py-1 text-xs",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function FileInputItemRemove({
  className,
  ...props
}: React.ComponentProps<typeof FileInputItemRemovePrimitive>) {
  return (
    <FileInputItemRemovePrimitive
      data-slot="file-input-item-remove"
      className={(state) =>
        cn(
          "rounded-[3px] px-1.5 py-0.5 font-mono text-[10px] text-te-muted hover:bg-paper-2 hover:text-te-ink cursor-pointer",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}
