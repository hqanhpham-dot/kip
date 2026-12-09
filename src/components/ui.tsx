import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const base = "inline-flex min-h-12 items-center justify-center rounded-lg px-5 text-base font-semibold transition-colors disabled:cursor-not-allowed";
export const btn = {
  primary: `${base} bg-primary text-on-primary hover:bg-primary-hover disabled:bg-sunk disabled:text-ink-faint`,
  secondary: `${base} border border-line-strong bg-surface text-ink hover:bg-sunk disabled:text-ink-faint`,
  danger: `${base} bg-danger text-white hover:bg-danger-ink disabled:bg-sunk disabled:text-ink-faint`,
  link: "font-medium text-primary-ink underline underline-offset-2",
};

export function Button({ variant = "primary", className = "", ...p }: ComponentProps<"button"> & { variant?: keyof typeof btn }) {
  return <button className={`${btn[variant]} ${className}`} {...p} />;
}
export function ButtonLink({ variant = "primary", className = "", ...p }: ComponentProps<typeof Link> & { variant?: keyof typeof btn }) {
  return <Link className={`${btn[variant]} ${className}`} {...p} />;
}

export function Field({ label, hint, error, children, id }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode; id: string }) {
  return (
    <div className="mt-5">
      <label htmlFor={id} className="block text-sm font-semibold text-ink">{label}</label>
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-ink-muted">{hint}</p>}
      <div className="mt-2">{children}</div>
      {error && <p id={`${id}-err`} role="alert" className="mt-2 text-sm font-medium text-danger-ink">{error}</p>}
    </div>
  );
}

export const inputCls = (state: "default" | "error" | "ok" = "default") =>
  `w-full min-h-12 rounded-lg bg-surface px-4 text-base text-ink placeholder:text-ink-faint outline-none disabled:bg-sunk disabled:text-ink-faint ${
    state === "error" ? "ring-2 ring-danger" : state === "ok" ? "ring-[1.5px] ring-primary-ink" : "ring-1 ring-line-strong focus:ring-2 focus:ring-primary-ink"
  }`;

export function Chip({ on, children, ...p }: ComponentProps<"button"> & { on: boolean }) {
  return (
    <button type="button" aria-pressed={on} {...p}
      className={`min-h-11 rounded-full px-4 text-sm font-medium ${on ? "bg-primary-soft text-primary-ink ring-[1.5px] ring-primary-ink" : "bg-surface text-ink-body ring-1 ring-line-strong"}`}>
      {children}
    </button>
  );
}

export function Note({ tone = "caution", children }: { tone?: "caution" | "danger" | "info"; children: ReactNode }) {
  const cls = tone === "danger" ? "bg-danger-soft text-danger-ink" : tone === "info" ? "bg-primary-soft text-primary-ink" : "bg-caution-soft text-caution-ink";
  return <div className={`mt-5 rounded-lg px-4 py-3 text-sm leading-relaxed ${cls}`}>{children}</div>;
}

export function Back({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink">← {children}</Link>;
}

export function Steps({ at, total }: { at: number; total: number }) {
  return (
    <div className="flex items-center gap-3" aria-label={`Bước ${at} trên ${total}`}>
      <div className="flex flex-1 gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-1 flex-1 rounded-sm ${i < at ? "bg-primary" : "bg-line"}`} />
        ))}
      </div>
      <span className="text-sm text-ink-muted">Bước {at}/{total}</span>
    </div>
  );
}

export function Loading({ label = "Đang tải…" }: { label?: string }) {
  return <p className="px-5 py-10 text-center text-ink-muted" role="status">{label}</p>;
}
export function ErrorBox({ children }: { children: ReactNode }) {
  return <div role="alert" className="mx-5 my-8 rounded-lg bg-danger-soft px-4 py-3 text-danger-ink">{children}</div>;
}
