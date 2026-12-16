import { labels, type CaseRow, type EventRow, type EvidenceRow, type IndicatorRow, type TxRow } from "./case-types";
import { formatDateTime, formatVnd, groupAccount } from "./format";
import { type Lang, tFor } from "./i18n";

/**
 * Bản tóm tắt hồ sơ do khách tự tải về. Chỉ dùng dữ liệu đã có của hồ sơ.
 * Không phải văn bản của ngân hàng, không xác nhận giữ hay hoàn tiền.
 */
export const SUMMARY_DISCLAIMER =
  "You created this summary yourself from what you entered on Kip (demo, fake data). " +
  "It is not a bank document or confirmation, and it does not confirm any hold or refund of money. " +
  "The bank milestones below were recorded by the simulated bank.";
export const SUMMARY_DISCLAIMER_VI =
  "Bạn tự tạo bản tóm tắt này từ những gì đã nhập trên Kip (bản demo, dữ liệu giả). " +
  "Đây không phải văn bản hay xác nhận của ngân hàng, và không xác nhận việc giữ hay hoàn tiền. " +
  "Các mốc của ngân hàng bên dưới do ngân hàng mô phỏng ghi nhận.";
export const summaryDisclaimer = (lang: Lang) => (lang === "vi" ? SUMMARY_DISCLAIMER_VI : SUMMARY_DISCLAIMER);

export interface SummaryData {
  c: CaseRow;
  bankName: string;
  txs: TxRow[];
  indicators: IndicatorRow[];
  evidence: EvidenceRow[];
  events: EventRow[];
  generatedAt: Date;
  lang?: Lang;
}

export interface SummarySection { title: string; rows: [string, string][]; lines?: string[] }

const dmy = (iso: string) => iso.split("-").reverse().join("/");

export function txTime(tx: TxRow, lang: Lang = "en") {
  const t = tFor(lang);
  return tx.time_kind === "exact" ? `${tx.time_from.slice(0, 5)}, ${dmy(tx.tx_date)}` : t(`time not remembered, on ${dmy(tx.tx_date)}`, `không nhớ giờ, ngày ${dmy(tx.tx_date)}`);
}

export function eventActor(e: EventRow, bankName: string, lang: Lang = "en") {
  const t = tFor(lang);
  return e.actor_kind === "bank_staff" ? `${bankName}${e.manual_record ? t(" (manual record)", " (ghi nhận thủ công)") : ""}` : e.actor_kind === "customer" ? t("You", "Bạn") : "Kip";
}

/** Câu khách tự ghi: dựng lại từ payload để hiện đúng ngôn ngữ (câu lưu trong DB là tiếng Anh). */
const SELF_RECORD: Record<string, [string, string]> = {
  called_bank: ["You called your bank.", "Bạn đã gọi ngân hàng."],
  reported_police: ["You reported it to the police.", "Bạn đã báo công an."],
  bank_reference: ["You noted a reference from your bank.", "Bạn đã ghi lại mã tham chiếu của ngân hàng."],
  note: ["You added a note.", "Bạn đã thêm ghi chú."],
};

/** Câu khách thấy cho một sự kiện, theo ngôn ngữ đang xem. */
export function eventText(e: EventRow, lang: Lang = "en"): string {
  if (e.event === "customer.self_record" && lang === "vi") {
    const p = (e.payload ?? {}) as { kind?: string; note?: string | null };
    const base = SELF_RECORD[p.kind ?? ""];
    if (base) return p.note ? `${base[1].replace(/\.$/, "")}: ${p.note}` : base[1];
  }
  return e.customer_text ?? labels(lang).EVENT_LABELS[e.event] ?? e.event;
}

