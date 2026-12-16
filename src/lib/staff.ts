import { checkForm01, UNKNOWN, type FieldStatus, type Form01Check } from "@/domain/case-draft";
import type { CaseRow, EventRow, MessageRow, TxRow } from "./case-types";
import { type Lang, tFor } from "./i18n";

export function form01ForRow(tx: TxRow, lang: Lang = "en"): Form01Check[] {
  return checkForm01({
    date: tx.tx_date,
    time: tx.time_kind === "exact" ? { kind: "exact", value: tx.time_from.slice(0, 5) } : { kind: "range", from: tx.time_from.slice(0, 5), to: (tx.time_to ?? "23:59").slice(0, 5) },
    amountVnd: Number(tx.amount_vnd),
    senderAccountLast4: tx.sender_account_last4 ?? UNKNOWN,
    receivingAccount: tx.receiving_account ?? UNKNOWN,
    receivingBank: tx.receiving_bank ?? UNKNOWN,
    traceCode: tx.trace_code ?? UNKNOWN,
    hasReceiptImage: tx.has_receipt_image,
  }, lang);
}

/** Một nhãn cho cả hồ sơ: Thiếu > Cần tra cứu nội bộ > Đủ. Tài khoản chuyển (4 số cuối) không tính, vì ngân hàng luôn tra. */
export function caseCompleteness(txs: TxRow[], lang: Lang = "en"): { status: FieldStatus; detail: string[] } {
  const checks = txs.flatMap((tx) => form01ForRow(tx, lang)).filter((c) => c.field !== "sender_account");
  const missing = checks.filter((c) => c.status === "missing").map((c) => c.label);
  const lookup = checks.filter((c) => c.status === "bank_lookup").map((c) => c.label);
  if (missing.length) return { status: "missing", detail: [...new Set(missing)] };
  if (lookup.length) return { status: "bank_lookup", detail: [...new Set(lookup)] };
  return { status: "complete", detail: [] };
}

export const COMPLETENESS_LABEL: Record<FieldStatus, string> = { complete: "Complete", bank_lookup: "Internal lookup", missing: "Missing" };
export const COMPLETENESS_LABEL_VI: Record<FieldStatus, string> = { complete: "Đủ", bank_lookup: "Tra cứu nội bộ", missing: "Thiếu" };

export type Queue = "act" | "await_customer" | "await_interbank" | "done";
export const QUEUE_LABEL: Record<Queue, string> = {
  act: "Needs you", await_customer: "Waiting for customer", await_interbank: "Waiting for receiving bank", done: "Closed or declined",
};
export const QUEUE_LABEL_VI: Record<Queue, string> = {
  act: "Cần bạn xử lý", await_customer: "Chờ khách", await_interbank: "Chờ ngân hàng nhận tiền", done: "Đã đóng hoặc không tiếp nhận",
};

/** Việc của khách cần nhân viên phản hồi: tin nhắn, yêu cầu rút hồ sơ, đính chính. */
export type CustomerAsk = "message" | "withdraw" | "correction";
const ASK_OF: Record<string, CustomerAsk> = { "message.posted": "message", "case.withdraw_requested": "withdraw", "case.correction": "correction" };

/** Việc nội bộ không trả lời khách: nhận hoặc giao hồ sơ, đổi ưu tiên, đánh dấu liên quan, báo trưởng nhóm. */
const INTERNAL_ONLY = new Set(["case.opened_by_staff", "case.assigned", "case.priority_set", "case.link_set", "case.escalated", "case.escalation_resolved"]);

/**
 * Việc cuối cùng của khách (tin nhắn, yêu cầu rút, đính chính) xảy ra sau lần cuối nhân viên làm gì đó với hồ sơ:
 * nhân viên cần phản hồi. Trước đây chỉ tính tin nhắn, nên yêu cầu rút hồ sơ sau khi đã tiếp nhận không hiện trong hàng chờ.
 */
export function pendingCustomerAsk(events: EventRow[]): { kind: CustomerAsk; event: EventRow } | null {
  // Tệp đính kèm tin nhắn sinh thêm sự kiện evidence.uploaded ngay sau tin: không tính là "việc cuối" của khách.
  // Việc khách tự ghi (đã gọi ngân hàng, đã báo công an…) là thông tin, không phải yêu cầu cần nhân viên trả lời.
  const lastCustomer = [...events].reverse().find((e) => e.actor_kind === "customer" && e.event !== "evidence.uploaded" && e.event !== "customer.self_record");
  const kind = lastCustomer ? ASK_OF[lastCustomer.event] : undefined;
  if (!lastCustomer || !kind) return null;
  const lastStaff = [...events].reverse().find((e) => e.actor_kind === "bank_staff" && !INTERNAL_ONLY.has(e.event));
  return !lastStaff || lastCustomer.id > lastStaff.id ? { kind, event: lastCustomer } : null;
}

