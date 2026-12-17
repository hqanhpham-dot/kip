"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useDemoSession } from "@/lib/demo-session";
import { ErrorBox, Loading, inputCls } from "@/components/ui";
import { Badge, StaffShell } from "@/components/staff-shell";
import { labels, type CaseRow, type EventRow, type Priority, type TxRow } from "@/lib/case-types";
import { caseCompleteness, COMPLETENESS_LABEL, COMPLETENESS_LABEL_VI, nextAction, openEscalation, overThreshold, QUEUE_LABEL, QUEUE_LABEL_VI, queueOf, waitingSince, type Queue, type ThresholdKind } from "@/lib/staff";
import { stageLabel, stageOf, type Stage } from "@/domain/case-state";
import { useLang } from "@/components/lang-provider";
import { bankName, tFor } from "@/lib/i18n";
import { formatDateTime, formatVnd, waitedSince } from "@/lib/format";

interface Row { c: CaseRow; txs: TxRow[]; events: EventRow[]; queue: Queue; since: string; submittedAt: string | null; evidence: number; haystack: string }
type Owner = "all" | "mine" | "unassigned" | "over" | "escalated";
const OWNER_LABEL: Record<Owner, [string, string]> = { all: ["All", "Tất cả"], mine: ["Mine", "Của tôi"], unassigned: ["Unassigned", "Chưa ai nhận"], over: ["Over threshold", "Quá ngưỡng"], escalated: ["Escalated to lead", "Đã chuyển trưởng nhóm"] };
const PRIO_RANK: Record<Priority, number> = { urgent: 0, high: 1, normal: 2 };
const digits = (s: string) => s.replace(/\D/g, "");
// Chuỗi để tìm: mã hồ sơ, 4 số cuối tài khoản chuyển, tài khoản nhận, mã giao dịch, dấu hiệu khách khai.
function haystackOf(c: CaseRow, txs: TxRow[], inds: { value_display: string; value_normalized: string }[]): string {
  return [c.code, ...txs.flatMap((t) => [t.sender_account_last4 ?? "", t.receiving_account ?? "", t.trace_code ?? ""]),
    ...inds.flatMap((i) => [i.value_display, i.value_normalized])].join(" ").toLowerCase();
}