export function buildSummary(d: SummaryData): SummarySection[] {
  const lang = d.lang ?? "en";
  const t = tFor(lang);
  const L = labels(lang);
  const fmt = (iso: string) => formatDateTime(iso, lang);
  const money = (n: number) => formatVnd(n, lang);
  const POLICE: Record<string, string> = { yes: t("Yes", "Có"), no: t("No", "Chưa"), unknown: t("Not sure", "Không chắc") };
  const unknown = t("Unknown", "Chưa biết");
  const { c } = d;
  const s: SummarySection[] = [];
  s.push({ title: t("Case", "Vụ việc"), rows: [
    [t("Case code", "Mã vụ việc"), c.code],
    [t("Handling bank", "Ngân hàng xử lý"), d.bankName],
    [t("Sent to Kip", "Gửi lên Kip"), c.submitted_at ? fmt(c.submitted_at) : t("Not sent", "Chưa gửi")],
    ...(c.outcome_code ? [[t("Outcome recorded by the bank", "Kết quả ngân hàng ghi nhận"), `${L.OUTCOMES[c.outcome_code] ?? c.outcome_code}${c.outcome_refunded_vnd ? `: ${money(Number(c.outcome_refunded_vnd))}` : ""}`] as [string, string]] : []),
  ] });
  d.txs.forEach((tx, i) => s.push({ title: d.txs.length > 1 ? t(`Transaction ${i + 1}`, `Giao dịch ${i + 1}`) : t("Transaction", "Giao dịch"), rows: [
    [t("Amount", "Số tiền"), money(Number(tx.amount_vnd))],
    [t("Paid by", "Hình thức"), L.CHANNELS[tx.channel] ?? L.CHANNELS.other],
    [t("When", "Thời gian"), txTime(tx, lang)],
    [t("From account (last 4 digits)", "Tài khoản chuyển (4 số cuối)"), tx.sender_account_last4 ?? t("Not remembered (the bank can look it up)", "Không nhớ (ngân hàng tra được)")],
    [t("To account", "Tài khoản nhận"), tx.receiving_account ? groupAccount(tx.receiving_account) : tx.has_receipt_image ? t("Unknown, receipt photo attached", "Chưa biết, có ảnh biên lai") : unknown],
    [t("Receiving bank", "Ngân hàng nhận tiền"), tx.receiving_bank ?? unknown],
    [t("Transaction reference", "Mã giao dịch"), tx.trace_code ?? unknown],
    ...(tx.transfer_note ? [[t("Transfer note", "Nội dung chuyển khoản"), tx.transfer_note] as [string, string]] : []),
  ] }));
  s.push({ title: t("What you reported", "Bạn đã khai"), rows: [
    [t("Closest scam type", "Kiểu lừa đảo gần nhất"), c.scam_type ? L.SCAM_TYPES[c.scam_type] ?? c.scam_type : t("Not chosen", "Chưa chọn")],
    [t("Reported by", "Người khai"), c.filed_by === "on_behalf" ? `${t("On behalf of", "Khai hộ")} ${c.owner_name ?? ""}${c.owner_relation ? ` (${L.RELATIONS[c.owner_relation] ?? c.owner_relation})` : ""}` : t("The account holder", "Chủ tài khoản")],
    [t("Called the bank hotline", "Đã gọi tổng đài ngân hàng"), c.bank_called === "yes" ? `${t("Yes", "Đã gọi")}${c.bank_call_ref ? t(`, call reference ${c.bank_call_ref}`, `, mã tham chiếu cuộc gọi ${c.bank_call_ref}`) : ""}` : c.bank_called === "no" ? t("Not at the time of reporting", "Chưa gọi lúc khai") : t("Not stated", "Không nêu")],
    [t("Reported to the police", "Đã báo công an"), POLICE[c.reported_to_police ?? "unknown"]],
    ...d.indicators.map((x) => [t(`Contacted via ${L.INDICATOR_KINDS[x.kind]?.label ?? x.kind}`, `Liên lạc qua ${L.INDICATOR_KINDS[x.kind]?.label ?? x.kind}`), x.value_display] as [string, string]),
  ], lines: c.description ? [t(`What happened: ${c.description}`, `Diễn biến: ${c.description}`)] : [] });
  s.push({ title: t("Evidence uploaded", "Bằng chứng đã tải lên"), rows: d.evidence.map((e, i) =>
    [`${i + 1}. ${L.EVIDENCE_KINDS[e.kind] ?? L.EVIDENCE_KINDS.other}`, `${e.mime_type === "application/pdf" ? "PDF" : t("Image", "Ảnh")}, ${Math.max(1, Math.round(e.size_bytes / 1024))} KB, ${t("uploaded", "tải lên lúc")} ${fmt(e.created_at)}`] as [string, string]),
    lines: d.evidence.length ? [] : [t("No files yet.", "Chưa có tệp nào.")] });
  s.push({ title: t("Timeline", "Dòng thời gian"), rows: d.events.map((e) =>
    [`${fmt(e.created_at)} · ${eventActor(e, d.bankName, lang)}`, eventText(e, lang)] as [string, string]) });
  return s;
}

export function summaryText(d: SummaryData): string {
  const lang = d.lang ?? "en";
  const t = tFor(lang);
  const out = [t(`CASE SUMMARY ${d.c.code}`, `TÓM TẮT VỤ VIỆC ${d.c.code}`), t(`Created ${formatDateTime(d.generatedAt.toISOString(), lang)}`, `Tạo lúc ${formatDateTime(d.generatedAt.toISOString(), lang)}`), "", summaryDisclaimer(lang), ""];
  for (const sec of buildSummary(d)) {
    out.push(sec.title.toUpperCase());
    for (const [k, v] of sec.rows) out.push(`- ${k}: ${v}`);
    for (const l of sec.lines ?? []) out.push(l);
    out.push("");
  }
  out.push(t("Kip and banks never ask for your password, PIN or OTP.", "Kip và ngân hàng không bao giờ hỏi mật khẩu, mã PIN hay mã OTP của bạn."));
  return out.join("\n");
}
