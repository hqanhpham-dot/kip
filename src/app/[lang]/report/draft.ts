"use client";
/**
 * Nháp lưu trên thiết bị (localStorage), hết hạn sau 24 giờ không dùng (PRD: thiết bị chung).
 * Chỉ lưu phần cần để làm tiếp: giao dịch (4 số cuối tài khoản chuyển, không lưu số đầy đủ), tài khoản nhận
 * và chuyện đã xảy ra. Không lưu tên, email, tên chủ tài khoản, quan hệ: các mục này nằm ở bước cuối, nhập lại nhanh.
 * Chọn "Máy dùng chung" thì không lưu gì trên máy và xoá nháp đang có.
 */
export type Unknownable = { value: string; unknown: boolean };

export interface TxForm {
  amount: string;
  date: string;
  time: string;
  timeUnknown: boolean;
  senderLast4: string;
  /** Khách không nhớ 4 số cuối. */
  senderUnknown?: boolean;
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
  /** Đã gọi tổng đài ngân hàng chưa. "" = chưa trả lời. */
  bankCalled: "yes" | "no" | "";
  /** Mã tiếp nhận cuộc gọi, nếu tổng đài cho. */
  callRef: string;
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
  reportedToPolice: "unknown", bankCalled: "", callRef: "", contactName: "", email: "", sharedDevice: "", commitment: false, updatedAt: Date.now(),
});

/** Dữ liệu mẫu cho kịch bản demo. Toàn bộ là giả; không có số điện thoại (kể cả số giả). */
export const sampleDraft = (lang: "vi" | "en" = "en"): DraftForm => ({
  ...emptyDraft(),
  txs: [{
    ...emptyTx(), amount: "12500000", time: "14:05", senderLast4: "4821",
    receivingAccount: { value: "970400003317", unknown: false }, receivingBank: { value: lang === "vi" ? "Ngân hàng B (mô phỏng)" : "Bank B (simulated)", unknown: false },
    transferNote: "DAT COC DON HANG 0427",
  }],
  indicators: [{ kind: "social", value: lang === "vi" ? "Zalo: Điện Thoại Giá Tốt (tên giả)" : "Zalo: Best Price Phone Shop (made-up name)" }],
  scamType: "shopping",
  description: lang === "vi"
    ? "Tôi đặt mua điện thoại ở một cửa hàng online. Người bán nhắn Zalo, bảo đặt cọc 12,5 triệu đồng để giữ hàng, rồi chặn tôi."
    : "I ordered a phone from an online shop. The seller messaged me on Zalo, asked for a 12.5 million VND deposit to hold it, then blocked me.",
  reportedToPolice: "no",
  bankCalled: "yes",
  contactName: lang === "vi" ? "Lan (nhân vật mẫu)" : "Lan (sample persona)",
  email: "lan@example.invalid",
  sharedDevice: "no",
});

/** Các trường nhận diện cá nhân: không bao giờ ghi xuống máy. */
const PERSONAL_FIELDS = ["contactName", "email", "ownerName", "relation", "commitment"] as const;
/** Lệch đồng hồ tối đa chấp nhận cho mốc lưu ở tương lai. */
const CLOCK_SKEW = 5 * 60 * 1000;

/** Bản ghi xuống máy: bỏ trường cá nhân, gắn mốc lưu. */
export function toStored(d: DraftForm, now: number): Record<string, unknown> {
  const out: Record<string, unknown> = { ...d, updatedAt: now };
  for (const k of PERSONAL_FIELDS) delete out[k];
  return out;
}

/**
 * Đọc nháp đã lưu. Trả null (và báo cần xoá) khi: hỏng, sai cấu trúc, thiếu mốc lưu, mốc lưu ở tương lai, quá 24 giờ.
 * Trước đây nháp thiếu hoặc sai updatedAt (NaN) không bao giờ hết hạn.
 */
export function parseStored(raw: string | null, now: number): { draft: DraftForm | null; discard: boolean } {
  if (raw == null) return { draft: null, discard: false };
  try {
    const d = JSON.parse(raw) as Partial<DraftForm> | null;
    const at = d?.updatedAt;
    if (!d || typeof d !== "object" || !Array.isArray(d.txs) || d.txs.length === 0
      || typeof at !== "number" || !Number.isFinite(at) || at > now + CLOCK_SKEW || now - at > TTL) {
      return { draft: null, discard: true };
    }
    const base = emptyDraft();
    return {
      draft: {
        ...base, ...d,
        // Không nhận lại trường cá nhân dù bản cũ có lưu.
        contactName: "", email: "", ownerName: "", relation: "", commitment: false,
        indicators: Array.isArray(d.indicators) ? d.indicators : [],
        txs: d.txs.map((t) => ({ ...emptyTx(), ...t, channel: t.channel ?? "bank_transfer" })),
        updatedAt: at,
      },
      discard: false,
    };
  } catch {
    return { draft: null, discard: true };
  }
}

export function loadDraft(): DraftForm | null {
  try {
    const { draft, discard } = parseStored(localStorage.getItem(KEY), Date.now());
    if (discard) localStorage.removeItem(KEY);
    if (draft) localStorage.setItem(KEY, JSON.stringify(toStored(draft, draft.updatedAt))); // ghi lại bản đã lọc
    return draft;
  } catch { return null; }
}
export function saveDraft(d: DraftForm) {
  try {
    if (d.sharedDevice === "yes") { localStorage.removeItem(KEY); return; }
    localStorage.setItem(KEY, JSON.stringify(toStored(d, Date.now())));
  } catch { /* bộ nhớ đầy hoặc bị chặn */ }
}
export function clearDraft() {
  try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ }
}
/** Gọi khi mở bất kỳ trang nào: xoá nháp hỏng hoặc quá hạn, kể cả khi người dùng không quay lại form. */
export function sweepExpiredDraft() {
  try {
    const { discard } = parseStored(localStorage.getItem(KEY), Date.now());
    if (discard) localStorage.removeItem(KEY);
  } catch { /* bỏ qua */ }
}

export const parseAmount = (s: string) => Number(s.replace(/\D/g, "")) || 0;

/** Giờ khách tự đánh dấu đã gọi tổng đài ở trang khẩn cấp. Chỉ lưu trên máy này; form khai báo dùng để điền sẵn "Rồi". */
export const CALLED_KEY = "kip.khan.called";