export function customerWaitingReply(events: EventRow[]): boolean {
  return pendingCustomerAsk(events) !== null;
}

/** Báo trưởng nhóm đang mở: sự kiện cuối giữa "báo" và "đã xử lý" là "báo". */
export function openEscalation(events: EventRow[]): { event: EventRow; reason: string } | null {
  const last = [...events].reverse().find((e) => e.event === "case.escalated" || e.event === "case.escalation_resolved");
  return last?.event === "case.escalated" ? { event: last, reason: String(last.payload?.reason ?? "") } : null;
}

/** Hàng đợi theo ai đang phải làm việc tiếp theo (Phase 4). */
export function queueOf(c: CaseRow, events: EventRow[]): Queue {
  if (c.state !== "closed" && c.state !== "declined_by_bank" && customerWaitingReply(events)) return "act";
  switch (c.state) {
    case "closed": case "declined_by_bank": return "done";
    case "interbank_request_recorded": return "await_interbank";
    case "info_requested": {
      const lastReq = [...events].reverse().find((e) => e.event === "case.info_requested");
      const answered = events.some((e) => e.event === "case.info_submitted" && (!lastReq || e.id > lastReq.id));
      return answered ? "act" : "await_customer";
    }
    default: return "act";
  }
}

const ASK_ACTION: Record<CustomerAsk, [string, string]> = {
  message: ["Reply to the customer's message", "Trả lời tin nhắn của khách"],
  withdraw: ["Handle the withdrawal request", "Xử lý yêu cầu rút vụ việc"],
  correction: ["Review the customer's correction", "Xem đính chính của khách"],
};

export function nextAction(c: CaseRow, q: Queue, events: EventRow[] = [], lang: Lang = "en"): string {
  const t = tFor(lang);
  if (q === "done") return "—";
  const ask = pendingCustomerAsk(events);
  if (ask) return t(...ASK_ACTION[ask.kind]);
  if (c.state === "submitted_to_kip") return c.filed_by === "on_behalf" && !c.owner_contacted ? t("Contact the account holder, then accept", "Liên hệ chủ tài khoản, rồi tiếp nhận") : t("Review and accept", "Xem và tiếp nhận");
  if (c.state === "accepted_by_bank") return t("Record the support request sent", "Ghi nhận đã gửi đề nghị hỗ trợ");
  if (c.state === "info_requested") return q === "act" ? t("Review the customer's answers", "Xem câu trả lời của khách") : t("Wait for customer", "Chờ khách");
  if (c.state === "interbank_request_recorded") return t("Record the receiving bank's response", "Ghi nhận phản hồi của ngân hàng nhận tiền");
  if (c.state === "response_recorded") return t("Close the case with an outcome", "Đóng vụ việc kèm kết quả");
  return "—";
}

/**
 * Thời điểm bắt đầu lượt chờ hiện tại: sự kiện đã đẩy hồ sơ sang lượt chờ này.
 * Việc không đổi lượt chờ (mở xem, ghi chú nội bộ, nhận hồ sơ, đổi ưu tiên, đánh dấu liên quan) không đặt lại đồng hồ.
 * Trước đây lấy sự kiện cuối bất kỳ, nên chỉ cần mở hồ sơ là cảnh báo quá ngưỡng biến mất.
 */
export function waitingSince(c: CaseRow, events: EventRow[]): string {
  const lastOf = (names: string[]) => [...events].reverse().find((e) => names.includes(e.event))?.created_at;
  const fallback = c.submitted_at ?? c.created_at;
  if (c.state !== "closed" && c.state !== "declined_by_bank" && customerWaitingReply(events)) {
    return pendingCustomerAsk(events)!.event.created_at;
  }
  switch (c.state) {
    case "submitted_to_kip": return lastOf(["case.submitted"]) ?? fallback;
    case "info_requested": {
      const req = [...events].reverse().find((e) => e.event === "case.info_requested");
      const answer = req && [...events].reverse().find((e) => e.event === "case.info_submitted" && e.id > req.id);
      return answer?.created_at ?? req?.created_at ?? fallback;
    }
    case "accepted_by_bank": return lastOf(["case.info_confirmed", "case.accepted"]) ?? fallback;
    case "interbank_request_recorded": return lastOf(["case.info_confirmed", "case.interbank_request_recorded"]) ?? fallback;
    case "response_recorded": return lastOf(["case.response_recorded"]) ?? fallback;
    default: return events.length ? events[events.length - 1].created_at : fallback;
  }
}

