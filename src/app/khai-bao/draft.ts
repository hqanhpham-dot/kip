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
