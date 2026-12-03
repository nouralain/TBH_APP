"use client";

import Link from "next/link";
import { forwardRef, useId } from "react";

const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(" ");

/* ---------------- Button ---------------- */

type Variant = "primary" | "stamp" | "secondary" | "ghost" | "danger";
const variants: Record<Variant, string> = {
  /** ink on paper: the default action */
  primary: "bg-fg text-bg hover:bg-fg/85",
  /** stamp red: the one action a page most wants (e.g. "Get your link") */
  stamp: "bg-accent text-accent-fg hover:bg-accent-hover",
  secondary: "border border-fg/25 text-fg hover:border-fg/45 hover:bg-fg/5",
  ghost: "text-fg hover:bg-fg/5",
  danger: "bg-danger text-bg hover:opacity-90",
};
const base =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; loading?: boolean };

export function Button({ variant = "primary", loading, className, children, disabled, ...props }: ButtonProps) {
  return (
    <button className={cx(base, variants[variant], className)} disabled={disabled || loading} {...props}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link href={href} className={cx(base, variants[variant], className)}>
      {children}
    </Link>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx("inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent", className)}
    />
  );
}

/* ---------------- Form fields ---------------- */

type FieldProps = {
  label: string;
  hint?: string;
  error?: string | null;
  counter?: { value: number; max: number };
};

const inputClass =
  "w-full rounded-md border border-border bg-surface px-3 py-2.5 text-fg placeholder:text-muted/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 disabled:opacity-60";

function FieldShell({
  id,
  label,
  hint,
  error,
  counter,
  children,
}: FieldProps & { id: string; children: React.ReactNode }) {
  const over = counter && counter.value > counter.max;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {counter && (
          <span className={cx("text-xs tabular-nums", over ? "text-danger" : "text-muted")} dir="ltr">
            {counter.value}/{counter.max}
          </span>
        )}
      </div>
      {children}
      {error ? (
        <p id={`${id}-msg`} className="text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-msg`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, FieldProps & React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ label, hint, error, counter, className, ...props }, ref) {
    const id = useId();
    return (
      <FieldShell id={id} label={label} hint={hint} error={error} counter={counter}>
        <input
          ref={ref}
          id={id}
          aria-invalid={!!error}
          aria-describedby={error || hint ? `${id}-msg` : undefined}
          className={cx(inputClass, error && "border-danger", className)}
          {...props}
        />
      </FieldShell>
    );
  },
);

export function Textarea({
  label,
  hint,
  error,
  counter,
  className,
  ...props
}: FieldProps & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} counter={counter}>
      <textarea
        id={id}
        aria-invalid={!!error}
        aria-describedby={error || hint ? `${id}-msg` : undefined}
        className={cx(inputClass, "min-h-32 resize-y", error && "border-danger", className)}
        {...props}
      />
    </FieldShell>
  );
}

export function Select({
  label,
  error,
  children,
  ...props
}: FieldProps & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return (
    <FieldShell id={id} label={label} error={error}>
      <select id={id} className={inputClass} {...props}>
        {children}
      </select>
    </FieldShell>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
  disabled,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cx(
          "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          checked ? "bg-accent" : "bg-border",
        )}
      >
        <span
          className={cx(
            "inline-block size-5 rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-5.5 rtl:-translate-x-5.5" : "translate-x-0.5 rtl:-translate-x-0.5",
          )}
        />
      </button>
    </div>
  );
}

/* ---------------- Layout bits ---------------- */

export function Card({ className, children }: { className?: string; children: React.ReactNode }) {
  // a sheet of letter paper
  return <div className={cx("rounded-sm border border-border/60 bg-surface p-5 shadow-letter sm:p-8", className)}>{children}</div>;
}

type Tone = "error" | "success" | "info" | "warning";
const tones: Record<Tone, string> = {
  error: "bg-danger-soft text-danger",
  success: "bg-success-soft text-success",
  info: "bg-accent-soft text-accent",
  warning: "bg-warning-soft text-warning",
};

export function Alert({ tone = "info", children }: { tone?: Tone; children: React.ReactNode }) {
  if (!children) return null;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cx("rounded-md px-3 py-2 text-sm", tones[tone])}>
      {children}
    </div>
  );
}

export function PageTitle({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-3xl font-medium tracking-tight">{children}</h1>
      {action}
    </div>
  );
}

export function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-[40vh] items-center justify-center text-muted">{children}</div>;
}

export { cx };
