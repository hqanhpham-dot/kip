"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useDemoSession } from "@/lib/demo-session";
import { ErrorBox, Loading, inputCls } from "@/components/ui";
import { Badge, StaffShell } from "@/components/staff-shell";
import { PRIORITY_LABEL, type CaseRow, type EventRow, type Priority, type TxRow } from "@/lib/case-types";
import { caseCompleteness, COMPLETENESS_LABEL, nextAction, openEscalation, overThreshold, QUEUE_LABEL, queueOf, waitingSince, type Queue, type ThresholdKind } from "@/lib/staff";
import { stageOf, STAGE_LABEL, type Stage } from "@/domain/case-state";
import { formatDateTime, formatVnd, waitedSince } from "@/lib/format";

interface Row { c: CaseRow; txs: TxRow[]; events: EventRow[]; queue: Queue; since: string; submittedAt: string | null; evidence: number; haystack: string }
type Owner = "all" | "mine" | "unassigned" | "over" | "escalated";
const OWNER_LABEL: Record<Owner, string> = { all: "All", mine: "Mine", unassigned: "Unassigned", over: "Over threshold", escalated: "Escalated to lead" };
const PRIO_RANK: Record<Priority, number> = { urgent: 0, high: 1, normal: 2 };
const digits = (s: string) => s.replace(/\D/g, "");
// Chuỗi để tìm: mã hồ sơ, 4 số cuối tài khoản chuyển, tài khoản nhận, mã giao dịch, dấu hiệu khách khai.
function haystackOf(c: CaseRow, txs: TxRow[], inds: { value_display: string; value_normalized: string }[]): string {
  return [c.code, ...txs.flatMap((t) => [t.sender_account_last4 ?? "", t.receiving_account ?? "", t.trace_code ?? ""]),
    ...inds.flatMap((i) => [i.value_display, i.value_normalized])].join(" ").toLowerCase();
}

