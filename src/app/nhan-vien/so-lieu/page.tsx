"use client";
import { useEffect, useState } from "react";
import { useDemoSession } from "@/lib/demo-session";
import { ErrorBox, Loading } from "@/components/ui";
import { StaffShell } from "@/components/staff-shell";
import { OUTCOMES, SCAM_TYPES, type CaseRow, type EventRow, type TxRow } from "@/lib/case-types";
import { computeStats, type Stats } from "@/lib/stats";
import { useStaffMe } from "@/lib/staff-role";
import { formatVnd } from "@/lib/format";

const BAR = "#0a8f9c"; // một màu cho độ lớn (đã kiểm độ tương phản và độ đậm trên nền trắng)
const num1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString("vi-VN");
const fmtH = (h: number | null) => h === null ? "Chưa đủ dữ liệu" : h < 24 ? `${num1(h)} giờ` : `${num1(h / 24)} ngày`;
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "Chưa đủ dữ liệu");
const STAGE_ROWS = ["submitted_to_kip", "accepted_by_bank", "info_requested", "interbank_request_recorded", "response_recorded"];
const STATE_NAME: Record<string, string> = {
  submitted_to_kip: "Đã gửi, chờ ngân hàng tiếp nhận", accepted_by_bank: "Đã tiếp nhận, chờ gửi yêu cầu hỗ trợ",
  info_requested: "Chờ khách bổ sung (gồm lúc chờ nhân viên xem phần bổ sung)", interbank_request_recorded: "Chờ phản hồi liên ngân hàng",
  response_recorded: "Có phản hồi, chờ đóng",
};
const vnWeek = (d: string) => d.split("-").reverse().slice(0, 2).join("/");

