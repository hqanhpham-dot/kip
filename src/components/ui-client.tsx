"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useT } from "@/components/lang-provider";

export function Steps({ at, total }: { at: number; total: number }) {
  const t = useT();
  return (
    <div className="flex items-center gap-3" aria-label={t(`Step ${at} of ${total}`, `Bước ${at}/${total}`)}>
      <div className="flex flex-1 gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < at ? "bg-primary" : "bg-container-high"}`} />
        ))}
      </div>
      <span className="text-sm text-ink-muted">{t("Step", "Bước")} {at}/{total}</span>
    </div>
  );
}

export function Loading({ label }: { label?: string }) {
  const t = useT();
  return <p className="flex min-h-[100svh] items-start justify-center gap-2.5 px-5 py-10 text-ink-muted" role="status">
      <span aria-hidden="true" className="mt-0.5 size-5 flex-none animate-spin rounded-full border-2 border-line border-t-primary-ink motion-reduce:animate-none" />{label ?? t("Loading…", "Đang tải…")}
    </p>;
}

export function ErrorBox({ children }: { children: ReactNode }) {
  const t = useT();
  return <div role="alert" className="mx-auto my-8 max-w-md rounded-2xl bg-danger-soft px-5 py-4 text-danger-ink">
      <p className="font-medium">{t("Something went wrong", "Có lỗi xảy ra")}</p>
      <div className="mt-1 text-sm">{children}</div>
      <p className="mt-2 text-sm">{t(<>Reload the page to try again. If it keeps happening, reset the demo on the <Link href="/about#reset" className="font-medium underline">About</Link> page.</>, <>Tải lại trang để thử lại. Nếu vẫn lỗi, hãy đặt lại bản demo ở trang <Link href="/about#reset" className="font-medium underline">Giới thiệu</Link>.</>)}</p>
    </div>;
}
