import { CHANNELS, EVENT_LABELS, EVIDENCE_KINDS, INDICATOR_KINDS, OUTCOMES, RELATIONS, SCAM_TYPES,
  type CaseRow, type EventRow, type EvidenceRow, type IndicatorRow, type TxRow } from "./case-types";
import { formatDateTime, formatVnd, groupAccount } from "./format";

/**
 * Bản tóm tắt hồ sơ do khách tự tải về. Chỉ dùng dữ liệu đã có của hồ sơ.
 * Không phải văn bản của ngân hàng, không xác nhận giữ hay hoàn tiền.
 */
export const SUMMARY_DISCLAIMER =
  "You created this summary yourself from what you entered on Kip (demo, fake data). " +
  "It is not a bank document or confirmation, and it does not confirm any hold or refund of money. " +
  "The bank milestones below were recorded by the simulated bank.";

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
const POLICE: Record<string, string> = { yes: "Yes", no: "No", unknown: "Not sure" };

export function txTime(t: TxRow) {
  return t.time_kind === "exact" ? `${t.time_from.slice(0, 5)}, ${dmy(t.tx_date)}` : `time not remembered, on ${dmy(t.tx_date)}`;
}

export function eventActor(e: EventRow, bankName: string) {
  return e.actor_kind === "bank_staff" ? `${bankName}${e.manual_record ? " (manual record)" : ""}` : e.actor_kind === "customer" ? "You" : "Kip";
}

export function buildSummary(d: SummaryData): SummarySection[] {
  const { c } = d;
  const s: SummarySection[] = [];
  s.push({ title: "Case", rows: [
    ["Case code", c.code],
    ["Handling bank", d.bankName],
    ["Sent to Kip", c.submitted_at ? formatDateTime(c.submitted_at) : "Not sent"],
    ...(c.outcome_code ? [["Outcome recorded by the bank", `${OUTCOMES[c.outcome_code] ?? c.outcome_code}${c.outcome_refunded_vnd ? `: ${formatVnd(Number(c.outcome_refunded_vnd))}` : ""}`] as [string, string]] : []),
  ] });
  d.txs.forEach((t, i) => s.push({ title: d.txs.length > 1 ? `Transaction ${i + 1}` : "Transaction", rows: [
    ["Amount", formatVnd(Number(t.amount_vnd))],
    ["Paid by", CHANNELS[t.channel] ?? "Other"],
    ["When", txTime(t)],
    ["From account (last 4 digits)", t.sender_account_last4 ?? "Not remembered (the bank can look it up)"],
    ["To account", t.receiving_account ? groupAccount(t.receiving_account) : t.has_receipt_image ? "Unknown, receipt photo attached" : "Unknown"],
    ["Receiving bank", t.receiving_bank ?? "Unknown"],
    ["Transaction reference", t.trace_code ?? "Unknown"],
    ...(t.transfer_note ? [["Transfer note", t.transfer_note] as [string, string]] : []),
  ] }));
  s.push({ title: "What you reported", rows: [
    ["Closest scam type", c.scam_type ? SCAM_TYPES[c.scam_type] ?? c.scam_type : "Not chosen"],
    ["Reported by", c.filed_by === "on_behalf" ? `On behalf of ${c.owner_name ?? ""}${c.owner_relation ? ` (${RELATIONS[c.owner_relation] ?? c.owner_relation})` : ""}` : "The account holder"],
    ["Called the bank hotline", c.bank_called === "yes" ? `Yes${c.bank_call_ref ? `, call reference ${c.bank_call_ref}` : ""}` : c.bank_called === "no" ? "Not at the time of reporting" : "Not stated"],
    ["Reported to the police", POLICE[c.reported_to_police ?? "unknown"]],
    ...d.indicators.map((x) => [`Contacted via ${INDICATOR_KINDS[x.kind]?.label ?? x.kind}`, x.value_display] as [string, string]),
  ], lines: c.description ? [`What happened: ${c.description}`] : [] });
  s.push({ title: "Evidence uploaded", rows: d.evidence.map((e, i) =>
    [`${i + 1}. ${EVIDENCE_KINDS[e.kind] ?? "Other"}`, `${e.mime_type === "application/pdf" ? "PDF" : "Image"}, ${Math.max(1, Math.round(e.size_bytes / 1024))} KB, uploaded ${formatDateTime(e.created_at)}`] as [string, string]),
    lines: d.evidence.length ? [] : ["No files yet."] });
  s.push({ title: "Timeline", rows: d.events.map((e) =>
    [`${formatDateTime(e.created_at)} · ${eventActor(e, d.bankName)}`, e.customer_text ?? EVENT_LABELS[e.event] ?? e.event] as [string, string]) });
  return s;
}

export function summaryText(d: SummaryData): string {
  const out = [`CASE SUMMARY ${d.c.code}`, `Created ${formatDateTime(d.generatedAt.toISOString())}`, "", SUMMARY_DISCLAIMER, ""];
  for (const sec of buildSummary(d)) {
    out.push(sec.title.toUpperCase());
    for (const [k, v] of sec.rows) out.push(`- ${k}: ${v}`);
    for (const l of sec.lines ?? []) out.push(l);
    out.push("");
  }
  out.push("Kip and banks never ask for your password, PIN or OTP.");
  return out.join("\n");
}
