import Link from "next/link";
import type { ReactNode } from "react";

/** Khung màn nhân viên: dày thông tin, bo góc 6px, bảng thật (Phase 4). */
export function StaffShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 bg-paper">
      <aside className="hidden w-56 flex-none border-r border-line bg-surface px-4 py-5 lg:block">
        <p className="font-semibold">Kịp</p>
        <p className="text-sm text-ink-muted">Ngân hàng A (mô phỏng)</p>
        <nav className="mt-6 text-sm">
          <Link href="/nhan-vien" className="block rounded-md bg-primary-soft px-3 py-2 font-medium text-primary-ink">Hồ sơ</Link>
        </nav>
        <div className="mt-10 border-t border-line pt-4 text-sm">
          <p className="font-medium">Nhân viên Mẫu</p>
          <p className="text-ink-muted">Bộ phận tra soát</p>
          <Link href="/" className="mt-4 block text-primary-ink underline">Về vai khách</Link>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-5 lg:px-8">{children}</main>
    </div>
  );
}

export function Badge({ tone, children }: { tone: "ok" | "lookup" | "missing" | "neutral" | "danger"; children: ReactNode }) {
  const cls = { ok: "bg-primary-soft text-primary-ink", lookup: "bg-caution-soft text-caution-ink", missing: "bg-danger-soft text-danger-ink",
    neutral: "bg-sunk text-ink-body", danger: "bg-danger-soft text-danger-ink" }[tone];
  return <span className={`inline-block whitespace-nowrap rounded-[6px] px-2 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>;
}
