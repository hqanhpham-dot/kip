import { type Lang, tFor } from "@/lib/i18n";

/**
 * Máy trạng thái hồ sơ Kip (PRD Phase 2, mục "Mô hình trạng thái hồ sơ").
 *
 * Quy tắc: trạng thái chỉ đổi khi có một sự kiện do một người chịu trách nhiệm
 * thực hiện. Không có chuyển trạng thái tự động theo thời gian. Mọi chuyển
 * không có trong bảng TRANSITIONS đều bị từ chối.
 *
 * Bảng này được nhân bản ở tầng cơ sở dữ liệu (supabase/migrations, hàm
 * kip.transition_case). Test `case-state.db-parity.test.ts` kiểm tra hai bảng khớp nhau.
 */

export const CASE_STATES = {
  S1: "draft",
  S2: "submitted_to_kip",
  S3: "accepted_by_bank",
  S4: "info_requested",
  S5: "declined_by_bank",
  S6: "interbank_request_recorded",
  S7: "response_recorded",
  S8: "closed",
} as const;

export type CaseState = (typeof CASE_STATES)[keyof typeof CASE_STATES];

export type Actor =
  | "customer_verified" // khách (hoặc người khai hộ) đã xác minh email liên hệ
  | "bank_staff"; // nhân viên ngân hàng mô phỏng sở hữu hồ sơ

export type TransitionId =
  | "T1" | "T2" | "T3" | "T4" | "T5" | "T6" | "T7" | "T8" | "T9" | "T10";

export interface TransitionDef {
  id: TransitionId;
  from: readonly CaseState[];
  /** "previous" = quay về trạng thái đã lưu trước khi yêu cầu bổ sung (T5). */
  to: CaseState | "previous";
  actor: Actor;
  auditEvent: string;
  /** Câu khách thấy. {x} là chỗ điền. Luôn nằm dưới banner mô phỏng. */
  customerText: string;
}

const S = CASE_STATES;

export const TRANSITIONS: Readonly<Record<TransitionId, TransitionDef>> = {
  T1: { id: "T1", from: [S.S1], to: S.S2, actor: "customer_verified", auditEvent: "case.submitted",
    customerText: "Your case has been sent to Kip. The bank has not confirmed it yet." },
  T2: { id: "T2", from: [S.S2], to: S.S3, actor: "bank_staff", auditEvent: "case.accepted",
    customerText: "The simulated bank accepted your case at {time}." },
  T3: { id: "T3", from: [S.S2], to: S.S5, actor: "bank_staff", auditEvent: "case.declined",
    customerText: "The simulated bank has not accepted your case. Reason: {reason}" },
  T4: { id: "T4", from: [S.S2, S.S3, S.S6], to: S.S4, actor: "bank_staff", auditEvent: "case.info_requested",
    customerText: "The simulated bank needs more from you: {items} by {due}." },
  T5: { id: "T5", from: [S.S4], to: "previous", actor: "bank_staff", auditEvent: "case.info_confirmed",
    customerText: "The simulated bank received your additional information." },
  T6: { id: "T6", from: [S.S3], to: S.S6, actor: "bank_staff", auditEvent: "case.interbank_request_recorded",
    customerText: "Staff recorded sending the support request on {date}." },
  T7: { id: "T7", from: [S.S6, S.S7], to: S.S7, actor: "bank_staff", auditEvent: "case.response_recorded",
    customerText: "{staffText}" },
  T8: { id: "T8", from: [S.S7], to: S.S8, actor: "bank_staff", auditEvent: "case.closed",
    customerText: "{outcome}" },
  // T9 (đóng sớm: trùng, khách rút, không đủ điều kiện) mở từ S3, S6, S7: cùng một lý do kinh doanh có thể xuất hiện sau bước liên ngân hàng (PM review 2026-12-14).
  T9: { id: "T9", from: [S.S3, S.S6, S.S7], to: S.S8, actor: "bank_staff", auditEvent: "case.closed_early",
    customerText: "{explanation}" },
  T10: { id: "T10", from: [S.S2], to: S.S8, actor: "customer_verified", auditEvent: "case.withdrawn",
    customerText: "You withdrew your case." },
};

export type TransitionResult =
  | { ok: true; to: CaseState; auditEvent: string }
  | { ok: false; reason: "unknown_transition" | "wrong_state" | "wrong_actor" | "no_previous_state" };

/**
 * Kiểm tra một chuyển trạng thái. Hàm thuần, không đụng dữ liệu.
 * `previousState` chỉ dùng cho T5: trạng thái đã lưu lúc T4.
 */
