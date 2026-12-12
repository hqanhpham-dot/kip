"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { getDemoSession } from "@/lib/demo-session";
import { statusPair, type CaseState } from "@/domain/case-state";

/** Hồ sơ người xem đã gửi trên trình duyệt này (không gồm hồ sơ mẫu). */
export function MyCases() {
  const [rows, setRows] = useState<{ id: string; code: string; state: CaseState }[]>([]);
  const [wasReset, setWasReset] = useState(false);
  useEffect(() => {
    const reset = sessionStorage.getItem("kip-da-dat-lai");
    sessionStorage.removeItem("kip-da-dat-lai");
    getDemoSession().then(async ({ sb, userId }) => {
      if (reset) setWasReset(true);
      const { data } = await sb.from("cases").select("id, code, state").eq("customer_user_id", userId).neq("state", "draft").order("created_at", { ascending: false });
      setRows((data as typeof rows) ?? []);
    }).catch(() => {});
  }, []);
  if (wasReset) return <p role="status" className="mt-8 rounded-2xl bg-primary-soft px-4 py-3.5 text-sm text-primary-ink">Đã đặt lại bản demo. Bạn đang có một phiên mới với ngân hàng mô phỏng mới.</p>;
  if (!rows.length) return null;
  return (
    <section className="mt-10">
      <h2 className="px-1 text-lg font-medium">Hồ sơ của bạn</h2>
      <ul className="mt-3 divide-y divide-surface overflow-hidden rounded-[28px] bg-container">
        {rows.map((r) => (
          <li key={r.id}><Link href={`/ho-so/${r.id}`} className="flex min-h-14 items-center justify-between gap-3 px-5 py-3 hover:bg-container-high">
            <span className="font-medium tabular-nums">{r.code}</span><span className="text-sm text-ink-muted">Ngân hàng mô phỏng: {statusPair(r.state).bank.toLowerCase()}</span>
          </Link></li>
        ))}
      </ul>
    </section>
  );
}
