"use client";
import { useEffect, useState } from "react";
import { useDemoSession } from "@/lib/demo-session";
import { ErrorBox, Loading } from "@/components/ui";
import { StaffShell } from "@/components/staff-shell";
import { labels, type CaseRow, type EventRow, type TxRow } from "@/lib/case-types";
import { computeStats, type Stats } from "@/lib/stats";
import { useStaffMe } from "@/lib/staff-role";
import { formatVnd } from "@/lib/format";
import { useLang } from "@/components/lang-provider";
import { bankName, type Lang, type T, tFor } from "@/lib/i18n";

const BAR = "#0a8f9c"; // một màu cho độ lớn (đã kiểm độ tương phản và độ đậm trên nền trắng)
const num1 = (x: number, lang: Lang) => (Math.round(x * 10) / 10).toLocaleString(lang === "vi" ? "vi-VN" : "en-GB");
const fmtHFor = (lang: Lang) => (h: number | null) => h === null ? tFor(lang)("Not enough data", "Chưa đủ dữ liệu") : h < 24 ? tFor(lang)(`${num1(h, lang)} h`, `${num1(h, lang)} giờ`) : tFor(lang)(`${num1(h / 24, lang)} days`, `${num1(h / 24, lang)} ngày`);
const pctFor = (lang: Lang) => (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : tFor(lang)("Not enough data", "Chưa đủ dữ liệu"));
const STAGE_ROWS = ["submitted_to_kip", "accepted_by_bank", "info_requested", "interbank_request_recorded", "response_recorded"];
const STATE_NAME = (t: T): Record<string, string> => ({
  submitted_to_kip: t("Sent, waiting for the bank to accept", "Đã gửi, chờ ngân hàng tiếp nhận"), accepted_by_bank: t("Accepted, waiting to send the support request", "Đã tiếp nhận, chờ gửi đề nghị hỗ trợ"),
  info_requested: t("Waiting for customer info (incl. staff reviewing it)", "Chờ khách bổ sung (gồm cả lúc nhân viên xem)"), interbank_request_recorded: t("Waiting for the receiving bank", "Chờ ngân hàng nhận tiền"),
  response_recorded: t("Response in, waiting to close", "Đã có phản hồi, chờ đóng"),
});
const vnWeek = (d: string) => d.split("-").reverse().slice(0, 2).join("/");

