import { CHANNELS, EVENT_LABELS, EVIDENCE_KINDS, INDICATOR_KINDS, OUTCOMES, RELATIONS, SCAM_TYPES,
  type CaseRow, type EventRow, type EvidenceRow, type IndicatorRow, type TxRow } from "./case-types";
import { formatDateTime, formatVnd, groupAccount } from "./format";

/**
 * Bản tóm tắt hồ sơ do khách tự tải về. Chỉ dùng dữ liệu đã có của hồ sơ.
 * Không phải văn bản của ngân hàng, không xác nhận giữ hay hoàn tiền.
 */
export const SUMMARY_DISCLAIMER =
  "Bản tóm tắt này do bạn tự tạo từ thông tin đã khai trên Kịp (bản demo, dữ liệu giả). " +
  "Đây không phải văn bản hay xác nhận của ngân hàng, và không cho biết tiền đã được giữ hay hoàn trả. " +
  "Các mốc của ngân hàng bên dưới là ghi nhận của ngân hàng mô phỏng.";

export interface SummaryData {
  c: CaseRow;
  bankName: string;
  txs: TxRow[];
  indicators: IndicatorRow[];
  evidence: EvidenceRow[];
  events: EventRow[];
  generatedAt: Date;
}

export interface SummarySection { title: string; rows: [string, string][]; lines?: string[] }

const dmy = (iso: string) => iso.split("-").reverse().join("/");
const POLICE: Record<string, string> = { yes: "Rồi", no: "Chưa", unknown: "Không chắc" };

export function txTime(t: TxRow) {
  return t.time_kind === "exact" ? `${t.time_from.slice(0, 5)}, ${dmy(t.tx_date)}` : `không nhớ giờ, ngày ${dmy(t.tx_date)}`;
}

export function eventActor(e: EventRow, bankName: string) {
  return e.actor_kind === "bank_staff" ? `${bankName}${e.manual_record ? " (ghi nhận thủ công)" : ""}` : e.actor_kind === "customer" ? "Bạn" : "Kịp";
}

export function buildSummary(d: SummaryData): SummarySection[] {
  const { c } = d;
  const s: SummarySection[] = [];
  s.push({ title: "Hồ sơ", rows: [
    ["Mã hồ sơ", c.code],
    ["Ngân hàng tiếp nhận", d.bankName],
    ["Gửi lên Kịp lúc", c.submitted_at ? formatDateTime(c.submitted_at) : "Chưa gửi"],
    ...(c.outcome_code ? [["Kết quả do ngân hàng ghi nhận", `${OUTCOMES[c.outcome_code] ?? c.outcome_code}${c.outcome_refunded_vnd ? `: ${formatVnd(Number(c.outcome_refunded_vnd))}` : ""}`] as [string, string]] : []),
  ] });
  d.txs.forEach((t, i) => s.push({ title: d.txs.length > 1 ? `Giao dịch ${i + 1}` : "Giao dịch", rows: [
    ["Số tiền", formatVnd(Number(t.amount_vnd))],
    ["Chuyển bằng", CHANNELS[t.channel] ?? "Khác"],
    ["Lúc", txTime(t)],
    ["Từ tài khoản (4 số cuối)", t.sender_account_last4 ?? "Không nhớ (ngân hàng tra được)"],
    ["Tới tài khoản", t.receiving_account ? groupAccount(t.receiving_account) : t.has_receipt_image ? "Chưa biết, có ảnh biên lai" : "Chưa biết"],
    ["Ngân hàng nhận", t.receiving_bank ?? "Chưa biết"],
    ["Mã giao dịch", t.trace_code ?? "Chưa biết"],
    ...(t.transfer_note ? [["Nội dung chuyển khoản", t.transfer_note] as [string, string]] : []),
  ] }));
  s.push({ title: "Thông tin đã khai", rows: [
    ["Thủ đoạn gần nhất với", c.scam_type ? SCAM_TYPES[c.scam_type] ?? c.scam_type : "Chưa chọn"],
    ["Người khai", c.filed_by === "on_behalf" ? `Khai hộ ${c.owner_name ?? ""}${c.owner_relation ? ` (${RELATIONS[c.owner_relation] ?? c.owner_relation})` : ""}` : "Chính chủ tài khoản"],
    ["Đã gọi tổng đài ngân hàng", c.bank_called === "yes" ? `Rồi${c.bank_call_ref ? `, mã tiếp nhận ${c.bank_call_ref}` : ""}` : c.bank_called === "no" ? "Chưa, lúc khai" : "Không khai"],
    ["Đã trình báo công an", POLICE[c.reported_to_police ?? "unknown"]],
    ...d.indicators.map((x) => [`Liên hệ qua ${INDICATOR_KINDS[x.kind]?.label ?? x.kind}`, x.value_display] as [string, string]),
  ], lines: c.description ? [`Chuyện đã xảy ra: ${c.description}`] : [] });
  s.push({ title: "Bằng chứng đã tải lên", rows: d.evidence.map((e, i) =>
    [`${i + 1}. ${EVIDENCE_KINDS[e.kind] ?? "Khác"}`, `${e.mime_type === "application/pdf" ? "PDF" : "Ảnh"}, ${Math.max(1, Math.round(e.size_bytes / 1024))} KB, tải lúc ${formatDateTime(e.created_at)}`] as [string, string]),
    lines: d.evidence.length ? [] : ["Chưa có tệp nào."] });
  s.push({ title: "Dòng thời gian", rows: d.events.map((e) =>
    [`${formatDateTime(e.created_at)} · ${eventActor(e, d.bankName)}`, e.customer_text ?? EVENT_LABELS[e.event] ?? e.event] as [string, string]) });
  return s;
}

export function summaryText(d: SummaryData): string {
  const out = [`TÓM TẮT HỒ SƠ ${d.c.code}`, `Tạo lúc ${formatDateTime(d.generatedAt.toISOString())}`, "", SUMMARY_DISCLAIMER, ""];
  for (const sec of buildSummary(d)) {
    out.push(sec.title.toUpperCase());
    for (const [k, v] of sec.rows) out.push(`- ${k}: ${v}`);
    for (const l of sec.lines ?? []) out.push(l);
    out.push("");
  }
  out.push("Kịp và ngân hàng không bao giờ hỏi mật khẩu, mã PIN hay OTP.");
  return out.join("\n");
}
