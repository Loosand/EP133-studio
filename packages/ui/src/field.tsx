import type * as React from "react";
import { cn } from "./cn";

export type FieldProps = React.HTMLAttributes<HTMLDivElement>;

/** Form field vertical stack pairing label, control, helper description, and error state. */
export function Field({ className, ...props }: FieldProps) {
  return <div data-slot="field" className={cn("flex flex-col gap-1.5", className)} {...props} />;
}

export type FieldLabelProps = React.LabelHTMLAttributes<HTMLLabelElement> & {
  required?: boolean;
};

/** Precision monospace uppercase field label. */
export function FieldLabel({ className, children, required, ...props }: FieldLabelProps) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: FieldLabel is paired with its control via htmlFor by the caller.
    <label
      data-slot="field-label"
      className={cn(
        "inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-te-ink-2 select-none",
        className,
      )}
      {...props}
    >
      {children}
      {required ? (
        <span className="text-te-orange" aria-hidden="true">
          *
        </span>
      ) : null}
    </label>
  );
}

export type FieldDescriptionProps = React.HTMLAttributes<HTMLParagraphElement>;

/** Muted helper hint beneath a form control. */
export function FieldDescription({ className, ...props }: FieldDescriptionProps) {
  return (
    <p
      data-slot="field-description"
      className={cn("text-[11px] leading-snug text-te-muted", className)}
      {...props}
    />
  );
}

export type FieldErrorProps = React.HTMLAttributes<HTMLParagraphElement>;

/** Validation error message announced as an alert beneath a form control. */
export function FieldError({ className, ...props }: FieldErrorProps) {
  return (
    <p
      data-slot="field-error"
      role="alert"
      className={cn("font-mono text-[10.5px] font-medium text-te-red", className)}
      {...props}
    />
  );
}