function WeekBars({ weeks }: { weeks: Stats["weeks"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const H = 140;
  return (
    <figure className="mt-3">
      <div className="relative flex items-end gap-2 border-b border-line-strong pt-6" style={{ height: H + 24 }} role="img"
        aria-label={`Số hồ sơ gửi tới theo tuần: ${weeks.map((w) => `tuần ${vnWeek(w.start)} ${w.count}`).join(", ")}`}>
        {weeks.map((w, i) => (
          <div key={w.start} className="relative flex h-full flex-1 items-end justify-center"
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}>
            {w.count > 0 && <div className="w-full max-w-10 rounded-t-[4px]" style={{ height: (w.count / max) * H, background: BAR }} />}
            {hover === i && (
              <div className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-[6px] bg-ink px-2 py-1 text-xs text-surface">
                Tuần từ {vnWeek(w.start)}: <b className="tabular-nums">{w.count}</b> hồ sơ
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2 text-[11px] text-ink-muted">
        {weeks.map((w) => <div key={w.start} className="flex-1 text-center tabular-nums">{vnWeek(w.start)}</div>)}
      </div>
      <figcaption className="mt-1 text-xs text-ink-muted">Số hồ sơ gửi tới mỗi tuần (tuần bắt đầu thứ Hai). Rê chuột hoặc chọn một cột để xem số.</figcaption>
    </figure>
  );
}

export default function SoLieu() {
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
      <h1 className="text-xl font-semibold">Số liệu vận hành</h1>
      <p className="mt-2 text-sm text-ink-muted">Trang này dành cho trưởng nhóm và quản trị. Trong bản demo, bạn có thể đổi vai ở cột trái để xem.</p>
    </StaffShell>
  );
  if (!s) return <StaffShell><Loading /></StaffShell>;

  const tiles: [string, string][] = [
    ["Hồ sơ đang mở", String(s.open)], ["Đang chờ khách bổ sung", String(s.awaitingCustomer)],
    ["Trung vị từ lúc gửi tới lúc tiếp nhận", fmtH(s.medianHoursToAccept)], ["Trung vị từ lúc gửi tới lúc đóng", fmtH(s.medianHoursToClose)],
  ];
  return (
    <StaffShell>
      <h1 className="text-xl font-semibold">Số liệu vận hành</h1>
      <p className="mt-1 text-sm text-ink-muted">Dữ liệu giả của Ngân hàng A (mô phỏng), gồm hồ sơ mẫu và hồ sơ bạn khai thử. Không có số &ldquo;tiền đã thu hồi&rdquo;: Kịp không biết số đó, chỉ ngân hàng biết.</p>
      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[6px] bg-line ring-1 ring-line lg:grid-cols-4">
        {tiles.map(([k, v]) => <div key={k} className="bg-surface px-4 py-3"><dt className="text-xs text-ink-muted">{k}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{v}</dd></div>)}
      </dl>

      <section className="mt-8 max-w-2xl" aria-labelledby="kpi">
        <h2 id="kpi" className="font-semibold">Chất lượng tiếp nhận và xử lý</h2>
        <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-[6px] bg-line ring-1 ring-line">
          {([
            ["Trung vị tới lần đầu nhân viên mở hồ sơ", fmtH(s.medianHoursToFirstReview)],
            ["Đủ thông tin ngay lần đầu", s.firstTime.decided ? `${pct(s.firstTime.complete, s.firstTime.decided)} (${s.firstTime.complete}/${s.firstTime.decided})` : "Chưa đủ dữ liệu"],
            ["Hồ sơ phải hỏi thêm từ 2 lần", String(s.repeatRequests)],
            ["Chuyển người xử lý", s.handoff.assigned ? `${pct(s.handoff.handedOff, s.handoff.assigned)} (${s.handoff.handedOff}/${s.handoff.assigned})` : "Chưa đủ dữ liệu"],
          ] as [string, string][]).map(([k, v]) => <div key={k} className="bg-surface px-4 py-3"><dt className="text-xs text-ink-muted">{k}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{v}</dd></div>)}
        </dl>
        <h3 className="mt-6 text-sm font-semibold">Thời gian ở từng bước (trung vị)</h3>
        {s.stageHours.length === 0 && s.stageNow.length === 0 ? <p className="mt-2 text-sm text-ink-muted">Chưa có hồ sơ nào ở các bước để đo.</p> : (
          <table className="mt-2 w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr className="border-b border-line"><th className="py-2 pr-3">Bước</th><th className="py-2 pr-3 text-right">Trung vị (đã rời)</th><th className="py-2 pr-3 text-right">Số lần đo</th><th className="py-2 pr-3 text-right">Đang ở bước này</th><th className="py-2 text-right">Lâu nhất hiện tại</th></tr></thead>
            <tbody>{STAGE_ROWS.filter((st) => s.stageHours.some((r) => r.state === st) || s.stageNow.some((r) => r.state === st)).map((st) => {
              const done = s.stageHours.find((r) => r.state === st);
              const cur = s.stageNow.find((r) => r.state === st);
              return (
                <tr key={st} className="border-b border-line"><td className="py-2 pr-3">{STATE_NAME[st] ?? st}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{done ? fmtH(done.median) : "—"}</td><td className="py-2 pr-3 text-right tabular-nums">{done?.n ?? 0}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{cur?.n ?? 0}</td><td className="py-2 text-right tabular-nums">{cur ? fmtH(cur.oldestHours) : "—"}</td></tr>
              );
            })}</tbody>
          </table>
        )}
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          Cách tính (định nghĩa của Kịp, không phải chuẩn ngành): &ldquo;đủ ngay lần đầu&rdquo; là hồ sơ đã được tiếp nhận hoặc hỏi thêm mà chưa từng bị hỏi thêm (hồ sơ chỉ bị từ chối không tính, vì từ chối là chuyện đủ điều kiện);
          &ldquo;mở hồ sơ&rdquo; chưa có nghĩa là đã xử lý; trung vị chỉ tính những lần đã rời bước, còn cột &ldquo;đang ở bước này&rdquo; cho thấy bước nào đang tắc; &ldquo;chuyển người xử lý&rdquo; là hồ sơ đã có người nhận rồi được giao cho người khác.
        </p>
      </section>

      <section className="mt-8 max-w-2xl">
        <h2 className="font-semibold">Hồ sơ gửi tới theo tuần</h2>
        <WeekBars weeks={s.weeks} />
        <details className="mt-2 text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-medium text-primary-ink">Xem dạng bảng</summary>
          <table className="w-full text-left"><tbody>{s.weeks.map((w) => <tr key={w.start} className="border-b border-line"><th className="py-1.5 pr-3 font-medium">Tuần từ {vnWeek(w.start)}</th><td className="py-1.5 tabular-nums">{w.count}</td></tr>)}</tbody></table>
        </details>
      </section>

      <section className="mt-8 max-w-2xl">
        <h2 className="font-semibold">Theo thủ đoạn</h2>
        <table className="mt-2 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr className="border-b border-line"><th className="py-2 pr-3">Thủ đoạn</th><th className="py-2 pr-3 text-right">Hồ sơ</th><th className="py-2 text-right">Số tiền khách khai</th></tr></thead>
          <tbody>{s.byScam.map((r) => (
            <tr key={r.type} className="border-b border-line"><td className="py-2 pr-3">{SCAM_TYPES[r.type] ?? r.type}</td><td className="py-2 pr-3 text-right tabular-nums">{r.count}</td><td className="py-2 text-right tabular-nums">{formatVnd(r.claimedVnd)}</td></tr>
          ))}</tbody>
        </table>
        <p className="mt-1 text-xs text-ink-muted">Số tiền khách khai là số khách tự nhập, chưa được ngân hàng xác nhận.</p>
      </section>

      <section className="mt-8 max-w-2xl">
        <h2 className="font-semibold">Hồ sơ đã đóng theo kết quả</h2>
        {s.byOutcome.length === 0 ? <p className="mt-2 text-sm text-ink-muted">Chưa có hồ sơ nào đóng.</p> : (
          <table className="mt-2 w-full text-left text-sm"><tbody>{s.byOutcome.map((r) => (
            <tr key={r.code} className="border-b border-line"><td className="py-2 pr-3">{OUTCOMES[r.code] ?? r.code}</td><td className="py-2 text-right tabular-nums">{r.count}</td></tr>
          ))}</tbody></table>
        )}
      </section>
    </StaffShell>
  );
}
