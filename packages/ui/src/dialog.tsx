"use client";

import {
  AlertDialogBackdrop as AlertDialogBackdropPrimitive,
  AlertDialogClose as AlertDialogClosePrimitive,
  AlertDialogContent as AlertDialogContentPrimitive,
  AlertDialogDescription as AlertDialogDescriptionPrimitive,
  AlertDialog as AlertDialogPrimitive,
  AlertDialogTitle as AlertDialogTitlePrimitive,
  AlertDialogTrigger as AlertDialogTriggerPrimitive,
  confirm,
  createAlertDialogController,
  createConfirm,
} from "@ui-sdk/react/alert-dialog";
import {
  createDialogController,
  DialogBackdrop as DialogBackdropPrimitive,
  DialogClose as DialogClosePrimitive,
  DialogContent as DialogContentPrimitive,
  DialogDescription as DialogDescriptionPrimitive,
  Dialog as DialogPrimitive,
  DialogTitle as DialogTitlePrimitive,
  DialogTrigger as DialogTriggerPrimitive,
} from "@ui-sdk/react/dialog";
import type * as React from "react";
import { buttonVariants } from "./button";
import { cn } from "./cn";

export { confirm, createAlertDialogController, createConfirm, createDialogController };

export const Dialog = DialogPrimitive;
export const DialogTrigger = DialogTriggerPrimitive;

export function DialogBackdrop({
  className,
  ...props
}: React.ComponentProps<typeof DialogBackdropPrimitive>) {
  return (
    <DialogBackdropPrimitive
      data-slot="dialog-backdrop"
      className={(state) =>
        cn(
          "fixed inset-0 z-50 bg-te-ink/35 backdrop-blur-[1px]",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function DialogContent({ className, ...props }: React.ComponentProps<typeof DialogContentPrimitive>) {
  return (
    <DialogContentPrimitive
      data-slot="dialog-content"
      className={(state) =>
        cn(
          "fixed top-1/2 left-1/2 z-50 w-[min(460px,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-[8px] border border-te-ink/20 bg-paper p-4 text-te-ink shadow-[var(--shadow-te)] outline-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogTitlePrimitive>) {
  return (
    <DialogTitlePrimitive
      data-slot="dialog-title"
      className={cn("font-mono text-xs font-bold uppercase tracking-[0.06em] text-te-ink", className)}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof DialogDescriptionPrimitive>) {
  return (
    <DialogDescriptionPrimitive
      data-slot="dialog-description"
      className={cn("mt-1.5 text-xs leading-relaxed text-te-ink-2", className)}
      {...props}
    />
  );
}

export function DialogClose({ className, ...props }: React.ComponentProps<typeof DialogClosePrimitive>) {
  return (
    <DialogClosePrimitive
      data-slot="dialog-close"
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

export const AlertDialog = AlertDialogPrimitive;
export const AlertDialogTrigger = AlertDialogTriggerPrimitive;

export function AlertDialogBackdrop({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogBackdropPrimitive>) {
  return (
    <AlertDialogBackdropPrimitive
      data-slot="alert-dialog-backdrop"
      className={(state) =>
        cn(
          "fixed inset-0 z-50 bg-te-ink/40 backdrop-blur-[1px]",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function AlertDialogContent({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogContentPrimitive>) {
  return (
    <AlertDialogContentPrimitive
      data-slot="alert-dialog-content"
      className={(state) =>
        cn(
          "fixed top-1/2 left-1/2 z-50 w-[min(420px,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-[8px] border border-te-ink/25 bg-paper p-4 text-te-ink shadow-[var(--shadow-te)] outline-none",
          typeof className === "function" ? className(state) : className,
        )
      }
      {...props}
    />
  );
}

export function AlertDialogTitle({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogTitlePrimitive>) {
  return (
    <AlertDialogTitlePrimitive
      data-slot="alert-dialog-title"
      className={cn("font-mono text-xs font-bold uppercase tracking-[0.06em] text-te-ink", className)}
      {...props}
    />
  );
}

export function AlertDialogDescription({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogDescriptionPrimitive>) {
  return (
    <AlertDialogDescriptionPrimitive
      data-slot="alert-dialog-description"
      className={cn("mt-1.5 text-xs leading-relaxed text-te-ink-2", className)}
      {...props}
    />
  );
}

export function AlertDialogClose({
  className,
  ...props
}: React.ComponentProps<typeof AlertDialogClosePrimitive>) {
  return (
    <AlertDialogClosePrimitive
      data-slot="alert-dialog-close"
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
