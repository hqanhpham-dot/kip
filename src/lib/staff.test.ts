import { describe, expect, it } from "vitest";
import { caseCompleteness, infoRequestCount, nextAction, overThreshold, queueOf, waitingSince } from "./staff";
import type { CaseRow, EventRow, TxRow } from "./case-types";

const tx = (p: Partial<TxRow> = {}): TxRow => ({
  id: "t", case_id: "c", tx_date: "2026-12-08", time_kind: "exact", time_from: "14:05:00", time_to: null, amount_vnd: 12500000,
  sender_account_last4: "1234", receiving_account: "1234567890", receiving_bank: "Ngân hàng B (mô phỏng)", trace_code: "TRC1",
  transfer_note: null, has_receipt_image: false, channel: "bank_transfer", ...p,
});
const ev = (id: number, event: string): EventRow => ({ id, case_id: "c", event, transition_id: null, actor_kind: "bank_staff", from_state: null,
  to_state: null, manual_record: false, visible_to_customer: true, customer_text: null, payload: {}, created_at: "2026-12-08T07:00:00Z" });

describe("độ đầy đủ hồ sơ cho nhân viên", () => {
  it("đủ khi có tài khoản, ngân hàng, mã giao dịch", () => expect(caseCompleteness([tx()]).status).toBe("complete"));
  it("thiếu mã giao dịch là 'cần tra cứu nội bộ', không phải 'thiếu'", () => {
    expect(caseCompleteness([tx({ trace_code: null })])).toEqual({ status: "bank_lookup", detail: ["Mã giao dịch"] });
  });
  it("không có tài khoản nhận nhưng có biên lai: tra cứu nội bộ", () => {
    expect(caseCompleteness([tx({ receiving_account: null, has_receipt_image: true })]).status).toBe("bank_lookup");
  });
  it("không có cả tài khoản nhận lẫn biên lai: thiếu", () => {
    expect(caseCompleteness([tx({ receiving_account: null })]).status).toBe("missing");
  });
});

describe("hàng đợi", () => {
  const c = (state: CaseRow["state"]) => ({ state } as CaseRow);
  it("cần bổ sung, khách chưa trả lời: chờ khách", () => expect(queueOf(c("info_requested"), [ev(1, "case.info_requested")])).toBe("await_customer"));
  it("khách đã gửi bổ sung sau yêu cầu: về lại nhân viên", () => {
    expect(queueOf(c("info_requested"), [ev(1, "case.info_requested"), ev(2, "case.info_submitted")])).toBe("act");
  });
  it("đã gửi yêu cầu hỗ trợ: chờ liên ngân hàng", () => expect(queueOf(c("interbank_request_recorded"), [])).toBe("await_interbank"));
  it("đã đóng hoặc từ chối", () => {
    expect(queueOf(c("closed"), [])).toBe("done");
    expect(queueOf(c("declined_by_bank"), [])).toBe("done");
  });
});

describe("tin nhắn của khách trên hàng đợi", () => {
  const c = (state: CaseRow["state"]) => ({ state } as CaseRow);
  const msg = (id: number, author: "customer" | "bank_staff"): EventRow => ({ ...ev(id, "message.posted"), actor_kind: author, visible_to_customer: false, payload: { author_kind: author } });
  it("khách nhắn sau bước cuối của nhân viên: về lại nhân viên, việc tiếp theo là trả lời", () => {
    const events = [ev(1, "case.interbank_request_recorded"), msg(2, "customer")];
    expect(queueOf(c("interbank_request_recorded"), events)).toBe("act");
    expect(nextAction(c("interbank_request_recorded"), "act", events)).toBe("Trả lời tin nhắn của khách");
  });
  it("khách nhắn kèm tệp (tin rồi đến sự kiện tải tệp): vẫn là tin cần trả lời", () => {
    const events = [ev(1, "case.accepted"), msg(2, "customer"), { ...ev(3, "evidence.uploaded"), actor_kind: "customer" as const }];
    expect(nextAction(c("accepted_by_bank"), "act", events)).toBe("Trả lời tin nhắn của khách");
  });
  it("nhân viên đã trả lời: về hàng đợi theo trạng thái", () => {
    expect(queueOf(c("interbank_request_recorded"), [ev(1, "case.interbank_request_recorded"), msg(2, "customer"), msg(3, "bank_staff")])).toBe("await_interbank");
  });
  it("khách trả lời từng mục rồi gửi bổ sung: là phần bổ sung, không phải tin cần trả lời", () => {
    const events = [ev(1, "case.info_requested"), msg(2, "customer"), { ...ev(3, "case.info_submitted"), actor_kind: "customer" as const }];
    expect(queueOf(c("info_requested"), events)).toBe("act");
    expect(nextAction(c("info_requested"), "act", events)).toBe("Xem phần bổ sung của khách");
  });
  it("hồ sơ đã đóng không quay lại hàng đợi", () => expect(queueOf(c("closed"), [msg(1, "customer")])).toBe("done"));
});

