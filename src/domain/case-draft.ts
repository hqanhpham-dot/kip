import { z } from "zod";
import { type Lang, tFor } from "@/lib/i18n";

/**
 * Dữ liệu khai báo (PRD, mục "Dữ liệu cần thu và lưu"). Chỉ thu những gì
 * Mẫu 01 và đơn tra soát cần. Không bao giờ thu: mật khẩu, PIN, OTP, số CCCD,
 * số thẻ đầy đủ, ảnh khuôn mặt.
 *
 * "Chưa biết" không phải "nhập sai": các trường cho phép chưa biết dùng
 * giá trị UNKNOWN thay vì để trống.
 */
export const UNKNOWN = "unknown" as const;
const unknownOr = <T extends z.ZodType>(t: T) => z.union([t, z.literal(UNKNOWN)]);

const digits = z.string().regex(/^\d{6,19}$/, "Account numbers contain digits only");

export const TransactionDraft = z.object({
  /** Ngày bắt buộc; giờ có thể là khoảng ước lượng. */
  date: z.iso.date(),
  time: z.union([
    z.object({ kind: z.literal("exact"), value: z.string().regex(/^\d{2}:\d{2}$/) }),
    z.object({ kind: z.literal("range"), from: z.string().regex(/^\d{2}:\d{2}$/), to: z.string().regex(/^\d{2}:\d{2}$/) }),
  ]),
  amountVnd: z.number().int().positive().max(100_000_000_000),
  /** Chỉ 4 số cuối tài khoản chuyển; ngân hàng tra số đầy đủ. */
  /** 4 số cuối, hoặc UNKNOWN khi khách không nhớ (ngân hàng của khách tra được). */
  senderAccountLast4: z.union([z.string().regex(/^\d{4}$/), z.literal(UNKNOWN)]),
  receivingAccount: unknownOr(digits),
  receivingBank: unknownOr(z.string().min(2).max(80)),
  traceCode: unknownOr(z.string().min(4).max(40)),
  transferNote: z.string().max(210).optional(),
  hasReceiptImage: z.boolean().default(false),
});
export type TransactionDraft = z.infer<typeof TransactionDraft>;

export const CaseDraft = z.object({
  /** Ngân hàng của khách (TCYC). Trong demo: chỉ ngân hàng mô phỏng. */
  customerBankId: z.string().min(1),
  transactions: z.array(TransactionDraft).min(1).max(10),
  scamType: z.enum(["impersonation_authority", "investment", "online_job", "shopping", "romance", "loan", "other"]),
  description: z.string().min(10).max(4000),
  filedBy: z.union([
    z.object({ kind: z.literal("self") }),
    z.object({
      kind: z.literal("on_behalf"),
      ownerName: z.string().min(2).max(120),
      relation: z.enum(["child", "spouse", "parent", "sibling", "other"]),
    }),
  ]),
  reportedToPolice: unknownOr(z.boolean()),
  contactName: z.string().min(2).max(120),
  commitmentAccepted: z.literal(true),
});
export type CaseDraft = z.infer<typeof CaseDraft>;

/** Ba nhóm khách thấy trước khi gửi, và nhãn nhân viên thấy (Phase 4). */
export type FieldStatus = "complete" | "bank_lookup" | "missing";

export interface Form01Check { field: string; label: string; status: FieldStatus }

/**
 * Đối chiếu các trường bắt buộc của Mẫu 01 cho một giao dịch.
 * - complete: đã có
 * - bank_lookup: khách chọn "chưa biết", ngân hàng tra nội bộ được (không chặn)
 * - missing: thiếu thật, chặn gửi giao dịch đó
 */
export function checkForm01(tx: TransactionDraft, lang: Lang = "en"): Form01Check[] {
  const t = tFor(lang);
  const st = (v: unknown): FieldStatus => (v === UNKNOWN ? "bank_lookup" : "complete");
  const checks: Form01Check[] = [
    { field: "datetime", label: t("Transaction date and time", "Ngày giờ giao dịch"), status: "complete" },
    { field: "amount", label: t("Amount", "Số tiền"), status: "complete" },
    { field: "sender_account", label: t("Sending account", "Tài khoản chuyển"), status: "bank_lookup" },
    { field: "receiving_account", label: t("Receiving account", "Tài khoản nhận"),
      status: tx.receivingAccount === UNKNOWN ? (tx.hasReceiptImage ? "bank_lookup" : "missing") : "complete" },
    { field: "receiving_bank", label: t("Receiving bank", "Ngân hàng nhận tiền"), status: st(tx.receivingBank) },
    { field: "trace_code", label: t("Transaction reference", "Mã giao dịch"), status: st(tx.traceCode) },
  ];
  return checks;
}

/** Ngân hàng cần ít nhất tài khoản nhận hoặc ảnh biên lai (PRD, bảng ngoại lệ). */
export function canSubmitTransaction(tx: TransactionDraft): boolean {
  return !checkForm01(tx).some((c) => c.status === "missing");
}
