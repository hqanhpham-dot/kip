import { describe, expect, it } from "vitest";
import { buildSummary, summaryText, SUMMARY_DISCLAIMER, type SummaryData } from "./case-summary";
import { findBannedPhrases } from "@/domain/banned-phrases";
import type { CaseRow, EventRow, TxRow } from "./case-types";

const c = { id: "c1", code: "KIP-DEMO-0427", bank_id: "b", customer_user_id: "u", state: "accepted_by_bank", previous_state: null,
  filed_by: "self", owner_name: null, owner_relation: null, owner_contacted: false, scam_type: "shopping", description: "Người bán giả gửi link đặt cọc.",
  reported_to_police: "no", contact_name: "Lan", contact_email: "lan@example.invalid", submitted_at: "2026-12-12T07:32:00Z",
  created_at: "2026-12-12T07:20:00Z", is_sample: false, assigned_to: null, priority: "normal", outcome_code: null, outcome_refunded_vnd: null } as CaseRow;
const tx = { id: "t1", case_id: "c1", tx_date: "2026-12-12", time_kind: "exact", time_from: "14:05:00", time_to: null, amount_vnd: 12500000,
  sender_account_last4: "1234", receiving_account: "970400001234", receiving_bank: "Ngân hàng B (mô phỏng)", trace_code: null,
  transfer_note: null, has_receipt_image: false, channel: "bank_transfer" } as TxRow;
const ev = { id: 1, case_id: "c1", event: "case.submitted", actor_kind: "customer", manual_record: false, created_at: "2026-12-12T07:32:00Z",
  customer_text: "Hồ sơ đã được gửi lên Kịp. Ngân hàng chưa xác nhận tiếp nhận." } as unknown as EventRow;
const data: SummaryData = { c, bankName: "Ngân hàng A (mô phỏng)", txs: [tx], indicators: [], evidence: [], events: [ev], generatedAt: new Date("2026-12-12T08:00:00Z") };

describe("bản tóm tắt hồ sơ", () => {
  it("có đủ giao dịch, thông tin đã khai, bằng chứng, dòng thời gian", () => {
    expect(buildSummary(data).map((s) => s.title)).toEqual(["Hồ sơ", "Giao dịch", "Thông tin đã khai", "Bằng chứng đã tải lên", "Dòng thời gian"]);
  });
  it("nói rõ không phải văn bản ngân hàng, không lộ email, không có câu hứa giữ hay lấy lại tiền", () => {
    const t = summaryText(data);
    expect(t).toContain(SUMMARY_DISCLAIMER);
    expect(t).toContain("9704 0000 1234");
    expect(t).not.toContain("lan@example.invalid");
    expect(findBannedPhrases(t, { accepted: true })).toEqual([]);
  });
});
