"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useDemoSession } from "@/lib/demo-session";
import { Button, ErrorBox, Loading } from "@/components/ui";
import { buildSummary, summaryText, SUMMARY_DISCLAIMER, type SummaryData } from "@/lib/case-summary";
import type { CaseRow, EventRow, EvidenceRow, IndicatorRow, TxRow } from "@/lib/case-types";
import { formatDateTime } from "@/lib/format";

/** Bản tóm tắt in được (Lưu PDF qua hộp thoại in của trình duyệt) và tải được dạng .txt. */
export function View() {
  const { id } = useParams<{ id: string }>();
  const { session, error } = useDemoSession();
  const [data, setData] = useState<SummaryData | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!session) return;
    (async () => {
      const { sb } = session;
      const { data: c } = await sb.from("cases").select("*").eq("id", id).maybeSingle();
      if (!c || c.customer_user_id !== session.userId) { setErr("Không tìm thấy hồ sơ này trên trình duyệt của bạn."); return; }
      const [tx, ind, evd, evt, bank] = await Promise.all([
        sb.from("case_transactions").select("*").eq("case_id", id).order("tx_date"),
        sb.from("case_indicators").select("*").eq("case_id", id),
        sb.from("evidence").select("*").eq("case_id", id).order("created_at"),
        sb.from("case_events").select("*").eq("case_id", id).eq("visible_to_customer", true).order("id"),
        sb.from("banks").select("name").eq("id", c.bank_id).single(),
      ]);
      setData({
        c: c as CaseRow, bankName: bank.data?.name ?? "Ngân hàng mô phỏng",
        txs: (tx.data as TxRow[]) ?? [], indicators: (ind.data as IndicatorRow[]) ?? [],
        evidence: (evd.data as EvidenceRow[]) ?? [], events: (evt.data as EventRow[]) ?? [], generatedAt: new Date(),
      });
    })().catch(() => setErr("Chưa tải được hồ sơ. Thử lại sau."));
  }, [session, id]);

  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (err) return <ErrorBox>{err}</ErrorBox>;
  if (!data) return <Loading />;

  const download = () => {
    const blob = new Blob([summaryText(data)], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `tom-tat-${data.c.code}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-6 print:max-w-none print:p-0">
      <div className="print:hidden">
        <Link href={`/ho-so/${data.c.id}`} className="inline-flex min-h-11 items-center text-sm font-medium text-primary-ink">← Về hồ sơ</Link>
        <div className="mt-2 flex flex-wrap gap-3">
          <Button onClick={() => window.print()}>Lưu PDF hoặc in</Button>
          <Button variant="secondary" onClick={download}>Tải tệp .txt</Button>
        </div>
        <p className="mt-2 text-sm text-ink-muted">Lưu PDF: trong hộp thoại in, chọn &ldquo;Lưu dưới dạng PDF&rdquo;.</p>
      </div>

      <article className="mt-6 print:mt-0">
        <p className="text-sm text-ink-muted">Kịp · bản demo · tạo lúc {formatDateTime(data.generatedAt.toISOString())}</p>
        <h1 className="mt-1 text-[26px] font-medium tracking-tight">Tóm tắt hồ sơ {data.c.code}</h1>
        <p className="mt-3 rounded-2xl bg-caution-soft px-4 py-3 text-sm leading-relaxed text-caution-ink print:border print:border-black print:bg-transparent print:text-black">{SUMMARY_DISCLAIMER}</p>
        {buildSummary(data).map((sec) => (
          <section key={sec.title} className="mt-6 break-inside-avoid">
            <h2 className="border-b border-line pb-1 text-base font-medium">{sec.title}</h2>
            {sec.rows.length > 0 && (
              <dl className="mt-1 text-[15px]">
                {sec.rows.map(([k, v], i) => (
                  <div key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 border-b border-dashed border-line py-1.5">
                    <dt className="text-ink-muted">{k}</dt><dd className="tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {sec.lines?.map((l) => <p key={l} className="mt-2 text-[15px] leading-relaxed">{l}</p>)}
          </section>
        ))}
        <p className="mt-8 text-sm text-ink-muted">Kịp và ngân hàng không bao giờ hỏi mật khẩu, mã PIN hay OTP.</p>
      </article>
    </main>
  );
}
