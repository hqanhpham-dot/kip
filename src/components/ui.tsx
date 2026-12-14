import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

// Nút viên thuốc kiểu Material; trong khung nhân viên (.staff) vẫn bo 6px cho gọn.
const base = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-base font-medium transition-colors active:scale-[0.99] disabled:cursor-not-allowed [.staff_&]:rounded-[6px] [.staff_&]:px-5";
export const btn = {
  primary: `${base} bg-primary text-on-primary hover:bg-primary-hover disabled:bg-sunk disabled:text-ink-faint`,
  secondary: `${base} bg-surface text-primary-ink ring-1 ring-line-strong hover:bg-container disabled:text-ink-faint disabled:ring-line [.staff_&]:text-ink`,
  /** Việc phụ, ít nổi: chữ teal, không viền (đổi người phụ trách, ưu tiên…). */
  quiet: `${base} px-3 text-primary-ink hover:bg-container disabled:text-ink-faint [.staff_&]:px-3`,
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
      <label htmlFor={id} className="block text-sm font-medium text-ink">{label}</label>
      {hint && <p id={`${id}-hint`} className="mt-1 text-sm text-ink-muted">{hint}</p>}
      <div className="mt-2">{children}</div>
      {error && <p id={`${id}-err`} role="alert" className="mt-2 text-sm font-medium text-danger-ink">{error}</p>}
    </div>
  );
}

export const inputCls = (state: "default" | "error" | "ok" = "default") =>
  `w-full min-h-12 rounded-xl bg-surface px-4 [.staff_&]:rounded-[6px] text-base text-ink placeholder:text-ink-faint outline-none disabled:bg-sunk disabled:text-ink-faint ${
    state === "error" ? "ring-2 ring-danger" : state === "ok" ? "ring-[1.5px] ring-primary-ink" : "ring-1 ring-line-strong focus:ring-2 focus:ring-primary-ink"
  }`;

export function Chip({ on, children, ...p }: ComponentProps<"button"> & { on: boolean }) {
  return (
    <button type="button" aria-pressed={on} {...p}
      className={`min-h-11 rounded-full px-4 text-sm font-medium transition-colors ${on ? "bg-primary-soft text-primary-ink ring-[1.5px] ring-primary-ink" : "bg-surface text-ink-body ring-1 ring-line-strong hover:bg-container"}`}>
      {children}
    </button>
  );
}

export function Note({ tone = "caution", children }: { tone?: "caution" | "danger" | "info"; children: ReactNode }) {
  const cls = tone === "danger" ? "bg-danger-soft text-danger-ink" : tone === "info" ? "bg-primary-soft text-primary-ink" : "bg-caution-soft text-caution-ink";
  return <div className={`mt-5 fade-in rounded-2xl px-4 py-3.5 text-sm leading-relaxed [.staff_&]:rounded-[6px] ${cls}`}>{children}</div>;
}

export function Back({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink">← {children}</Link>;
}

export function Steps({ at, total }: { at: number; total: number }) {
  return (
    <div className="flex items-center gap-3" aria-label={`Step ${at} of ${total}`}>
      <div className="flex flex-1 gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < at ? "bg-primary" : "bg-container-high"}`} />
        ))}
      </div>
      <span className="text-sm text-ink-muted">Step {at}/{total}</span>
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return <p className="flex min-h-[100svh] items-start justify-center gap-2.5 px-5 py-10 text-ink-muted" role="status">
      <span aria-hidden="true" className="mt-0.5 size-5 flex-none animate-spin rounded-full border-2 border-line border-t-primary-ink motion-reduce:animate-none" />{label}
    </p>;
}
export function ErrorBox({ children }: { children: ReactNode }) {
  return <div role="alert" className="mx-auto my-8 max-w-md rounded-2xl bg-danger-soft px-5 py-4 text-danger-ink">
      <p className="font-medium">Something went wrong</p>
      <div className="mt-1 text-sm">{children}</div>
      <p className="mt-2 text-sm">Reload the page to try again. If it keeps happening, reset the demo on the <Link href="/about#reset" className="font-medium underline">About</Link> page.</p>
    </div>;
}

/** Khối nội dung kiểu ví điện tử: nền màu nhạt, bo tròn lớn, không viền. */
export const card = "rounded-2xl bg-surface ring-1 ring-line [.staff_&]:rounded-[6px]";
export function SectionTitle({ id, children, className = "" }: { id?: string; children: ReactNode; className?: string }) {
  return <h2 id={id} className={`mt-10 px-1 text-lg font-medium text-ink ${className}`}>{children}</h2>;
}
