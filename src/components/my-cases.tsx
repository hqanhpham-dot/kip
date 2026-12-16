"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { getDemoSession } from "@/lib/demo-session";
import { statusPair, type CaseState } from "@/domain/case-state";
import { useLang } from "@/components/lang-provider";
import { tFor } from "@/lib/i18n";

/** Hồ sơ người xem đã gửi trên trình duyệt này (không gồm hồ sơ mẫu). */
export function MyCases() {
  const lang = useLang();
  const t = tFor(lang);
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
  if (wasReset) return <p role="status" className="mt-8 rounded-2xl bg-primary-soft px-4 py-3.5 text-sm text-primary-ink">{t("The demo was reset. You now have a new session with a new simulated bank.", "Đã đặt lại bản demo. Bạn có phiên mới với một ngân hàng mô phỏng mới.")}</p>;
  if (!rows.length) return null;
  return (
    <section className="mt-10">
      <h2 className="px-1 text-lg font-medium">{t("Your cases", "Vụ việc của bạn")}</h2>
      <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl bg-surface ring-1 ring-line">
        {rows.map((r) => (
          <li key={r.id}><Link href={`/case/${r.id}`} className="flex min-h-14 items-center justify-between gap-3 px-5 py-3 hover:bg-container-high">
            <span className="font-medium tabular-nums">{r.code}</span><span className="text-sm text-ink-muted">{t("Simulated bank:", "Ngân hàng mô phỏng:")} {statusPair(r.state, lang).bank.toLowerCase()}</span>
          </Link></li>
        ))}
      </ul>
    </section>
  );
}
