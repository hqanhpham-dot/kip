import type { CaseRow, EventRow, TxRow } from "./case-types";
import { queueOf } from "./staff";

/** Số liệu vận hành của một ngân hàng, tính từ hồ sơ và nhật ký. Không có "tiền đã thu hồi". */
export interface Stats {
  open: number;
  awaitingCustomer: number;
  medianHoursToAccept: number | null;
  medianHoursToClose: number | null;
  weeks: { start: string; count: number }[];
  byScam: { type: string; count: number; claimedVnd: number }[];
  byOutcome: { code: string; count: number }[];
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Thứ Hai đầu tuần (giờ Việt Nam) của một thời điểm, dạng YYYY-MM-DD. */
export function weekStart(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 7 * 3_600_000); // UTC+7
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}

export function computeStats(cases: CaseRow[], txs: TxRow[], events: EventRow[], now: number, nWeeks = 8): Stats {
  const evOf = new Map<string, EventRow[]>();
  events.forEach((e) => evOf.set(e.case_id, [...(evOf.get(e.case_id) ?? []), e]));
  const live = cases.filter((c) => c.state !== "draft");
  const hours = (a: string, b: string) => (new Date(b).getTime() - new Date(a).getTime()) / 3_600_000;
  const toAccept: number[] = [];
  const toClose: number[] = [];
  let open = 0, awaitingCustomer = 0;
  const byScam = new Map<string, { count: number; claimedVnd: number }>();
  const byOutcome = new Map<string, number>();
  const perWeek = new Map<string, number>();
  for (const c of live) {
    const ev = evOf.get(c.id) ?? [];
    const sub = ev.find((e) => e.event === "case.submitted")?.created_at ?? c.submitted_at;
    const acc = ev.find((e) => e.event === "case.accepted")?.created_at;
    const closed = ev.find((e) => e.event === "case.closed" || e.event === "case.closed_early")?.created_at;
    if (sub && acc) toAccept.push(hours(sub, acc));
    if (sub && closed) toClose.push(hours(sub, closed));
    const q = queueOf(c, ev);
    if (q !== "done") open++;
    if (q === "await_customer") awaitingCustomer++;
    const k = c.scam_type ?? "other";
    const cur = byScam.get(k) ?? { count: 0, claimedVnd: 0 };
    cur.count++;
    cur.claimedVnd += txs.filter((t) => t.case_id === c.id).reduce((s, t) => s + Number(t.amount_vnd), 0);
    byScam.set(k, cur);
    if (c.outcome_code) byOutcome.set(c.outcome_code, (byOutcome.get(c.outcome_code) ?? 0) + 1);
    if (sub) perWeek.set(weekStart(sub), (perWeek.get(weekStart(sub)) ?? 0) + 1);
  }
  const weeks: Stats["weeks"] = [];
  const last = new Date(`${weekStart(new Date(now).toISOString())}T00:00:00Z`);
  for (let i = nWeeks - 1; i >= 0; i--) {
    const d = new Date(last); d.setUTCDate(d.getUTCDate() - 7 * i);
    const k = d.toISOString().slice(0, 10);
    weeks.push({ start: k, count: perWeek.get(k) ?? 0 });
  }
  return {
    open, awaitingCustomer,
    medianHoursToAccept: median(toAccept), medianHoursToClose: median(toClose), weeks,
    byScam: [...byScam].map(([type, v]) => ({ type, ...v })).sort((a, b) => b.count - a.count),
    byOutcome: [...byOutcome].map(([code, count]) => ({ code, count })).sort((a, b) => b.count - a.count),
  };
}
