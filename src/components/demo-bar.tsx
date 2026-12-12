"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Thanh nhỏ dưới banner mô phỏng: cho người xem biết đang ở vai nào và đổi vai một chạm.
 * Không thay banner (banner bắt buộc, câu chữ cố định).
 */
export function DemoBar() {
  const path = usePathname();
  const staff = path.startsWith("/nhan-vien");
  return (
    <nav aria-label="Điều hướng bản demo" className="print:hidden flex w-full items-center justify-between gap-3 border-b border-line bg-surface px-4 py-1.5 text-sm">
      <span className="truncate text-ink-muted">Vai: <b className="font-medium text-ink">{staff ? "Nhân viên (mô phỏng)" : "Khách"}</b></span>
      <span className="flex flex-none items-center gap-4">
        <Link href="/#thu-demo" className="inline-flex min-h-9 items-center font-medium text-primary-ink">Hướng dẫn</Link>
        <Link href={staff ? "/" : "/nhan-vien"} className="inline-flex min-h-9 items-center font-medium text-primary-ink">{staff ? "Sang vai khách" : "Sang nhân viên"}</Link>
      </span>
    </nav>
  );
}