export function applyTransition(
  current: CaseState,
  id: TransitionId,
  actor: Actor,
  previousState?: CaseState | null,
): TransitionResult {
  const def = TRANSITIONS[id];
  if (!def) return { ok: false, reason: "unknown_transition" };
  if (!def.from.includes(current)) return { ok: false, reason: "wrong_state" };
  if (def.actor !== actor) return { ok: false, reason: "wrong_actor" };
  if (def.to === "previous") {
    const allowed: readonly CaseState[] = TRANSITIONS.T4.from;
    if (!previousState || !allowed.includes(previousState)) {
      return { ok: false, reason: "no_previous_state" };
    }
    return { ok: true, to: previousState, auditEvent: def.auditEvent };
  }
  return { ok: true, to: def.to, auditEvent: def.auditEvent };
}

/** Hai mốc được ghi nhận nhưng KHÔNG đổi trạng thái (PRD). */
export const RECORD_ONLY_EVENTS = ["owner.verified", "police_doc.received"] as const;

/**
 * Trạng thái hiển thị cho khách luôn là hai dòng: Kip và ngân hàng (Phase 4).
 * Hàm này chỉ suy ra từ trạng thái đã xác nhận, không đoán.
 */
export function statusPair(state: CaseState, lang: Lang = "en"): { kip: string; bank: string } {
  const t = tFor(lang);
  const got = t("Case received", "Đã nhận vụ việc");
  switch (state) {
    case S.S1:
      return { kip: t("Not sent", "Chưa gửi"), bank: t("Nothing received", "Chưa nhận gì") };
    case S.S2:
      return { kip: got, bank: t("Not accepted yet", "Chưa tiếp nhận") };
    case S.S5:
      return { kip: got, bank: t("Not accepted (reason given)", "Không tiếp nhận (có nêu lý do)") };
    case S.S4:
      return { kip: got, bank: t("Needs more from you", "Cần bạn bổ sung thông tin") };
    case S.S8:
      return { kip: got, bank: t("Case closed", "Đã đóng vụ việc") };
    case S.S6:
      return { kip: got, bank: t("In progress: request sent to the receiving bank", "Đang xử lý: đã gửi yêu cầu sang ngân hàng nhận tiền") };
    case S.S7:
      return { kip: got, bank: t("In progress: receiving bank's response recorded", "Đang xử lý: đã ghi nhận phản hồi của ngân hàng nhận tiền") };
    default:
      return { kip: got, bank: t("Accepted", "Đã tiếp nhận") };
  }
}

/**
 * Ba mốc khách và nhân viên cùng nhìn (review 2026-12-09):
 * "Đã gửi lên Kip" ≠ "Ngân hàng đã tiếp nhận" ≠ "Đang xử lý".
 * Mỗi mốc chỉ đạt khi có sự kiện của người chịu trách nhiệm (T1, T2, T6).
 */
export type Stage = "draft" | "sent" | "accepted" | "processing" | "needs_info" | "declined" | "closed";

export function stageOf(state: CaseState): Stage {
  switch (state) {
    case S.S1: return "draft";
    case S.S2: return "sent";
    case S.S3: return "accepted";
    case S.S4: return "needs_info";
    case S.S5: return "declined";
    case S.S6: case S.S7: return "processing";
    default: return "closed";
  }
}

export const STAGE_LABEL: Record<Stage, string> = {
  draft: "Not sent",
  sent: "Sent to Kip",
  accepted: "Accepted by bank",
  processing: "In progress",
  needs_info: "Needs customer info",
  declined: "Not accepted by bank",
  closed: "Closed",
};

export const STAGE_LABEL_VI: Record<Stage, string> = {
  draft: "Chưa gửi",
  sent: "Đã gửi lên Kip",
  accepted: "Ngân hàng đã tiếp nhận",
  processing: "Đang xử lý",
  needs_info: "Cần khách bổ sung",
  declined: "Ngân hàng không tiếp nhận",
  closed: "Đã đóng",
};
export const stageLabel = (stage: Stage, lang: Lang = "en") => (lang === "vi" ? STAGE_LABEL_VI : STAGE_LABEL)[stage];

/** Ba mốc chính, theo thứ tự. Trả về số mốc đã đạt (0 đến 3). */
export const MILESTONES = [
  { stage: "sent", label: "Sent to Kip", meaning: "Kip has your case. The bank has not confirmed anything yet." },
  { stage: "accepted", label: "Accepted by bank", meaning: "Bank staff reviewed and accepted the case. Accepting a case does not hold any money." },
  { stage: "processing", label: "In progress", meaning: "Staff recorded sending a support request to the receiving bank. The outcome is up to the receiving bank." },
] as const;

export function milestonesReached(state: CaseState, everAccepted: boolean, everProcessing: boolean): number {
  const st = stageOf(state);
  if (st === "draft") return 0;
  if (st === "processing" || everProcessing) return 3;
  if (st === "accepted" || everAccepted) return 2;
  return 1;
}