describe("ngưỡng chờ nội bộ", () => {
  const at = (id: number, event: string, iso: string, actor: EventRow["actor_kind"] = "bank_staff"): EventRow => ({ ...ev(id, event), created_at: iso, actor_kind: actor });
  const c = (state: CaseRow["state"]) => ({ state, created_at: "2026-12-08T00:00:00Z", submitted_at: "2026-12-08T00:00:00Z" } as CaseRow);
  const now = new Date("2026-12-08T07:30:00Z").getTime();
  it("chờ tiếp nhận 7,5 giờ với ngưỡng 4 giờ: quá 3 giờ", () => {
    expect(overThreshold(c("submitted_to_kip"), [at(1, "case.submitted", "2026-12-08T00:00:00Z", "customer")], { accept: 4 }, now))
      .toEqual({ kind: "accept", hours: 4, over: 3 });
  });
  it("chưa đặt ngưỡng thì không báo", () => expect(overThreshold(c("submitted_to_kip"), [], {}, now)).toBeNull());
  it("đang chờ khách thì không tính vào ngưỡng của nhân viên", () => {
    expect(overThreshold(c("info_requested"), [at(1, "case.info_requested", "2026-12-08T00:00:00Z")], { reply: 1 }, now)).toBeNull();
  });
});

describe("đồng hồ chờ không bị đặt lại bởi việc không đổi lượt chờ", () => {
  const at = (id: number, event: string, iso: string, actor: EventRow["actor_kind"] = "bank_staff"): EventRow => ({ ...ev(id, event), actor_kind: actor, created_at: iso });
  const sub = at(1, "case.submitted", "2026-12-08T01:00:00Z", "customer");
  const c = (state: CaseRow["state"]) => ({ state, submitted_at: "2026-12-08T01:00:00Z", created_at: "2026-12-08T00:00:00Z" } as CaseRow);
  const NOW = new Date("2026-12-08T09:00:00Z").getTime();

  it("mở xem, ghi chú, nhận hồ sơ không làm mất cảnh báo chờ tiếp nhận", () => {
    const evs = [sub, at(2, "case.opened_by_staff", "2026-12-08T08:30:00Z"), at(3, "note.added", "2026-12-08T08:40:00Z"), at(4, "case.assigned", "2026-12-08T08:50:00Z")];
    expect(waitingSince(c("submitted_to_kip"), evs)).toBe("2026-12-08T01:00:00Z");
    expect(overThreshold(c("submitted_to_kip"), evs, { accept: 4 }, NOW)).toEqual({ kind: "accept", hours: 4, over: 4 });
  });
  it("khách gửi bổ sung: đếm từ lúc khách gửi, không từ lúc hỏi", () => {
    const evs = [sub, at(2, "case.info_requested", "2026-12-08T02:00:00Z"), at(3, "case.info_submitted", "2026-12-08T05:00:00Z", "customer"), at(4, "case.opened_by_staff", "2026-12-08T08:00:00Z")];
    expect(waitingSince(c("info_requested"), evs)).toBe("2026-12-08T05:00:00Z");
  });
  it("đã tiếp nhận: đếm từ lúc tiếp nhận", () => {
    const evs = [sub, at(2, "case.accepted", "2026-12-08T03:00:00Z"), at(3, "case.priority_set", "2026-12-08T08:00:00Z")];
    expect(waitingSince(c("accepted_by_bank"), evs)).toBe("2026-12-08T03:00:00Z");
  });
  it("đếm số lần hỏi thêm", () => {
    expect(infoRequestCount([sub, ev(2, "case.info_requested"), ev(3, "case.info_confirmed"), ev(4, "case.info_requested")])).toBe(2);
  });
});
