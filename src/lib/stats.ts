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
  /** Trung vị giờ từ lúc khách gửi tới lần đầu nhân viên mở hồ sơ. */
  medianHoursToFirstReview: number | null;
  /**
   * Hồ sơ ngân hàng đã xem xét về nội dung (tiếp nhận hoặc hỏi thêm) và trong đó số chưa từng phải hỏi thêm.
   * Hồ sơ chỉ bị từ chối không tính: từ chối là chuyện đủ điều kiện, không phải đủ thông tin (PM review 2026-12-14).
   */
  firstTime: { decided: number; complete: number };
  /** Số hồ sơ phải hỏi thêm từ 2 lần. */
  repeatRequests: number;
  /** Trung vị giờ ở từng trạng thái, chỉ tính những lần đã rời trạng thái đó. */
  stageHours: { state: string; median: number; n: number }[];
  /** Hồ sơ đang nằm ở từng bước lúc này và hồ sơ lâu nhất đã ở đó bao lâu (giờ). Thời gian trung vị chỉ đo lần đã rời bước, nên bước đang tắc phải nhìn ở đây. */
  stageNow: { state: string; n: number; oldestHours: number }[];
  /** Hồ sơ từng có người nhận, và trong đó số được giao sang người khác. */
  handoff: { assigned: number; handedOff: number };
}

/** Thứ tự trạng thái trong vòng đời, để bảng thời gian đọc từ trên xuống. */
const STAGE_ORDER = ["submitted_to_kip", "accepted_by_bank", "info_requested", "interbank_request_recorded", "response_recorded"];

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
  const toFirstReview: number[] = [];
  const firstTime = { decided: 0, complete: 0 };
  let repeatRequests = 0;
  const stage = new Map<string, number[]>();
  const now_ = new Map<string, number[]>();
  const handoff = { assigned: 0, handedOff: 0 };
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

    const opened = ev.find((e) => e.event === "case.opened_by_staff" && (!sub || e.created_at >= sub))?.created_at;
    if (sub && opened) toFirstReview.push(hours(sub, opened));
    const requests = ev.filter((e) => e.event === "case.info_requested").length;
    if (ev.some((e) => ["case.accepted", "case.info_requested"].includes(e.event))) {
      firstTime.decided++;
      if (requests === 0) firstTime.complete++;
    }
    if (requests >= 2) repeatRequests++;
    // Thời gian ở mỗi trạng thái: giữa hai sự kiện chuyển trạng thái liên tiếp (có to_state).
    const moves = ev.filter((e) => e.to_state);
    for (let i = 0; i + 1 < moves.length; i++) {
      const st = moves[i].to_state as string;
      stage.set(st, [...(stage.get(st) ?? []), hours(moves[i].created_at, moves[i + 1].created_at)]);
    }
    const lastMove = moves.at(-1);
    if (STAGE_ORDER.includes(c.state) && lastMove?.to_state === c.state) {
      now_.set(c.state, [...(now_.get(c.state) ?? []), hours(lastMove.created_at, new Date(now).toISOString())]);
    }
    const owners = ev.filter((e) => e.event === "case.assigned").map((e) => (e.payload as { assigned_to?: string | null } | null)?.assigned_to).filter((x): x is string => !!x);
    if (owners.length) {
      handoff.assigned++;
      if (owners.some((o) => o !== owners[0])) handoff.handedOff++;
    }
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
    medianHoursToFirstReview: median(toFirstReview), firstTime, repeatRequests, handoff,
    stageNow: STAGE_ORDER.filter((st) => now_.has(st)).map((st) => ({ state: st, n: now_.get(st)!.length, oldestHours: Math.max(...now_.get(st)!) })),
    stageHours: STAGE_ORDER.filter((st) => stage.has(st)).map((st) => ({ state: st, median: median(stage.get(st)!)!, n: stage.get(st)!.length })),
  };
}
