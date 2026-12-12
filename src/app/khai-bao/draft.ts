"use client";
/**
 * Nháp lưu trên thiết bị (localStorage), hết hạn sau 24 giờ không dùng (PRD: thiết bị chung).
 * Nháp chỉ giữ 4 số cuối tài khoản chuyển.
 */
export type Unknownable = { value: string; unknown: boolean };

export interface TxForm {
  amount: string;
  date: string;
  time: string;
  timeUnknown: boolean;
  senderLast4: string;
  receivingAccount: Unknownable;
  receivingBank: Unknownable;
  traceCode: Unknownable;
  transferNote: string;
  hasReceipt: boolean;
  channel: string;
}

export interface IndicatorForm { kind: string; value: string }

export interface DraftForm {
  txs: TxForm[];
  indicators: IndicatorForm[];
  scamType: string;
  description: string;
  filedBy: "self" | "on_behalf";
  ownerName: string;
  relation: string;
  reportedToPolice: "yes" | "no" | "unknown";
  contactName: string;
  email: string;
  sharedDevice: "yes" | "no" | "";
  commitment: boolean;
  caseId?: string;
  submitKey?: string;
  updatedAt: number;
}

const KEY = "kip.draft.v1";
const TTL = 24 * 60 * 60 * 1000;

export const emptyTx = (): TxForm => ({
  amount: "", date: new Date().toISOString().slice(0, 10), time: "", timeUnknown: false, senderLast4: "",
  receivingAccount: { value: "", unknown: false }, receivingBank: { value: "", unknown: false },
  traceCode: { value: "", unknown: true }, transferNote: "", hasReceipt: false, channel: "bank_transfer",
});

export const emptyDraft = (): DraftForm => ({
  txs: [emptyTx()], indicators: [], scamType: "", description: "", filedBy: "self", ownerName: "", relation: "",
  reportedToPolice: "unknown", contactName: "", email: "", sharedDevice: "", commitment: false, updatedAt: Date.now(),
});

/** Dữ liệu mẫu cho kịch bản demo. Toàn bộ là giả; không có số điện thoại (kể cả số giả). */
export const sampleDraft = (): DraftForm => ({
  ...emptyDraft(),
  txs: [{
    ...emptyTx(), amount: "12500000", time: "14:05", senderLast4: "4821",
    receivingAccount: { value: "970400003317", unknown: false }, receivingBank: { value: "Ngân hàng B (mô phỏng)", unknown: false },
    transferNote: "DAT COC DON HANG 0427",
  }],
  indicators: [{ kind: "social", value: "Zalo: Shop Điện Thoại Giá Tốt (tên giả)" }],
  scamType: "shopping",
  description: "Tôi đặt mua điện thoại trên một trang bán hàng. Người bán nhắn qua Zalo, bảo chuyển cọc 12,5 triệu để giữ hàng, rồi chặn liên lạc.",
  reportedToPolice: "no",
  contactName: "Lan (nhân vật mẫu)",
  email: "lan@example.invalid",
  sharedDevice: "no",
});

export function loadDraft(): DraftForm | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as DraftForm;
    if (Date.now() - d.updatedAt > TTL) { localStorage.removeItem(KEY); return null; }
    // Nháp lưu từ bản trước chưa có các trường mới.
    return { ...d, indicators: d.indicators ?? [], txs: d.txs.map((t) => ({ ...t, channel: t.channel ?? "bank_transfer" })) };
  } catch { return null; }
}
export function saveDraft(d: DraftForm) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...d, updatedAt: Date.now() })); } catch { /* bộ nhớ đầy hoặc bị chặn */ }
}
export function clearDraft() {
  try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ }
}

export const parseAmount = (s: string) => Number(s.replace(/\D/g, "")) || 0;