function WeekBars({ weeks }: { weeks: Stats["weeks"] }) {
  const t = tFor(useLang());
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const H = 140;
  return (
    <figure className="mt-3">
      <div className="relative flex items-end gap-2 border-b border-line-strong pt-6" style={{ height: H + 24 }} role="img"
        aria-label={t(`Cases received per week: ${weeks.map((w) => `week of ${vnWeek(w.start)} ${w.count}`).join(", ")}`, `Số vụ việc nhận mỗi tuần: ${weeks.map((w) => `tuần ${vnWeek(w.start)} ${w.count}`).join(", ")}`)}>
        {weeks.map((w, i) => (
          <div key={w.start} className="relative flex h-full flex-1 items-end justify-center"
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}>
            {w.count > 0 && <div className="w-full max-w-10 rounded-t-[4px]" style={{ height: (w.count / max) * H, background: BAR }} />}
            {hover === i && (
              <div className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-[6px] bg-ink px-2 py-1 text-xs text-surface">
                {t("Week of", "Tuần")} {vnWeek(w.start)}: <b className="tabular-nums">{w.count}</b> {t("cases", "vụ việc")}
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2 text-[11px] text-ink-muted">
        {weeks.map((w) => <div key={w.start} className="flex-1 text-center tabular-nums">{vnWeek(w.start)}</div>)}
      </div>
      <figcaption className="mt-1 text-xs text-ink-muted">{t("Cases received each week (weeks start on Monday). Hover or select a bar to see the number.", "Số vụ việc nhận mỗi tuần (tuần bắt đầu từ thứ Hai). Di chuột hoặc chọn một cột để xem số.")}</figcaption>
    </figure>
  );
}

export default function SoLieu() {
  const lang = useLang();
  const t = tFor(lang);
  const L = labels(lang);
  const fmtH = fmtHFor(lang);
  const pct = pctFor(lang);
  const { session, error } = useDemoSession();
  const { me } = useStaffMe();
  const [s, setS] = useState<Stats | null>(null);

  useEffect(() => {
    if (!session) return;
    (async () => {
      const { sb, bankId } = session;
      // Chỉ tải dữ liệu của hồ sơ trong ngân hàng này (dùng index case_id).
      const cs = await sb.from("cases").select("*").eq("bank_id", bankId).neq("state", "draft");
      const cases = (cs.data as CaseRow[]) ?? [];
      const ids = cases.map((c) => c.id);
      const [ts, es] = ids.length ? await Promise.all([
        sb.from("case_transactions").select("case_id, amount_vnd").in("case_id", ids),
        sb.from("case_events").select("id, case_id, event, actor_kind, to_state, created_at, payload").in("case_id", ids).order("id"),
      ]) : [{ data: [] }, { data: [] }];
      setS(computeStats(cases, (ts.data as TxRow[]) ?? [], (es.data as EventRow[]) ?? [], Date.now()));
    })();
  }, [session]);

  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!session || !me) return <StaffShell><Loading /></StaffShell>;
  if (me.role === "staff") return (
    <StaffShell>
      <h1 className="text-xl font-semibold">{t("Operations metrics", "Số liệu vận hành")}</h1>
      <p className="mt-2 text-sm text-ink-muted">{t("This page is for team leads and admins. In the demo, you can switch roles in the left column to see it.", "Trang này dành cho trưởng nhóm và quản trị. Trong bản demo, bạn có thể đổi vai ở cột bên trái để xem.")}</p>
    </StaffShell>
  );
  if (!s) return <StaffShell><Loading /></StaffShell>;

  const tiles: [string, string][] = [
    [t("Open cases", "Vụ việc đang mở"), String(s.open)], [t("Waiting for customer info", "Chờ khách bổ sung"), String(s.awaitingCustomer)],
    [t("Median time from sent to accepted", "Thời gian trung vị từ lúc gửi đến lúc tiếp nhận"), fmtH(s.medianHoursToAccept)], [t("Median time from sent to closed", "Thời gian trung vị từ lúc gửi đến lúc đóng"), fmtH(s.medianHoursToClose)],
  ];
  return (
    <StaffShell>
      <h1 className="text-xl font-semibold">{t("Operations metrics", "Số liệu vận hành")}</h1>
      <p className="mt-1 text-sm text-ink-muted">{t(`Fake data for ${bankName("Bank A (simulated)", "en")}, including sample cases and the ones you filed. There is no “money recovered” figure: Kip does not know it, only the bank does.`, `Dữ liệu giả của ${bankName("Bank A (simulated)", "vi")}, gồm vụ việc mẫu và vụ việc bạn đã gửi. Không có số liệu “tiền đã thu hồi”: Kip không biết con số này, chỉ ngân hàng biết.`)}</p>
      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[6px] bg-line ring-1 ring-line lg:grid-cols-4">
        {tiles.map(([k, v]) => <div key={k} className="bg-surface px-4 py-3"><dt className="text-xs text-ink-muted">{k}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{v}</dd></div>)}
      </dl>

      <section className="mt-8 max-w-2xl" aria-labelledby="kpi">
        <h2 id="kpi" className="font-semibold">{t("Intake and handling quality", "Chất lượng tiếp nhận và xử lý")}</h2>
        <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-[6px] bg-line ring-1 ring-line">
          {([
            [t("Median time to first staff review", "Thời gian trung vị đến lần đầu nhân viên xem"), fmtH(s.medianHoursToFirstReview)],
            [t("Complete on first submission", "Đủ thông tin ngay lần gửi đầu"), s.firstTime.decided ? `${pct(s.firstTime.complete, s.firstTime.decided)} (${s.firstTime.complete}/${s.firstTime.decided})` : t("Not enough data", "Chưa đủ dữ liệu")],
            [t("Cases asked for info 2+ times", "Vụ việc phải hỏi thêm từ 2 lần"), String(s.repeatRequests)],
            [t("Handed to another person", "Chuyển cho người khác"), s.handoff.assigned ? `${pct(s.handoff.handedOff, s.handoff.assigned)} (${s.handoff.handedOff}/${s.handoff.assigned})` : t("Not enough data", "Chưa đủ dữ liệu")],
          ] as [string, string][]).map(([k, v]) => <div key={k} className="bg-surface px-4 py-3"><dt className="text-xs text-ink-muted">{k}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{v}</dd></div>)}
        </dl>
        <h3 className="mt-6 text-sm font-semibold">{t("Time at each step (median)", "Thời gian ở mỗi bước (trung vị)")}</h3>
        {s.stageHours.length === 0 && s.stageNow.length === 0 ? <p className="mt-2 text-sm text-ink-muted">{t("No cases at these steps to measure yet.", "Chưa có vụ việc ở các bước này để đo.")}</p> : (
          <div className="mt-2 overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr className="border-b border-line"><th className="py-2 pr-3">{t("Step", "Bước")}</th><th className="py-2 pr-3 text-right">{t("Median (left step)", "Trung vị (đã rời bước)")}</th><th className="py-2 pr-3 text-right">{t("Samples", "Số mẫu")}</th><th className="py-2 pr-3 text-right">{t("At this step now", "Đang ở bước này")}</th><th className="py-2 text-right">{t("Longest now", "Lâu nhất hiện tại")}</th></tr></thead>
            <tbody>{STAGE_ROWS.filter((st) => s.stageHours.some((r) => r.state === st) || s.stageNow.some((r) => r.state === st)).map((st) => {
              const done = s.stageHours.find((r) => r.state === st);
              const cur = s.stageNow.find((r) => r.state === st);
              return (
                <tr key={st} className="border-b border-line"><td className="py-2 pr-3">{STATE_NAME(t)[st] ?? st}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{done ? fmtH(done.median) : "—"}</td><td className="py-2 pr-3 text-right tabular-nums">{done?.n ?? 0}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{cur?.n ?? 0}</td><td className="py-2 text-right tabular-nums">{cur ? fmtH(cur.oldestHours) : "—"}</td></tr>
              );
            })}</tbody>
          </table></div>
        )}
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          {t(
            "How these are counted (Kip’s own definitions, not an industry standard): “complete on first submission” means a case that was accepted or asked for info and was never asked for more info (declined cases are not counted, because declining is about eligibility); “review” means opening the case, not handling it; the median only counts cases that have left a step, while “at this step now” shows where cases are stuck; “handed to another person” means a case that had an owner and was then assigned to someone else.",
            "Cách tính (định nghĩa riêng của Kip, không phải chuẩn ngành): “đủ thông tin ngay lần gửi đầu” là vụ việc đã được tiếp nhận hoặc hỏi thêm, và chưa từng bị hỏi thêm lần nữa (vụ việc không được tiếp nhận không tính, vì đó là chuyện đủ điều kiện); “xem” là mở vụ việc, chưa phải xử lý; trung vị chỉ tính vụ việc đã rời một bước, còn “đang ở bước này” cho thấy vụ việc đang tắc ở đâu; “chuyển cho người khác” là vụ việc đã có người phụ trách rồi được giao cho người khác.",
          )}
        </p>
      </section>

      <section className="mt-8 max-w-2xl">
        <h2 className="font-semibold">{t("Cases received per week", "Số vụ việc nhận mỗi tuần")}</h2>
        <WeekBars weeks={s.weeks} />
        <details className="mt-2 text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-medium text-primary-ink">{t("Show as table", "Xem dạng bảng")}</summary>
          <table className="w-full text-left"><tbody>{s.weeks.map((w) => <tr key={w.start} className="border-b border-line"><th className="py-1.5 pr-3 font-medium">{t("Week of", "Tuần")} {vnWeek(w.start)}</th><td className="py-1.5 tabular-nums">{w.count}</td></tr>)}</tbody></table>
        </details>
      </section>

      <section className="mt-8 max-w-2xl">
        <h2 className="font-semibold">{t("By scam type", "Theo kiểu lừa đảo")}</h2>
        <table className="mt-2 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr className="border-b border-line"><th className="py-2 pr-3">{t("Scam type", "Kiểu lừa đảo")}</th><th className="py-2 pr-3 text-right">{t("Cases", "Vụ việc")}</th><th className="py-2 text-right">{t("Amount reported", "Số tiền khách khai")}</th></tr></thead>
          <tbody>{s.byScam.map((r) => (
            <tr key={r.type} className="border-b border-line"><td className="py-2 pr-3">{L.SCAM_TYPES[r.type] ?? r.type}</td><td className="py-2 pr-3 text-right tabular-nums">{r.count}</td><td className="py-2 text-right tabular-nums">{formatVnd(r.claimedVnd, lang)}</td></tr>
          ))}</tbody>
        </table>
        <p className="mt-1 text-xs text-ink-muted">{t("The amount reported is what customers typed in. The bank has not confirmed it.", "Số tiền khách khai là số khách tự nhập. Ngân hàng chưa xác nhận.")}</p>
      </section>

      <section className="mt-8 max-w-2xl">
        <h2 className="font-semibold">{t("Closed cases by outcome", "Vụ việc đã đóng theo kết quả")}</h2>
        {s.byOutcome.length === 0 ? <p className="mt-2 text-sm text-ink-muted">{t("No closed cases yet.", "Chưa có vụ việc nào đóng.")}</p> : (
          <table className="mt-2 w-full text-left text-sm"><tbody>{s.byOutcome.map((r) => (
            <tr key={r.code} className="border-b border-line"><td className="py-2 pr-3">{L.OUTCOMES[r.code] ?? r.code}</td><td className="py-2 text-right tabular-nums">{r.count}</td></tr>
          ))}</tbody></table>
        )}
      </section>
    </StaffShell>
  );
}