/** Số lần ngân hàng đã yêu cầu khách bổ sung (T4). */
export function infoRequestCount(events: EventRow[]): number {
  return events.filter((e) => e.event === "case.info_requested").length;
}

/** Ngưỡng chờ nội bộ do ngân hàng đặt (giờ đồng hồ). Không phải hạn theo luật. */
export type ThresholdKind = "accept" | "reply" | "next_step";
export const THRESHOLD_LABEL: Record<ThresholdKind, string> = {
  accept: "Waiting to be accepted", reply: "Customer answered, messaged or asked; waiting for staff", next_step: "Accepted or response in; waiting for next step",
};
export const THRESHOLD_LABEL_VI: Record<ThresholdKind, string> = {
  accept: "Chờ tiếp nhận", reply: "Khách đã trả lời, nhắn tin hoặc đề nghị; chờ nhân viên", next_step: "Đã tiếp nhận hoặc đã có phản hồi; chờ bước tiếp theo",
};

/** Hồ sơ đang chờ nhân viên ở loại ngưỡng nào (null: không chờ nhân viên). */
export function thresholdKindOf(c: CaseRow, events: EventRow[]): ThresholdKind | null {
  const q = queueOf(c, events);
  if (q !== "act") return null;
  if (customerWaitingReply(events) || c.state === "info_requested") return "reply";
  if (c.state === "submitted_to_kip") return "accept";
  if (c.state === "accepted_by_bank" || c.state === "response_recorded") return "next_step";
  return null;
}

/** Số giờ quá ngưỡng (làm tròn xuống), hoặc null nếu chưa quá hay không có ngưỡng. */
export function overThreshold(c: CaseRow, events: EventRow[], thresholds: Partial<Record<ThresholdKind, number>>, now: number): { kind: ThresholdKind; hours: number; over: number } | null {
  const kind = thresholdKindOf(c, events);
  const limit = kind ? thresholds[kind] : undefined;
  if (!kind || !limit) return null;
  const waited = (now - new Date(waitingSince(c, events)).getTime()) / 3_600_000;
  return waited > limit ? { kind, hours: limit, over: Math.floor(waited - limit) } : null;
}

/** Khách trả lời một mục bằng "không có" (gõ tay hoặc bấm nút "Tôi không có"). */
export const NONE_ANSWER = "I don't have this";
export const NONE_ANSWER_VI = "Tôi không có";
export function isNoneAnswer(body: string): boolean {
  return /^\s*((tôi\s+)?không\s+có|(i\s+)?(don['’]t|do\s+not)\s+have(\s+(this|it|that))?|none|n\/a)(?=$|[\s.,!])/iu.test(body);
}

export interface RequestHistoryItem { label: string; answer: string | null; none: boolean }
export interface RequestHistory { eventId: number; at: string; items: RequestHistoryItem[] }

/**
 * Các lần ngân hàng đã yêu cầu bổ sung, mỗi mục kèm câu trả lời gần nhất của khách.
 * Dùng trong hộp thoại hỏi thêm, để nhân viên không hỏi lại mục khách đã trả lời hoặc đã nói không có.
 */
export function infoRequestHistory(events: EventRow[], messages: MessageRow[]): RequestHistory[] {
  return events.filter((e) => e.event === "case.info_requested").map((e) => {
    const p = e.payload ?? {};
    const labels = Array.isArray(p.item_list) ? (p.item_list as string[]) : typeof p.items === "string" ? [p.items as string] : [];
    const items = labels.map((label, i) => {
      const ans = messages.filter((m) => m.author_kind === "customer" && m.request_event_id === e.id && m.item_index === i).at(-1);
      return { label, answer: ans?.body ?? null, none: !!ans && isNoneAnswer(ans.body) };
    });
    return { eventId: e.id, at: e.created_at, items };
  });
}

/**
 * Gợi ý mục cần hỏi từ các trường Mẫu 01 còn thiếu, bỏ những mục khách đã nói không có.
 * "Cần tra cứu nội bộ" không được gợi ý: ngân hàng tự tra, không cần hỏi khách.
 */
export function suggestInfoItems(txs: TxRow[], history: RequestHistory[], lang: Lang = "en"): string[] {
  const SUGGEST: Record<string, string> = {
    receiving_account: tFor(lang)("Receiving account number, or a photo of the transfer receipt", "Số tài khoản nhận tiền, hoặc ảnh biên lai chuyển khoản"),
  };
  const said = new Set(history.flatMap((h) => h.items.filter((it) => it.none).map((it) => it.label.trim().toLowerCase())));
  const out = txs.flatMap((tx) => form01ForRow(tx, lang)).filter((c) => c.status === "missing" && SUGGEST[c.field]).map((c) => SUGGEST[c.field]);
  return [...new Set(out)].filter((x) => !said.has(x.toLowerCase()));
}
