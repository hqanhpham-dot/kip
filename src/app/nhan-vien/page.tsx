"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useDemoSession } from "@/lib/demo-session";
import { ErrorBox, Loading } from "@/components/ui";
import { Badge, StaffShell } from "@/components/staff-shell";
import type { CaseRow, EventRow, TxRow } from "@/lib/case-types";
import { caseCompleteness, COMPLETENESS_LABEL, nextAction, QUEUE_LABEL, queueOf, waitingSince, type Queue } from "@/lib/staff";
import { stageOf, STAGE_LABEL, type Stage } from "@/domain/case-state";
import { formatDateTime, formatVnd, waitedSince } from "@/lib/format";

interface Row { c: CaseRow; txs: TxRow[]; events: EventRow[]; queue: Queue; since: string; submittedAt: string | null; evidence: number }

export default function DanhSach() {
  const { session, error } = useDemoSession();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [tab, setTab] = useState<Queue>("act");
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!session) return;
    (async () => {
      const { sb, bankId } = session;
      const [cs, ts, es, ev] = await Promise.all([
        sb.from("cases").select("*").eq("bank_id", bankId).neq("state", "draft"),
        sb.from("case_transactions").select("*"),
        sb.from("case_events").select("*").order("id"),
        sb.from("evidence").select("case_id"),
      ]);
      const evCount = new Map<string, number>();
      ((ev.data as { case_id: string }[]) ?? []).forEach((r) => evCount.set(r.case_id, (evCount.get(r.case_id) ?? 0) + 1));
      const cases = (cs.data as CaseRow[]) ?? [];
      setNow(Date.now());
      setRows(cases.map((c) => {
        const events = ((es.data as EventRow[]) ?? []).filter((e) => e.case_id === c.id);
        return { c, txs: ((ts.data as TxRow[]) ?? []).filter((t) => t.case_id === c.id), events, queue: queueOf(c, events), since: waitingSince(c, events),
          submittedAt: events.find((e) => e.event === "case.submitted")?.created_at ?? null, evidence: evCount.get(c.id) ?? 0 };
      }));
    })();
  }, [session]);

  const counts = useMemo(() => {
    const m: Record<Queue, number> = { act: 0, await_customer: 0, await_interbank: 0, done: 0 };
    rows?.forEach((r) => m[r.queue]++);
    return m;
  }, [rows]);
  const shown = useMemo(() => (rows ?? []).filter((r) => r.queue === tab).sort((a, b) => a.since.localeCompare(b.since)), [rows, tab]);

  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!session || !rows) return <Loading />;

  return (
    <StaffShell>
      <h1 className="text-xl font-semibold">Hồ sơ gửi tới Ngân hàng A (mô phỏng)</h1>
      <p className="mt-1 text-sm text-ink-muted">Xếp theo thời gian chờ lâu nhất. Mọi bước liên ngân hàng là ghi nhận thủ công.</p>
      <div role="tablist" className="mt-5 flex gap-1 overflow-x-auto border-b border-line">
        {(Object.keys(QUEUE_LABEL) as Queue[]).map((q) => (
          <button key={q} role="tab" aria-selected={tab === q} onClick={() => setTab(q)}
            className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2.5 text-sm font-medium ${tab === q ? "border-primary-ink text-ink" : "border-transparent text-ink-muted"}`}>
            {QUEUE_LABEL[q]} <span className="tabular-nums text-ink-muted">{counts[q]}</span>
          </button>
        ))}
      </div>
      {shown.length === 0 ? <p className="py-10 text-center text-ink-muted">Không có hồ sơ nào ở mục này.</p> : (
        <>
          {/* Máy tính: bảng dày kiểu công cụ vận hành */}
          <table className="mt-2 hidden w-full text-left text-[13px] md:table">
            <thead className="text-[11px] uppercase tracking-wide text-ink-muted">
              <tr className="border-b border-line">
                {["Hồ sơ", "Gửi lên Kịp", "Giao dịch", "Bằng chứng", "Tình trạng", "Chờ", "Mẫu 01", "Việc tiếp theo"].map((h) => <th key={h} className="whitespace-nowrap px-2.5 py-2 font-semibold">{h}</th>)}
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
                      <Link href={`/nhan-vien/${c.id}`} className="font-semibold text-primary-ink underline-offset-2 hover:underline">{c.code}</Link>
                      <div className="mt-1 flex gap-1">
                        {c.filed_by === "on_behalf" && <Badge tone="neutral">Khai hộ</Badge>}
                        {!c.is_sample && <Badge tone="ok">Của bạn</Badge>}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 align-top tabular-nums text-ink-body">{r.submittedAt ? formatDateTime(r.submittedAt) : "—"}</td>
                    <td className="px-2.5 py-2.5 align-top">
                      <div className="font-semibold tabular-nums">{formatVnd(total)}</div>
                      <div className="text-ink-muted">{txs.length} giao dịch · {txs[0]?.receiving_bank ?? "chưa rõ ngân hàng nhận"}</div>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 align-top tabular-nums">{r.evidence ? `${r.evidence} tệp` : <span className="text-ink-muted">Chưa có</span>}</td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 align-top"><StageBadge stage={st} /></td>
                    <td className="whitespace-nowrap px-2.5 py-2.5 align-top tabular-nums">{waitedSince(since, now)}</td>
                    <td className="px-2.5 py-2.5 align-top">
                      <Badge tone={comp.status === "complete" ? "ok" : comp.status === "bank_lookup" ? "lookup" : "missing"}>{COMPLETENESS_LABEL[comp.status]}</Badge>
                      {comp.detail.length > 0 && <div className="mt-1 text-xs text-ink-muted">{comp.detail.join(", ")}</div>}
                    </td>
                    <td className="px-2.5 py-2.5 align-top font-medium">{nextAction(c, queue)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Điện thoại: mỗi hồ sơ một dòng thẻ */}
          <ul className="mt-2 divide-y divide-line border-y border-line md:hidden">
            {shown.map((r) => {
              const { c, txs, queue, since } = r;
              const comp = caseCompleteness(txs);
              const total = txs.reduce((s, t) => s + Number(t.amount_vnd), 0);
              return (
                <li key={c.id}>
                  <Link href={`/nhan-vien/${c.id}`} className="block bg-surface px-3 py-3 active:bg-sunk">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-semibold text-primary-ink">{c.code}</span>
                      <span className="text-sm tabular-nums text-ink-muted">chờ {waitedSince(since, now)}</span>
                    </div>
                    <div className="mt-1 flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-semibold tabular-nums">{formatVnd(total)}</span>
                      <StageBadge stage={stageOf(c.state)} />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted">
                      <span>Gửi {r.submittedAt ? formatDateTime(r.submittedAt) : "—"}</span>·<span>{r.evidence ? `${r.evidence} bằng chứng` : "chưa có bằng chứng"}</span>·
                      <Badge tone={comp.status === "complete" ? "ok" : comp.status === "bank_lookup" ? "lookup" : "missing"}>{COMPLETENESS_LABEL[comp.status]}</Badge>
                    </div>
                    <p className="mt-1.5 text-sm font-medium">{nextAction(c, queue)}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className="mt-6 text-xs text-ink-muted">Đã gửi lên Kịp: khách đã gửi, ngân hàng chưa nhận. Đã tiếp nhận: nhân viên đã nhận hồ sơ. Đang xử lý: nhân viên đã ghi nhận gửi yêu cầu sang ngân hàng nhận tiền.</p>
      <p className="mt-1 text-xs text-ink-muted">Đủ: có đủ trường Mẫu 01. Cần tra cứu nội bộ: khách chưa biết, ngân hàng tra được, không chặn xử lý. Thiếu: chưa thể xử lý, cần khách bổ sung.</p>
    </StaffShell>
  );
}

function StageBadge({ stage }: { stage: Stage }) {
  const cls: Record<Stage, string> = {
    draft: "bg-sunk text-ink-muted", sent: "bg-sunk text-ink", accepted: "bg-primary-soft text-primary-ink",
    processing: "bg-primary text-[#090909]", needs_info: "bg-caution-soft text-caution-ink", declined: "bg-danger-soft text-danger-ink", closed: "bg-sunk text-ink-muted",
  };
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[6px] px-2 py-0.5 text-xs font-semibold ${cls[stage]}`}>{STAGE_LABEL[stage]}</span>;
}