export default function DanhSach() {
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
      <h1 className="text-xl font-semibold">Cases sent to Bank A (simulated)</h1>
      <p className="mt-1 text-sm text-ink-muted">Most urgent first. Each row shows what to do next.</p>
      <details className="mt-1 text-sm text-ink-muted">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-primary-ink">How the list is sorted</summary>
        <p className="max-w-3xl pb-2">Prioritised cases come first, then cases escalated to the lead, then cases over the internal wait threshold, then the longest waiting. The wait clock starts when it becomes the bank’s turn; opening a case or adding a note does not reset it. All interbank steps are manual records.</p>
      </details>
      {(() => {
        const n = (rows ?? []).filter((r) => overThreshold(r.c, r.events, th, now)).length;
        return n > 0 ? <p className="mt-2 text-sm"><Badge tone="danger">{n} {n === 1 ? "case" : "cases"} over the internal wait threshold</Badge> <Link href="/staff/settings" className="font-medium text-primary-ink underline underline-offset-2">View thresholds</Link></p> : null;
      })()}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label htmlFor="q" className="sr-only">Search cases</label>
        <input id="q" type="search" className={`${inputCls()} sm:max-w-sm`} value={q} onChange={(e) => setQ(e.target.value)}
          placeholder="Search case code, account, phone, link…" />
        <div className="flex flex-wrap gap-1" role="group" aria-label="Filter cases">
          {(Object.keys(OWNER_LABEL) as Owner[]).map((o) => (
            <button key={o} aria-pressed={owner === o} onClick={() => setOwner(o)}
              className={`min-h-11 whitespace-nowrap rounded-[6px] px-3 text-sm font-medium ring-1 ${owner === o ? "bg-ink text-surface ring-ink" : "bg-surface text-ink-body ring-line"}`}>{OWNER_LABEL[o]}</button>
          ))}
        </div>
      </div>
      <div role="tablist" className="mt-5 flex gap-1 overflow-x-auto border-b border-line">
        {(Object.keys(QUEUE_LABEL) as Queue[]).map((q) => (
          <button key={q} role="tab" aria-selected={tab === q} onClick={() => setTab(q)}
            className={`-mb-px min-h-11 whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${tab === q ? "border-primary-ink text-ink" : "border-transparent text-ink-muted"}`}>
            {QUEUE_LABEL[q]} <span className="tabular-nums text-ink-muted">{counts[q]}</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? <p className="py-10 text-center text-ink-muted">{q.trim() || owner !== "all" ? "No cases match. Try removing some filters." : "No cases in this view."}</p> : (
        <>
          {/* Máy tính: bảng dày kiểu công cụ vận hành */}
          <div className="mt-2 hidden overflow-x-auto md:block">
          <table className="w-full text-left text-[13px]">
            <thead className="text-[11px] uppercase tracking-wide text-ink-muted">
              <tr className="border-b border-line">
                {["Case", "Next action", "Waiting", "Transactions", "Form 01", "Evidence", "Status"].map((h) => <th key={h} className="whitespace-nowrap px-2.5 py-2 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => {
                const { c, txs, queue, since } = r;
                const comp = caseCompleteness(txs);
                const total = txs.reduce((s, t) => s + Number(t.amount_vnd), 0);
                const st = stageOf(c.state);
                return (
                  <tr key={c.id} className="border-b border-line bg-surface hover:bg-sunk">
                    <td className="whitespace-nowrap px-2.5 py-2.5 align-top">
                      <Link href={`/staff/${c.id}`} className="font-semibold text-primary-ink underline-offset-2 hover:underline">{c.code}</Link>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {c.priority !== "normal" && <PrioBadge p={c.priority} />}
                        {openEscalation(r.events) && <Badge tone="danger">Escalated</Badge>}
                        {c.filed_by === "on_behalf" && <Badge tone="neutral">On behalf</Badge>}
                        {!c.is_sample && <Badge tone="ok">Filed by you</Badge>}
                        {c.assigned_to === session.userId && <Badge tone="neutral">Yours</Badge>}
                      </div>
                    </td>
                    <td className="min-w-44 px-2.5 py-2.5 align-top font-semibold text-ink">{nextAction(c, queue, r.events)}</td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 align-top tabular-nums">{waitedSince(since, now)}<OverBadge o={overThreshold(c, r.events, th, now)} />
                      {r.submittedAt && <div className="mt-1 text-xs text-ink-muted">Sent to Kip {formatDateTime(r.submittedAt)}</div>}</td>
                    <td className="px-2.5 py-2.5 align-top">
                      <div className="font-semibold tabular-nums">{formatVnd(total)}</div>
                      <div className="text-ink-muted">{txs.length} {txs.length === 1 ? "transaction" : "transactions"}</div>
                      <div className="whitespace-nowrap text-ink-muted">to {txs[0]?.receiving_bank ?? "unknown bank"}</div>
                    </td>
                    <td className="px-2.5 py-2.5 align-top">
                      <Badge tone={comp.status === "complete" ? "ok" : comp.status === "bank_lookup" ? "lookup" : "missing"}>{COMPLETENESS_LABEL[comp.status]}</Badge>
                      {comp.detail.length > 0 && <div className="mt-1 text-xs text-ink-muted">{comp.detail.join(", ")}</div>}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 align-top tabular-nums">{r.evidence ? `${r.evidence} ${r.evidence === 1 ? "file" : "files"}` : <span className="text-ink-muted">None</span>}</td>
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
              const comp = caseCompleteness(txs);
              const total = txs.reduce((s, t) => s + Number(t.amount_vnd), 0);
              return (
                <li key={c.id}>
                  <Link href={`/staff/${c.id}`} className="block bg-surface px-3 py-3 active:bg-sunk">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-primary-ink">{c.code}</span>
                        {c.priority !== "normal" && <PrioBadge p={c.priority} />}
                        {openEscalation(r.events) && <Badge tone="danger">Escalated</Badge>}
                        {c.filed_by === "on_behalf" && <Badge tone="neutral">On behalf</Badge>}
                        {!c.is_sample && <Badge tone="ok">Filed by you</Badge>}
                        {c.assigned_to === session.userId && <Badge tone="neutral">Yours</Badge>}
                      </span>
                      <span className="text-right text-sm tabular-nums text-ink-muted">waiting {waitedSince(since, now)}<OverBadge o={overThreshold(c, r.events, th, now)} /></span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-ink">→ {nextAction(c, queue, r.events)}</p>
                    <div className="mt-1 flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-semibold tabular-nums">{formatVnd(total)}</span>
                      <StageBadge stage={stageOf(c.state)} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                      <span>Sent {r.submittedAt ? formatDateTime(r.submittedAt) : "—"}</span>·<span>{r.evidence ? `${r.evidence} evidence ${r.evidence === 1 ? "file" : "files"}` : "no evidence yet"}</span>·
                      <Badge tone={comp.status === "complete" ? "ok" : comp.status === "bank_lookup" ? "lookup" : "missing"}>{COMPLETENESS_LABEL[comp.status]}</Badge>
                    </div>

                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <details className="mt-6 text-xs text-ink-muted">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium text-primary-ink">What the labels mean</summary>
        <p>Sent to Kip: the customer sent it and the bank has not accepted it yet. Accepted: staff accepted the case. In progress: staff recorded sending a request to the receiving bank.</p>
        <p className="mt-1">Complete: all Form 01 fields are present. Internal lookup: the customer doesn’t know it but the bank can look it up, so it does not block handling. Missing: cannot proceed until the customer adds it.</p>
      </details>
    </StaffShell>
  );
}

function OverBadge({ o }: { o: { hours: number; over: number } | null }) {
  if (!o) return null;
  return <div className="mt-1"><Badge tone="danger">Over {o.hours} h threshold</Badge></div>;
}

function PrioBadge({ p }: { p: Priority }) {
  if (p === "normal") return <span className="text-xs text-ink-muted">{PRIORITY_LABEL[p]}</span>;
  return <Badge tone={p === "urgent" ? "danger" : "lookup"}>{PRIORITY_LABEL[p]}</Badge>;
}

function StageBadge({ stage }: { stage: Stage }) {
  const cls: Record<Stage, string> = {
    draft: "bg-sunk text-ink-muted", sent: "bg-sunk text-ink", accepted: "bg-primary-soft text-primary-ink",
    processing: "bg-primary text-[#090909]", needs_info: "bg-caution-soft text-caution-ink", declined: "bg-danger-soft text-danger-ink", closed: "bg-sunk text-ink-muted",
  };
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2 py-0.5 text-xs font-semibold ${cls[stage]}`}>{STAGE_LABEL[stage]}</span>;
}
