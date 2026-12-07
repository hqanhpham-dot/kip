/**
 * Máy trạng thái hồ sơ Kịp (PRD Phase 2, mục "Mô hình trạng thái hồ sơ").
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
    customerText: "Hồ sơ đã được gửi lên Kịp. Ngân hàng chưa xác nhận tiếp nhận." },
  T2: { id: "T2", from: [S.S2], to: S.S3, actor: "bank_staff", auditEvent: "case.accepted",
    customerText: "Ngân hàng mô phỏng đã tiếp nhận lúc {time}." },
  T3: { id: "T3", from: [S.S2], to: S.S5, actor: "bank_staff", auditEvent: "case.declined",
    customerText: "Ngân hàng mô phỏng chưa tiếp nhận hồ sơ. Lý do: {reason}" },
  T4: { id: "T4", from: [S.S2, S.S3, S.S6], to: S.S4, actor: "bank_staff", auditEvent: "case.info_requested",
    customerText: "Ngân hàng mô phỏng cần bạn bổ sung: {items} trước {due}." },
  T5: { id: "T5", from: [S.S4], to: "previous", actor: "bank_staff", auditEvent: "case.info_confirmed",
    customerText: "Ngân hàng mô phỏng đã nhận phần bổ sung." },
  T6: { id: "T6", from: [S.S3], to: S.S6, actor: "bank_staff", auditEvent: "case.interbank_request_recorded",
    customerText: "Nhân viên đã ghi nhận bước gửi yêu cầu hỗ trợ ngày {date}." },
  T7: { id: "T7", from: [S.S6, S.S7], to: S.S7, actor: "bank_staff", auditEvent: "case.response_recorded",
    customerText: "{staffText}" },
  T8: { id: "T8", from: [S.S7], to: S.S8, actor: "bank_staff", auditEvent: "case.closed",
    customerText: "{outcome}" },
  T9: { id: "T9", from: [S.S3], to: S.S8, actor: "bank_staff", auditEvent: "case.closed_early",
    customerText: "{explanation}" },
  T10: { id: "T10", from: [S.S2], to: S.S8, actor: "customer_verified", auditEvent: "case.withdrawn",
    customerText: "Bạn đã rút hồ sơ." },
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
 * Trạng thái hiển thị cho khách luôn là hai dòng: Kịp và ngân hàng (Phase 4).
 * Hàm này chỉ suy ra từ trạng thái đã xác nhận, không đoán.
 */
export function statusPair(state: CaseState): { kip: string; bank: string } {
  switch (state) {
    case S.S1:
      return { kip: "Chưa gửi", bank: "Chưa nhận được gì" };
    case S.S2:
      return { kip: "Đã nhận hồ sơ", bank: "Chưa tiếp nhận" };
    case S.S5:
      return { kip: "Đã nhận hồ sơ", bank: "Chưa tiếp nhận (có lý do)" };
    case S.S4:
      return { kip: "Đã nhận hồ sơ", bank: "Cần bạn bổ sung" };
    case S.S8:
      return { kip: "Đã nhận hồ sơ", bank: "Hồ sơ đã đóng" };
    default:
      return { kip: "Đã nhận hồ sơ", bank: "Đã tiếp nhận" };
  }
}
