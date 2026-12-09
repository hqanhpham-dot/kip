import { describe, expect, it } from "vitest";
import { caseCompleteness, queueOf } from "./staff";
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
