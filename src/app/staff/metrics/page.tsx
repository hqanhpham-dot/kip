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
const num1 = (x: number) => (Math.round(x * 10) / 10).toLocaleString("en-GB");
const fmtH = (h: number | null) => h === null ? "Not enough data" : h < 24 ? `${num1(h)} h` : `${num1(h / 24)} days`;
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "Not enough data");
const STAGE_ROWS = ["submitted_to_kip", "accepted_by_bank", "info_requested", "interbank_request_recorded", "response_recorded"];
const STATE_NAME: Record<string, string> = {
  submitted_to_kip: "Sent, waiting for the bank to accept", accepted_by_bank: "Accepted, waiting to send the support request",
  info_requested: "Waiting for customer info (incl. staff reviewing it)", interbank_request_recorded: "Waiting for the receiving bank",
  response_recorded: "Response in, waiting to close",
};
const vnWeek = (d: string) => d.split("-").reverse().slice(0, 2).join("/");

function WeekBars({ weeks }: { weeks: Stats["weeks"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...weeks.map((w) => w.count));
  const H = 140;
  return (
    <figure className="mt-3">
      <div className="relative flex items-end gap-2 border-b border-line-strong pt-6" style={{ height: H + 24 }} role="img"
        aria-label={`Cases received per week: ${weeks.map((w) => `week of ${vnWeek(w.start)} ${w.count}`).join(", ")}`}>
        {weeks.map((w, i) => (
          <div key={w.start} className="relative flex h-full flex-1 items-end justify-center"
            onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0}>
            {w.count > 0 && <div className="w-full max-w-10 rounded-t-[4px]" style={{ height: (w.count / max) * H, background: BAR }} />}
            {hover === i && (
              <div className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-[6px] bg-ink px-2 py-1 text-xs text-surface">
                Week of {vnWeek(w.start)}: <b className="tabular-nums">{w.count}</b> cases
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-2 text-[11px] text-ink-muted">
        {weeks.map((w) => <div key={w.start} className="flex-1 text-center tabular-nums">{vnWeek(w.start)}</div>)}
      </div>
      <figcaption className="mt-1 text-xs text-ink-muted">Cases received each week (weeks start on Monday). Hover or select a bar to see the number.</figcaption>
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
      <h1 className="text-xl font-semibold">Operations metrics</h1>
      <p className="mt-2 text-sm text-ink-muted">This page is for team leads and admins. In the demo, you can switch roles in the left column to see it.</p>
    </StaffShell>
  );
  if (!s) return <StaffShell><Loading /></StaffShell>;

  const tiles: [string, string][] = [
    ["Open cases", String(s.open)], ["Waiting for customer info", String(s.awaitingCustomer)],
    ["Median time from sent to accepted", fmtH(s.medianHoursToAccept)], ["Median time from sent to closed", fmtH(s.medianHoursToClose)],
  ];
  return (
    <StaffShell>
      <h1 className="text-xl font-semibold">Operations metrics</h1>
      <p className="mt-1 text-sm text-ink-muted">Fake data for Bank A (simulated), including sample cases and the ones you filed. There is no &ldquo;money recovered&rdquo; figure: Kip does not know it, only the bank does.</p>
      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-[6px] bg-line ring-1 ring-line lg:grid-cols-4">
        {tiles.map(([k, v]) => <div key={k} className="bg-surface px-4 py-3"><dt className="text-xs text-ink-muted">{k}</dt><dd className="mt-1 text-2xl font-semibold tabular-nums">{v}</dd></div>)}
      </dl>

      <section className="mt-8 max-w-2xl" aria-labelledby="kpi">
        <h2 id="kpi" className="font-semibold">Intake and handling quality</h2>
        <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-[6px] bg-line ring-1 ring-line">
          {([
            ["Median time to first staff review", fmtH(s.medianHoursToFirstReview)],
            ["Complete on first submission", s.firstTime.decided ? `${pct(s.firstTime.complete, s.firstTime.decided)} (${s.firstTime.complete}/${s.firstTime.decided})` : "Not enough data"],
            ["Cases asked for info 2+ times", String(s.repeatRequests)],
            ["Handed to another person", s.handoff.assigned ? `${pct(s.handoff.handedOff, s.handoff.assigned)} (${s.handoff.handedOff}/${s.handoff.assigned})` : "Not enough data"],
          ] as [string, string][]).map(([k, v]) => <div key={k} className="bg-surface px-4 py-3"><dt className="text-xs text-ink-muted">{k}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{v}</dd></div>)}
        </dl>
        <h3 className="mt-6 text-sm font-semibold">Time at each step (median)</h3>
        {s.stageHours.length === 0 && s.stageNow.length === 0 ? <p className="mt-2 text-sm text-ink-muted">No cases at these steps to measure yet.</p> : (
          <div className="mt-2 overflow-x-auto"><table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr className="border-b border-line"><th className="py-2 pr-3">Step</th><th className="py-2 pr-3 text-right">Median (left step)</th><th className="py-2 pr-3 text-right">Samples</th><th className="py-2 pr-3 text-right">At this step now</th><th className="py-2 text-right">Longest now</th></tr></thead>
            <tbody>{STAGE_ROWS.filter((st) => s.stageHours.some((r) => r.state === st) || s.stageNow.some((r) => r.state === st)).map((st) => {
              const done = s.stageHours.find((r) => r.state === st);
              const cur = s.stageNow.find((r) => r.state === st);
              return (
                <tr key={st} className="border-b border-line"><td className="py-2 pr-3">{STATE_NAME[st] ?? st}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{done ? fmtH(done.median) : "—"}</td><td className="py-2 pr-3 text-right tabular-nums">{done?.n ?? 0}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{cur?.n ?? 0}</td><td className="py-2 text-right tabular-nums">{cur ? fmtH(cur.oldestHours) : "—"}</td></tr>
              );
            })}</tbody>
          </table></div>
        )}
        <p className="mt-2 text-xs leading-relaxed text-ink-muted">
          How these are counted (Kip’s own definitions, not an industry standard): &ldquo;complete on first submission&rdquo; means a case that was accepted or asked for info and was never asked for more info (declined cases are not counted, because declining is about eligibility);
          &ldquo;review&rdquo; means opening the case, not handling it; the median only counts cases that have left a step, while &ldquo;at this step now&rdquo; shows where cases are stuck; &ldquo;handed to another person&rdquo; means a case that had an owner and was then assigned to someone else.
        </p>
      </section>

      <section className="mt-8 max-w-2xl">
        <h2 className="font-semibold">Cases received per week</h2>
        <WeekBars weeks={s.weeks} />
        <details className="mt-2 text-sm">
          <summary className="min-h-11 cursor-pointer py-2 font-medium text-primary-ink">Show as table</summary>
          <table className="w-full text-left"><tbody>{s.weeks.map((w) => <tr key={w.start} className="border-b border-line"><th className="py-1.5 pr-3 font-medium">Week of {vnWeek(w.start)}</th><td className="py-1.5 tabular-nums">{w.count}</td></tr>)}</tbody></table>
        </details>
      </section>

      <section className="mt-8 max-w-2xl">
        <h2 className="font-semibold">By scam type</h2>
        <table className="mt-2 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr className="border-b border-line"><th className="py-2 pr-3">Scam type</th><th className="py-2 pr-3 text-right">Cases</th><th className="py-2 text-right">Amount reported</th></tr></thead>
          <tbody>{s.byScam.map((r) => (
            <tr key={r.type} className="border-b border-line"><td className="py-2 pr-3">{SCAM_TYPES[r.type] ?? r.type}</td><td className="py-2 pr-3 text-right tabular-nums">{r.count}</td><td className="py-2 text-right tabular-nums">{formatVnd(r.claimedVnd)}</td></tr>
          ))}</tbody>
        </table>
        <p className="mt-1 text-xs text-ink-muted">The amount reported is what customers typed in. The bank has not confirmed it.</p>
      </section>

      <section className="mt-8 max-w-2xl">
        <h2 className="font-semibold">Closed cases by outcome</h2>
        {s.byOutcome.length === 0 ? <p className="mt-2 text-sm text-ink-muted">No closed cases yet.</p> : (
          <table className="mt-2 w-full text-left text-sm"><tbody>{s.byOutcome.map((r) => (
            <tr key={r.code} className="border-b border-line"><td className="py-2 pr-3">{OUTCOMES[r.code] ?? r.code}</td><td className="py-2 text-right tabular-nums">{r.count}</td></tr>
          ))}</tbody></table>
        )}
      </section>
    </StaffShell>
  );
}
