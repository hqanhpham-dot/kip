import { checkForm01, UNKNOWN, type FieldStatus, type Form01Check } from "@/domain/case-draft";
import type { CaseRow, EventRow, TxRow } from "./case-types";

export function form01ForRow(tx: TxRow): Form01Check[] {
  return checkForm01({
    date: tx.tx_date,
    time: tx.time_kind === "exact" ? { kind: "exact", value: tx.time_from.slice(0, 5) } : { kind: "range", from: tx.time_from.slice(0, 5), to: (tx.time_to ?? "23:59").slice(0, 5) },
    amountVnd: Number(tx.amount_vnd),
    senderAccountLast4: tx.sender_account_last4 ?? UNKNOWN,
    receivingAccount: tx.receiving_account ?? UNKNOWN,
    receivingBank: tx.receiving_bank ?? UNKNOWN,
    traceCode: tx.trace_code ?? UNKNOWN,
    hasReceiptImage: tx.has_receipt_image,
  });
}

/** Một nhãn cho cả hồ sơ: Thiếu > Cần tra cứu nội bộ > Đủ. Tài khoản chuyển (4 số cuối) không tính, vì ngân hàng luôn tra. */
export function caseCompleteness(txs: TxRow[]): { status: FieldStatus; detail: string[] } {
  const checks = txs.flatMap(form01ForRow).filter((c) => c.field !== "sender_account");
  const missing = checks.filter((c) => c.status === "missing").map((c) => c.label);
  const lookup = checks.filter((c) => c.status === "bank_lookup").map((c) => c.label);
  if (missing.length) return { status: "missing", detail: [...new Set(missing)] };
  if (lookup.length) return { status: "bank_lookup", detail: [...new Set(lookup)] };
  return { status: "complete", detail: [] };
}

export const COMPLETENESS_LABEL: Record<FieldStatus, string> = { complete: "Đủ", bank_lookup: "Cần tra cứu nội bộ", missing: "Thiếu" };

export type Queue = "act" | "await_customer" | "await_interbank" | "done";
export const QUEUE_LABEL: Record<Queue, string> = {
  act: "Cần bạn xử lý", await_customer: "Chờ khách bổ sung", await_interbank: "Chờ phản hồi liên ngân hàng", done: "Đã đóng hoặc từ chối",
};

/** Việc cuối cùng của khách là một tin nhắn, sau lần cuối nhân viên làm gì đó với hồ sơ: nhân viên cần trả lời. */
export function customerWaitingReply(events: EventRow[]): boolean {
  // Tệp đính kèm tin nhắn sinh thêm sự kiện evidence.uploaded ngay sau tin: không tính là "việc cuối" của khách.
  const lastCustomer = [...events].reverse().find((e) => e.actor_kind === "customer" && e.event !== "evidence.uploaded");
  if (!lastCustomer || lastCustomer.event !== "message.posted") return false;
  const lastStaff = [...events].reverse().find((e) => e.actor_kind === "bank_staff" && e.event !== "case.opened_by_staff");
  return !lastStaff || lastCustomer.id > lastStaff.id;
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

export function nextAction(c: CaseRow, q: Queue, events: EventRow[] = []): string {
  if (q === "done") return "—";
  if (customerWaitingReply(events)) return "Trả lời tin nhắn của khách";
  if (c.state === "submitted_to_kip") return c.filed_by === "on_behalf" && !c.owner_contacted ? "Liên hệ chủ tài khoản, rồi tiếp nhận" : "Xem và tiếp nhận";
  if (c.state === "accepted_by_bank") return "Ghi nhận bước gửi yêu cầu hỗ trợ";
  if (c.state === "info_requested") return q === "act" ? "Xem phần bổ sung của khách" : "Chờ khách";
  if (c.state === "interbank_request_recorded") return "Ghi nhận khi ngân hàng nhận phản hồi";
  if (c.state === "response_recorded") return "Đóng hồ sơ với kết quả";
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
    return [...events].reverse().find((e) => e.actor_kind === "customer" && e.event === "message.posted")!.created_at;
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
  accept: "Chờ tiếp nhận", reply: "Khách đã trả lời hoặc nhắn, chờ nhân viên", next_step: "Đã tiếp nhận hoặc có phản hồi, chờ bước tiếp theo",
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
