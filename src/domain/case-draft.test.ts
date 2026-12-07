import { describe, expect, it } from "vitest";
import { CaseDraft, canSubmitTransaction, checkForm01, TransactionDraft, UNKNOWN } from "./case-draft";
import { findOtpLike, lastFour } from "./sensitive-input";

const tx = TransactionDraft.parse({
  date: "2026-12-07", time: { kind: "exact", value: "14:05" }, amountVnd: 12_500_000,
  senderAccountLast4: "1234", receivingAccount: "1234567890", receivingBank: "Ngân hàng B (mô phỏng)",
  traceCode: UNKNOWN,
});

describe("Mẫu 01", () => {
  it("mã giao dịch chưa biết là 'ngân hàng tra', không chặn gửi", () => {
    expect(checkForm01(tx).find((c) => c.field === "trace_code")?.status).toBe("bank_lookup");
    expect(canSubmitTransaction(tx)).toBe(true);
  });
  it("thiếu cả tài khoản nhận lẫn biên lai thì chặn giao dịch đó", () => {
    const t2 = { ...tx, receivingAccount: UNKNOWN, hasReceiptImage: false } as const;
    expect(canSubmitTransaction(t2)).toBe(false);
    expect(canSubmitTransaction({ ...t2, hasReceiptImage: true })).toBe(true);
  });
  it("số tài khoản có chữ cái bị từ chối", () => {
    expect(TransactionDraft.safeParse({ ...tx, receivingAccount: "12345O7890" }).success).toBe(false);
  });
  it("chỉ chấp nhận 4 số cuối tài khoản chuyển", () => {
    expect(TransactionDraft.safeParse({ ...tx, senderAccountLast4: "0123456789" }).success).toBe(false);
    expect(lastFour("0123 4567 89")).toBe("6789");
  });
  it("hồ sơ phải có cam kết và 1–10 giao dịch", () => {
    const base = { customerBankId: "bank-a", transactions: [tx], scamType: "investment", description: "Người lạ mời đầu tư rồi chặn liên lạc.",
      filedBy: { kind: "self" }, reportedToPolice: UNKNOWN, contactName: "Khách Mẫu", commitmentAccepted: true };
    expect(CaseDraft.safeParse(base).success).toBe(true);
    expect(CaseDraft.safeParse({ ...base, commitmentAccepted: false }).success).toBe(false);
    expect(CaseDraft.safeParse({ ...base, transactions: Array(11).fill(tx) }).success).toBe(false);
  });
  it("khai hộ bắt buộc tên chủ tài khoản và quan hệ", () => {
    const r = CaseDraft.shape.filedBy.safeParse({ kind: "on_behalf", relation: "child" });
    expect(r.success).toBe(false);
  });
});

describe("chuỗi giống OTP", () => {
  it("bắt chuỗi 6 số đứng riêng và chuỗi số cạnh từ OTP", () => {
    expect(findOtpLike("họ bảo đọc mã 482913 cho họ")).toHaveLength(1);
    expect(findOtpLike("mã OTP là 4829")).toHaveLength(1);
  });
  it("không bắt số tiền hay giờ", () => {
    expect(findOtpLike("chuyển 12.500.000 đ lúc 14:05")).toEqual([]);
  });
});
