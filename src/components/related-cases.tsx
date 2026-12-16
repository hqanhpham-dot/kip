"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getDemoSession } from "@/lib/demo-session";
import { Badge } from "./staff-shell";
import { useT } from "@/components/lang-provider";

interface Rel { case_id: string; code: string; state: string; reason: string; level: "exact" | "partial"; matched: string; link_status: "related" | "unrelated" | null }

const REASON: Record<string, [string, string]> = { account: ["Same receiving account", "Trùng tài khoản nhận"], phone: ["Same phone number", "Trùng số điện thoại"], url: ["Same domain", "Trùng tên miền"] };
const LINK_LABEL: Record<"related" | "unrelated", [string, string]> = { related: ["Related", "Có liên quan"], unrelated: ["Not related", "Không liên quan"] };

/** Gợi ý hồ sơ có chung dấu hiệu, chỉ trong ngân hàng này. Nhân viên tự quyết định có liên quan hay không. */
export function RelatedCases({ caseId }: { caseId: string }) {
  const t = useT();
  const [rows, setRows] = useState<Rel[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [key, setKey] = useState(0);

  const load = useCallback(async () => {
    const { sb } = await getDemoSession();
    const { data, error } = await sb.rpc("related_cases", { p_case: caseId });
    return error ? null : ((data as Rel[]) ?? []);
  }, [caseId]);

  useEffect(() => {
    let alive = true;
    load().then((r) => { if (!alive) return; if (r) setRows(r); else setErr(t("Could not load suggestions.", "Chưa tải được gợi ý.")); });
    return () => { alive = false; };
  }, [load, key, t]);

  async function mark(other: string, status: Rel["link_status"]) {
    setErr(null);
    const { sb } = await getDemoSession();
    const { error } = await sb.rpc("set_case_link", { p_case: caseId, p_other: other, p_status: status });
    if (error) { setErr(t("Could not save.", "Chưa lưu được.")); return; }
    setKey((k) => k + 1);
  }

  return (
    <div>
      <p className="mt-1 text-xs text-ink-muted">{t("Fixed rules: same receiving account, same phone number, same domain. Only cases in this bank are checked. A shared sign does not mean anyone is a scammer; you decide whether the cases are related.", "Quy tắc cố định: trùng tài khoản nhận, trùng số điện thoại, trùng tên miền. Chỉ đối chiếu vụ việc trong ngân hàng này. Có dấu hiệu chung không có nghĩa ai đó là kẻ lừa đảo; bạn tự quyết định các vụ việc có liên quan hay không.")}</p>
      {err && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{err}</p>}
      {rows === null ? (!err && <p className="mt-2 text-sm text-ink-muted">{t("Searching…", "Đang tìm…")}</p>) : rows.length === 0 ? (
        <p className="mt-2 text-sm text-ink-muted">{t("No other case shares these signs.", "Không có vụ việc nào khác có chung dấu hiệu.")}</p>
      ) : (
        <ul className="mt-2 divide-y divide-line border-y border-line text-sm">
          {rows.map((r) => (
            <li key={`${r.case_id}-${r.reason}-${r.matched}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
              <Link href={`/staff/${r.case_id}`} className="font-semibold text-primary-ink underline-offset-2 hover:underline">{r.code}</Link>
              <span>{REASON[r.reason] ? t(...REASON[r.reason]) : r.reason}: <span className="break-all tabular-nums">{r.matched}</span></span>
              <Badge tone={r.level === "exact" ? "lookup" : "neutral"}>{r.level === "exact" ? t("Exact match", "Trùng khớp hoàn toàn") : t("Partial match (different receiving bank)", "Trùng một phần (khác ngân hàng nhận)")}</Badge>
              <span className="ml-auto flex items-center gap-1">
                {r.link_status && <span className="mr-1 text-xs text-ink-muted">{t("Marked:", "Đã đánh dấu:")} {t(...LINK_LABEL[r.link_status])}</span>}
                {(["related", "unrelated"] as const).map((s) => (
                  <button key={s} type="button" aria-pressed={r.link_status === s} onClick={() => mark(r.case_id, r.link_status === s ? null : s)}
                    className={`min-h-11 rounded-[6px] px-3 text-xs font-medium ring-1 ${r.link_status === s ? "bg-ink text-surface ring-ink" : "bg-surface ring-line-strong"}`}>{t(...LINK_LABEL[s])}</button>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
