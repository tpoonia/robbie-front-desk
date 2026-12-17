"use client";
import Link from "next/link";
import { forwardRef } from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { Loader2 } from "lucide-react";

export function cn(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type Variant = "primary" | "brass" | "ghost" | "outline" | "danger";
const variants: Record<Variant, string> = {
  primary: "bg-ink text-white hover:bg-ink-2 shadow-sm",
  brass: "bg-brass text-white hover:bg-brass-2 shadow-sm",
  ghost: "text-ink hover:bg-paper-2",
  outline: "border border-line bg-white text-ink hover:border-ink-soft/40 hover:bg-paper",
  danger: "bg-bad text-white hover:brightness-110 shadow-sm",
};

interface BtnProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: Variant;
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  icon?: React.ReactNode;
  children?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button(
  { variant = "primary", size = "md", loading, icon, children, className, disabled, ...rest },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      whileTap={{ scale: 0.97 }}
      disabled={disabled || loading}
      className={cn(
        "inline-flex min-h-11 select-none items-center justify-center gap-2 rounded-xl font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-55",
        size === "sm" ? "px-3 text-sm" : size === "lg" ? "px-6 text-base" : "px-4 text-sm",
        variants[variant],
        className,
      )}
      {...rest}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </motion.button>
  );
});

export function ButtonLink({ href, variant = "primary", icon, children, className }: { href: string; variant?: Variant; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition-colors", variants[variant], className)}>
      {icon}
      {children}
    </Link>
  );
}

export function Card({ className, children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("rounded-2xl border border-line/80 bg-white shadow-card", className)} {...rest}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, count, action }: { children: React.ReactNode; count?: number; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.08em] text-ink-soft">
        {children}
        {count !== undefined && <span className="rounded-full bg-paper-2 px-2 py-0.5 text-xs font-semibold tracking-normal text-ink-soft">{count}</span>}
      </h2>
      {action}
    </div>
  );
}

export function Field({ label, hint, error, htmlFor, children, className }: { label: string; hint?: string; error?: string; htmlFor: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1.5 text-sm text-bad">{error}</p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="mt-1.5 text-sm text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export const inputClass =
  "block w-full min-h-11 rounded-xl border border-line bg-white px-3.5 py-2.5 text-ink placeholder:text-muted/70 shadow-[inset_0_1px_2px_rgb(19_32_58/0.04)] transition focus:border-brass focus:outline-none focus:ring-4 focus:ring-brass/15 aria-[invalid=true]:border-bad";

export function EmptyState({ icon, title, body }: { icon: React.ReactNode; title: string; body?: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-white/60 px-6 py-10 text-center">
      <div className="mb-3 grid size-11 place-items-center rounded-full bg-paper-2 text-ink-soft">{icon}</div>
      <p className="font-medium">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-muted">{body}</p>}
    </div>
  );
}
