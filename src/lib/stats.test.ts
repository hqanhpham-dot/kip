import { describe, expect, it } from "vitest";
import { computeStats, median, weekStart } from "./stats";
import type { CaseRow, EventRow, TxRow } from "./case-types";

const ev = (id: number, case_id: string, event: string, created_at: string): EventRow => ({ id, case_id, event, transition_id: null, actor_kind: "bank_staff",
  from_state: null, to_state: null, manual_record: false, visible_to_customer: true, customer_text: null, payload: {}, created_at });
const cs = (id: string, state: CaseRow["state"], scam: string, outcome: string | null = null) => ({ id, state, scam_type: scam, outcome_code: outcome, submitted_at: null } as CaseRow);
const tx = (case_id: string, amount: number) => ({ case_id, amount_vnd: amount } as TxRow);

describe("số liệu vận hành", () => {
  it("trung vị", () => { expect(median([3, 1, 2])).toBe(2); expect(median([1, 2, 3, 4])).toBe(2.5); expect(median([])).toBeNull(); });
  it("tuần bắt đầu thứ Hai theo giờ Việt Nam", () => {
    expect(weekStart("2026-12-09T03:00:00Z")).toBe("2026-12-07"); // thứ Tư
    expect(weekStart("2026-12-06T18:00:00Z")).toBe("2026-12-07"); // 01:00 thứ Hai giờ VN
  });
  it("đếm hồ sơ, thời gian tới khi tiếp nhận và đóng, số tiền khách khai theo thủ đoạn", () => {
    const cases = [cs("a", "closed", "investment", "not_refunded"), cs("b", "info_requested", "investment"), cs("c", "submitted_to_kip", "shopping"), cs("d", "draft", "shopping")];
    const events = [
      ev(1, "a", "case.submitted", "2026-12-07T01:00:00Z"), ev(2, "a", "case.accepted", "2026-12-07T03:00:00Z"), ev(3, "a", "case.closed", "2026-12-08T01:00:00Z"),
      ev(4, "b", "case.submitted", "2026-12-08T01:00:00Z"), ev(5, "b", "case.accepted", "2026-12-08T05:00:00Z"), ev(6, "b", "case.info_requested", "2026-12-08T06:00:00Z"),
      ev(7, "c", "case.submitted", "2026-12-01T01:00:00Z"),
    ];
    const s = computeStats(cases, [tx("a", 1_000_000), tx("b", 2_000_000), tx("c", 500_000), tx("d", 9_000_000)], events, new Date("2026-12-09T03:00:00Z").getTime(), 2);
    expect(s.open).toBe(2);
    expect(s.awaitingCustomer).toBe(1);
    expect(s.medianHoursToAccept).toBe(3);
    expect(s.medianHoursToClose).toBe(24);
    expect(s.weeks).toEqual([{ start: "2026-11-30", count: 1 }, { start: "2026-12-07", count: 2 }]);
    expect(s.byScam).toEqual([{ type: "investment", count: 2, claimedVnd: 3_000_000 }, { type: "shopping", count: 1, claimedVnd: 500_000 }]);
    expect(s.byOutcome).toEqual([{ code: "not_refunded", count: 1 }]);
  });
});
