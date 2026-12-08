"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useDemoSession } from "@/lib/demo-session";
import { ErrorBox, Loading } from "@/components/ui";
import { Badge, StaffShell } from "@/components/staff-shell";
import type { CaseRow, EventRow, TxRow } from "@/lib/case-types";
import { caseCompleteness, COMPLETENESS_LABEL, nextAction, QUEUE_LABEL, queueOf, waitingSince, type Queue } from "@/lib/staff";
import { statusPair } from "@/domain/case-state";
import { formatVnd, waitedSince } from "@/lib/format";

interface Row { c: CaseRow; txs: TxRow[]; events: EventRow[]; queue: Queue; since: string }

export default function DanhSach() {
  const { session, error } = useDemoSession();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [tab, setTab] = useState<Queue>("act");
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!session) return;
    (async () => {
      const { sb, bankId } = session;
      const [cs, ts, es] = await Promise.all([
        sb.from("cases").select("*").eq("bank_id", bankId).neq("state", "draft"),
        sb.from("case_transactions").select("*"),
        sb.from("case_events").select("*").order("id"),
      ]);
      const cases = (cs.data as CaseRow[]) ?? [];
      setNow(Date.now());
      setRows(cases.map((c) => {
        const events = ((es.data as EventRow[]) ?? []).filter((e) => e.case_id === c.id);
        return { c, txs: ((ts.data as TxRow[]) ?? []).filter((t) => t.case_id === c.id), events, queue: queueOf(c, events), since: waitingSince(c, events) };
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
        <div className="overflow-x-auto">
          <table className="mt-2 w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-ink-muted">
              <tr className="border-b border-line">{["Hồ sơ", "Tình trạng", "Chờ", "Thông tin hồ sơ", "Việc tiếp theo"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {shown.map(({ c, txs, queue, since }) => {
                const comp = caseCompleteness(txs);
                const total = txs.reduce((s, t) => s + Number(t.amount_vnd), 0);
                return (
                  <tr key={c.id} className="border-b border-line bg-surface hover:bg-sunk">
                    <td className="px-3 py-3 align-top">
                      <Link href={`/nhan-vien/${c.id}`} className="whitespace-nowrap font-semibold text-primary-ink underline-offset-2 hover:underline">{c.code}</Link>
                      <div className="text-ink-muted tabular-nums">{formatVnd(total)}</div>
                      {c.filed_by === "on_behalf" && <Badge tone="neutral">Khai hộ</Badge>}
                      {!c.is_sample && <span className="ml-1"><Badge tone="ok">Hồ sơ của bạn</Badge></span>}
                    </td>
                    <td className="px-3 py-3 align-top">{statusPair(c.state).bank}</td>
                    <td className="whitespace-nowrap px-3 py-3 align-top tabular-nums">{waitedSince(since, now)}</td>
                    <td className="px-3 py-3 align-top">
                      <Badge tone={comp.status === "complete" ? "ok" : comp.status === "bank_lookup" ? "lookup" : "missing"}>{COMPLETENESS_LABEL[comp.status]}</Badge>
                      {comp.detail.length > 0 && <div className="mt-1 text-xs text-ink-muted">{comp.detail.join(", ")}</div>}
                    </td>
                    <td className="px-3 py-3 align-top font-medium">{nextAction(c, queue)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-6 text-xs text-ink-muted">Đủ: có đủ trường Mẫu 01. Cần tra cứu nội bộ: khách chưa biết, ngân hàng tra được, không chặn xử lý. Thiếu: chưa thể xử lý, cần khách bổ sung.</p>
    </StaffShell>
  );
}