export default function DanhSach() {
  const lang = useLang();
  const t = tFor(lang);
  const QL = lang === "vi" ? QUEUE_LABEL_VI : QUEUE_LABEL;
  const CL = lang === "vi" ? COMPLETENESS_LABEL_VI : COMPLETENESS_LABEL;
  const { session, error } = useDemoSession();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [tab, setTab] = useState<Queue>("act");
  const [now, setNow] = useState(0);
  const [q, setQ] = useState("");
  const [th, setTh] = useState<Partial<Record<ThresholdKind, number>>>({});
  const [owner, setOwner] = useState<Owner>("all");

  useEffect(() => {
    if (!session) return;
    (async () => {
      const { sb, bankId } = session;
      // Lấy hồ sơ của ngân hàng trước, rồi chỉ tải dữ liệu của các hồ sơ đó (dùng index case_id),
      // thay vì để RLS lọc trên toàn bảng của mọi người xem demo.
      const [cs, ws] = await Promise.all([
        sb.from("cases").select("*").eq("bank_id", bankId).neq("state", "draft"),
        sb.from("wait_thresholds").select("kind, hours"),
      ]);
      const ids = ((cs.data as CaseRow[]) ?? []).map((c) => c.id);
      const none = { data: [] };
      const [ts, es, ev, is] = ids.length ? await Promise.all([
        sb.from("case_transactions").select("*").in("case_id", ids),
        sb.from("case_events").select("*").in("case_id", ids).order("id"),
        sb.from("evidence").select("case_id").in("case_id", ids),
        sb.from("case_indicators").select("case_id, value_display, value_normalized").in("case_id", ids),
      ]) : [none, none, none, none];
      const inds = (is.data as { case_id: string; value_display: string; value_normalized: string }[]) ?? [];
      const evCount = new Map<string, number>();
      ((ev.data as { case_id: string }[]) ?? []).forEach((r) => evCount.set(r.case_id, (evCount.get(r.case_id) ?? 0) + 1));
      const cases = (cs.data as CaseRow[]) ?? [];
      setNow(Date.now());
      setTh(Object.fromEntries(((ws.data as { kind: ThresholdKind; hours: number }[]) ?? []).map((w) => [w.kind, w.hours])));
      setRows(cases.map((c) => {
        const events = ((es.data as EventRow[]) ?? []).filter((e) => e.case_id === c.id);
        const txs = ((ts.data as TxRow[]) ?? []).filter((t) => t.case_id === c.id);
        return { c, txs, events, haystack: haystackOf(c, txs, inds.filter((i) => i.case_id === c.id)), queue: queueOf(c, events), since: waitingSince(c, events),
          submittedAt: events.find((e) => e.event === "case.submitted")?.created_at ?? null, evidence: evCount.get(c.id) ?? 0 };
      }));
    })();
  }, [session]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const num = digits(term);
    return (rows ?? []).filter((r) => {
      if (owner === "mine" && r.c.assigned_to !== session?.userId) return false;
      if (owner === "unassigned" && r.c.assigned_to) return false;
      if (owner === "over" && !overThreshold(r.c, r.events, th, now)) return false;
      if (owner === "escalated" && !openEscalation(r.events)) return false;
      if (!term) return true;
      return r.haystack.includes(term) || (num.length >= 3 && digits(r.haystack).includes(num));
    });
  }, [rows, q, owner, session, th, now]);
  const counts = useMemo(() => {
    const m: Record<Queue, number> = { act: 0, await_customer: 0, await_interbank: 0, done: 0 };
    filtered.forEach((r) => m[r.queue]++);
    return m;
  }, [filtered]);
  // Ưu tiên do nhân viên đặt (có lý do) đứng trước, rồi hồ sơ đang báo trưởng nhóm, rồi quá ngưỡng chờ nội bộ, rồi chờ lâu nhất.
  const shown = useMemo(() => {
    const over = (r: Row) => (overThreshold(r.c, r.events, th, now) ? 0 : 1);
    const esc = (r: Row) => (openEscalation(r.events) ? 0 : 1);
    return filtered.filter((r) => r.queue === tab)
      .sort((a, b) => PRIO_RANK[a.c.priority] - PRIO_RANK[b.c.priority] || esc(a) - esc(b) || over(a) - over(b) || a.since.localeCompare(b.since));
  }, [filtered, tab, th, now]);

  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!session || !rows) return <Loading />;

  return (
    <StaffShell>
      <h1 className="text-xl font-semibold">{t("Cases sent to", "Vụ việc gửi tới")} {bankName("Bank A (simulated)", lang)}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t("Most urgent first. Each row shows what to do next.", "Gấp nhất lên trước. Mỗi dòng ghi rõ việc cần làm tiếp.")}</p>
      <details className="mt-1 text-sm text-ink-muted">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-primary-ink">{t("How the list is sorted", "Danh sách được sắp xếp thế nào")}</summary>
        <p className="max-w-3xl pb-2">{t("Prioritised cases come first, then cases escalated to the lead, then cases over the internal wait threshold, then the longest waiting. The wait clock starts when it becomes the bank’s turn; opening a case or adding a note does not reset it. All interbank steps are manual records.", "Vụ việc được đặt ưu tiên đứng đầu, rồi đến vụ việc đã chuyển trưởng nhóm, rồi vụ việc quá ngưỡng chờ nội bộ, rồi vụ việc chờ lâu nhất. Đồng hồ chờ bắt đầu khi đến lượt ngân hàng; mở vụ việc hay thêm ghi chú không làm đồng hồ chạy lại. Mọi bước liên ngân hàng đều là ghi nhận thủ công.")}</p>
      </details>
      {(() => {
        const n = (rows ?? []).filter((r) => overThreshold(r.c, r.events, th, now)).length;
        return n > 0 ? <p className="mt-2 text-sm"><Badge tone="danger">{t(`${n} ${n === 1 ? "case" : "cases"} over the internal wait threshold`, `${n} vụ việc quá ngưỡng chờ nội bộ`)}</Badge> <Link href="/staff/settings" className="font-medium text-primary-ink underline underline-offset-2">{t("View thresholds", "Xem ngưỡng chờ")}</Link></p> : null;
      })()}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label htmlFor="q" className="sr-only">{t("Search cases", "Tìm vụ việc")}</label>
        <input id="q" type="search" className={`${inputCls()} sm:max-w-sm`} value={q} onChange={(e) => setQ(e.target.value)}
          placeholder={t("Search case code, account, phone, link…", "Tìm mã vụ việc, tài khoản, số điện thoại, đường link…")} />
        <div className="flex flex-wrap gap-1" role="group" aria-label={t("Filter cases", "Lọc vụ việc")}>
          {(Object.keys(OWNER_LABEL) as Owner[]).map((o) => (
            <button key={o} aria-pressed={owner === o} onClick={() => setOwner(o)}
              className={`min-h-11 whitespace-nowrap rounded-[6px] px-3 text-sm font-medium ring-1 ${owner === o ? "bg-ink text-surface ring-ink" : "bg-surface text-ink-body ring-line"}`}>{t(...OWNER_LABEL[o])}</button>
          ))}
        </div>
      </div>
      <div role="tablist" className="mt-5 flex gap-1 overflow-x-auto border-b border-line">
        {(Object.keys(QL) as Queue[]).map((q) => (
          <button key={q} role="tab" aria-selected={tab === q} onClick={() => setTab(q)}
            className={`-mb-px min-h-11 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${tab === q ? "border-primary-ink text-ink" : "border-transparent text-ink-muted"}`}>
            {QL[q]} <span className="tabular-nums text-ink-muted">{counts[q]}</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? <p className="py-10 text-center text-ink-muted">{q.trim() || owner !== "all" ? t("No cases match. Try removing some filters.", "Không có vụ việc nào khớp. Thử bỏ bớt bộ lọc.") : t("No cases in this view.", "Không có vụ việc nào ở mục này.")}</p> : (
        <>
          {/* Máy tính: bảng dày kiểu công cụ vận hành */}
          <div className="mt-2 hidden overflow-x-auto md:block">
          <table className="w-full text-left text-[13px]">
            <thead className="text-[11px] uppercase tracking-wide text-ink-muted">
              <tr className="border-b border-line">
                {(lang === "vi" ? ["Vụ việc", "Việc tiếp theo", "Đã chờ", "Giao dịch", "Mẫu 01", "Bằng chứng", "Trạng thái"] : ["Case", "Next action", "Waiting", "Transactions", "Form 01", "Evidence", "Status"]).map((h) => <th key={h} className="whitespace-nowrap px-2.5 py-2 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const { c, txs, queue, since } = r;
                const comp = caseCompleteness(txs, lang);
                const total = txs.reduce((s, t) => s + Number(t.amount_vnd), 0);
                const st = stageOf(c.state);
                return (
                  <tr key={c.id} className="border-b border-line bg-surface hover:bg-sunk">
                    <td className="whitespace-nowrap px-2.5 py-2.5 align-top">
                      <Link href={`/staff/${c.id}`} className="font-semibold text-primary-ink underline-offset-2 hover:underline">{c.code}</Link>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {c.priority !== "normal" && <PrioBadge p={c.priority} />}
                        {openEscalation(r.events) && <Badge tone="danger">{t("Escalated", "Đã chuyển lên")}</Badge>}
                        {c.filed_by === "on_behalf" && <Badge tone="neutral">{t("On behalf", "Khai hộ")}</Badge>}
                        {!c.is_sample && <Badge tone="ok">{t("Filed by you", "Bạn đã gửi")}</Badge>}
                        {c.assigned_to === session.userId && <Badge tone="neutral">{t("Yours", "Của bạn")}</Badge>}
                      </div>
                    </td>
                    <td className="min-w-44 px-2.5 py-2.5 align-top font-semibold text-ink">{nextAction(c, queue, r.events, lang)}</td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 align-top tabular-nums">{waitedSince(since, now, lang)}<OverBadge o={overThreshold(c, r.events, th, now)} />
                      {r.submittedAt && <div className="mt-1 text-xs text-ink-muted">{t("Sent to Kip", "Gửi lên Kip")} {formatDateTime(r.submittedAt, lang)}</div>}</td>
                    <td className="px-2.5 py-2.5 align-top">
                      <div className="font-semibold tabular-nums">{formatVnd(total, lang)}</div>
                      <div className="text-ink-muted">{t(`${txs.length} ${txs.length === 1 ? "transaction" : "transactions"}`, `${txs.length} giao dịch`)}</div>
                      <div className="whitespace-nowrap text-ink-muted">{t("to", "tới")} {txs[0]?.receiving_bank ?? t("unknown bank", "chưa rõ ngân hàng")}</div>
                    </td>
                    <td className="px-2.5 py-2.5 align-top">
                      <Badge tone={comp.status === "complete" ? "ok" : comp.status === "bank_lookup" ? "lookup" : "missing"}>{CL[comp.status]}</Badge>
                      {comp.detail.length > 0 && <div className="mt-1 text-xs text-ink-muted">{comp.detail.join(", ")}</div>}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 align-top tabular-nums">{r.evidence ? t(`${r.evidence} ${r.evidence === 1 ? "file" : "files"}`, `${r.evidence} tệp`) : <span className="text-ink-muted">{t("None", "Chưa có")}</span>}</td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 align-top"><StageBadge stage={st} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>

          {/* Điện thoại: mỗi hồ sơ một dòng thẻ */}
          <ul className="mt-2 divide-y divide-line border-y border-line md:hidden">
            {shown.map((r) => {
              const { c, txs, queue, since } = r;
              const comp = caseCompleteness(txs, lang);
              const total = txs.reduce((s, t) => s + Number(t.amount_vnd), 0);
              return (
                <li key={c.id}>
                  <Link href={`/staff/${c.id}`} className="block bg-surface px-3 py-3 active:bg-sunk">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-primary-ink">{c.code}</span>
                        {c.priority !== "normal" && <PrioBadge p={c.priority} />}
                        {openEscalation(r.events) && <Badge tone="danger">{t("Escalated", "Đã chuyển lên")}</Badge>}
                        {c.filed_by === "on_behalf" && <Badge tone="neutral">{t("On behalf", "Khai hộ")}</Badge>}
                        {!c.is_sample && <Badge tone="ok">{t("Filed by you", "Bạn đã gửi")}</Badge>}
                        {c.assigned_to === session.userId && <Badge tone="neutral">{t("Yours", "Của bạn")}</Badge>}
                      </span>
                      <span className="text-right text-sm tabular-nums text-ink-muted">{t("waiting", "đã chờ")} {waitedSince(since, now, lang)}<OverBadge o={overThreshold(c, r.events, th, now)} /></span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-ink">→ {nextAction(c, queue, r.events, lang)}</p>
                    <div className="mt-1 flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-semibold tabular-nums">{formatVnd(total, lang)}</span>
                      <StageBadge stage={stageOf(c.state)} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                      <span>{t("Sent", "Gửi lúc")} {r.submittedAt ? formatDateTime(r.submittedAt, lang) : "—"}</span>·<span>{r.evidence ? t(`${r.evidence} evidence ${r.evidence === 1 ? "file" : "files"}`, `${r.evidence} tệp bằng chứng`) : t("no evidence yet", "chưa có bằng chứng")}</span>·
                      <Badge tone={comp.status === "complete" ? "ok" : comp.status === "bank_lookup" ? "lookup" : "missing"}>{CL[comp.status]}</Badge>
                    </div>

                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <details className="mt-6 text-xs text-ink-muted">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-primary-ink">{t("What the labels mean", "Ý nghĩa các nhãn")}</summary>
        <p>{t("Sent to Kip: the customer sent it and the bank has not accepted it yet. Accepted: staff accepted the case. In progress: staff recorded sending a request to the receiving bank.", "Đã gửi lên Kip: khách đã gửi, ngân hàng chưa tiếp nhận. Đã tiếp nhận: nhân viên đã tiếp nhận vụ việc. Đang xử lý: nhân viên đã ghi nhận gửi yêu cầu sang ngân hàng nhận tiền.")}</p>
        <p className="mt-1">{t("Complete: all Form 01 fields are present. Internal lookup: the customer doesn’t know it but the bank can look it up, so it does not block handling. Missing: cannot proceed until the customer adds it.", "Đủ: có đủ các mục của Mẫu 01. Tra cứu nội bộ: khách không biết nhưng ngân hàng tra được, nên không chặn việc xử lý. Thiếu: chưa xử lý tiếp được cho đến khi khách bổ sung.")}</p>
      </details>
    </StaffShell>
  );
}

function OverBadge({ o }: { o: { hours: number; over: number } | null }) {
  const t = tFor(useLang());
  if (!o) return null;
  return <div className="mt-1"><Badge tone="danger">{t(`Over ${o.hours} h threshold`, `Quá ngưỡng ${o.hours} giờ`)}</Badge></div>;
}

function PrioBadge({ p }: { p: Priority }) {
  const L = labels(useLang());
  if (p === "normal") return <span className="text-xs text-ink-muted">{L.PRIORITY_LABEL[p]}</span>;
  return <Badge tone={p === "urgent" ? "danger" : "lookup"}>{L.PRIORITY_LABEL[p]}</Badge>;
}

function StageBadge({ stage }: { stage: Stage }) {
  const lang = useLang();
  const cls: Record<Stage, string> = {
    draft: "bg-sunk text-ink-muted", sent: "bg-sunk text-ink", accepted: "bg-primary-soft text-primary-ink",
    processing: "bg-primary text-[#090909]", needs_info: "bg-caution-soft text-caution-ink", declined: "bg-danger-soft text-danger-ink", closed: "bg-sunk text-ink-muted",
  };
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2 py-0.5 text-xs font-semibold ${cls[stage]}`}>{stageLabel(stage, lang)}</span>;
}
