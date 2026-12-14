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

describe("KPI vận hành", () => {
  const mv = (id: number, case_id: string, event: string, to: string | null, at: string, payload: Record<string, unknown> = {}): EventRow =>
    ({ ...ev(id, case_id, event, at), to_state: to as EventRow["to_state"], payload });
  const cases = [cs("a", "accepted_by_bank", "investment"), cs("b", "accepted_by_bank", "shopping"), cs("c", "submitted_to_kip", "shopping")];
  const events = [
    mv(1, "a", "case.submitted", "submitted_to_kip", "2026-12-08T00:00:00Z"),
    mv(2, "a", "case.opened_by_staff", null, "2026-12-08T01:00:00Z"),
    mv(3, "a", "case.assigned", null, "2026-12-08T01:05:00Z", { assigned_to: "u1" }),
    mv(4, "a", "case.accepted", "accepted_by_bank", "2026-12-08T02:00:00Z"),
    mv(5, "b", "case.submitted", "submitted_to_kip", "2026-12-08T00:00:00Z"),
    mv(6, "b", "case.opened_by_staff", null, "2026-12-08T03:00:00Z"),
    mv(7, "b", "case.assigned", null, "2026-12-08T03:01:00Z", { assigned_to: "u1" }),
    mv(8, "b", "case.info_requested", "info_requested", "2026-12-08T04:00:00Z"),
    mv(9, "b", "case.assigned", null, "2026-12-08T04:30:00Z", { assigned_to: "u2" }),
    mv(10, "b", "case.info_confirmed", "submitted_to_kip", "2026-12-08T10:00:00Z"),
    mv(11, "b", "case.info_requested", "info_requested", "2026-12-08T11:00:00Z"),
    mv(12, "b", "case.info_confirmed", "submitted_to_kip", "2026-12-08T12:00:00Z"),
    mv(13, "b", "case.accepted", "accepted_by_bank", "2026-12-08T13:00:00Z"),
    mv(14, "c", "case.submitted", "submitted_to_kip", "2026-12-08T00:00:00Z"),
  ];
  const s = computeStats(cases, [], events, new Date("2026-12-09T00:00:00Z").getTime());

  it("thời gian tới lần xem đầu: trung vị của 1 và 3 giờ", () => expect(s.medianHoursToFirstReview).toBe(2));
  it("đủ ngay lần đầu: 1 trên 2 hồ sơ đã được quyết định; hồ sơ chưa ai xem không tính", () => expect(s.firstTime).toEqual({ decided: 2, complete: 1 }));
  it("hỏi thêm từ 2 lần", () => expect(s.repeatRequests).toBe(1));
  it("thời gian ở từng trạng thái chỉ tính lần đã rời", () => {
    expect(s.stageHours).toEqual([
      { state: "submitted_to_kip", median: 1.5, n: 4 }, // a: 2h; b: 4h, 1h, 1h
      { state: "info_requested", median: 3.5, n: 2 }, // 6h, 1h
    ]);
  });
  it("chuyển người xử lý: 1 trên 2 hồ sơ từng có người nhận", () => expect(s.handoff).toEqual({ assigned: 2, handedOff: 1 }));
  it("hồ sơ đang ở từng bước và tuổi lâu nhất: bước đang tắc hiện ra dù chưa ai rời", () => {
    expect(s.stageNow).toEqual([
      { state: "submitted_to_kip", n: 1, oldestHours: 24 }, // c gửi lúc 00:00, đo lúc 00:00 hôm sau
      { state: "accepted_by_bank", n: 2, oldestHours: 22 }, // a tiếp nhận 02:00, b 13:00 (11 giờ)
    ]);
  });
  it("hồ sơ chỉ bị từ chối không tính vào 'đủ ngay lần đầu'", () => {
    const d = computeStats([cs("x", "declined_by_bank", "other")], [], [mv(1, "x", "case.submitted", "submitted_to_kip", "2026-12-08T00:00:00Z"), mv(2, "x", "case.declined", "declined_by_bank", "2026-12-08T01:00:00Z")], new Date("2026-12-09T00:00:00Z").getTime());
    expect(d.firstTime).toEqual({ decided: 0, complete: 0 });
  });
});
