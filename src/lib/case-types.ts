import type { CaseState } from "@/domain/case-state";

export interface CaseRow {
  id: string;
  code: string;
  bank_id: string;
  customer_user_id: string | null;
  state: CaseState;
  previous_state: CaseState | null;
  filed_by: "self" | "on_behalf";
  owner_name: string | null;
  owner_relation: string | null;
  owner_contacted: boolean;
  scam_type: string | null;
  description: string | null;
  reported_to_police: "yes" | "no" | "unknown" | null;
  /** Khách đã gọi tổng đài ngân hàng chưa (khai ở bước 3). */
  bank_called?: "yes" | "no" | null;
  /** Mã tiếp nhận cuộc gọi, nếu tổng đài cho. */
  bank_call_ref?: string | null;
  contact_name: string | null;
  contact_email: string | null;
  submitted_at: string | null;
  created_at: string;
  is_sample: boolean;
  assigned_to: string | null;
  priority: Priority;
  outcome_code: string | null;
  outcome_refunded_vnd: number | null;
}

export interface TxRow {
  id: string;
  case_id: string;
  tx_date: string;
  time_kind: "exact" | "range";
  time_from: string;
  time_to: string | null;
  amount_vnd: number;
  sender_account_last4: string | null;
  receiving_account: string | null;
  receiving_bank: string | null;
  trace_code: string | null;
  transfer_note: string | null;
  has_receipt_image: boolean;
  channel: string;
}

export interface EventRow {
  id: number;
  case_id: string;
  event: string;
  transition_id: string | null;
  actor_kind: "customer" | "bank_staff" | "system";
  from_state: CaseState | null;
  to_state: CaseState | null;
  manual_record: boolean;
  visible_to_customer: boolean;
  customer_text: string | null;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface EvidenceRow {
  id: string;
  case_id: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  created_at: string;
  kind: string;
  transaction_id: string | null;
  review_status: ReviewStatus;
  reviewed_at: string | null;
  message_id: number | null;
}

export interface MessageRow {
  id: number;
  case_id: string;
  author_kind: "customer" | "bank_staff";
  author_user_id: string;
  body: string;
  request_event_id: number | null;
  item_index: number | null;
  created_at: string;
}

export interface IndicatorRow {
  id: string;
  case_id: string;
  kind: string;
  value_display: string;
  value_normalized: string;
}

export interface NoteRow {
  id: number;
  case_id: string;
  author_user_id: string;
  body: string;
  created_at: string;
}

export type Priority = "normal" | "high" | "urgent";
export type ReviewStatus = "unreviewed" | "usable" | "unclear" | "not_relevant";

export const PRIORITY_LABEL: Record<Priority, string> = { normal: "Thường", high: "Cao", urgent: "Khẩn" };

export const CHANNELS: Record<string, string> = {
  bank_transfer: "Chuyển khoản", ewallet: "Ví điện tử", card: "Thẻ", other: "Khác",
};

export const INDICATOR_KINDS: Record<string, { label: string; placeholder: string }> = {
  phone: { label: "Điện thoại", placeholder: "Số đã gọi hoặc nhắn cho bạn" },
  social: { label: "Zalo, Facebook, Telegram", placeholder: "Tên tài khoản hoặc đường dẫn trang cá nhân" },
  url: { label: "Đường link", placeholder: "Link họ gửi cho bạn" },
  ewallet: { label: "Ví điện tử", placeholder: "Số ví hoặc tên ví" },
  other: { label: "Khác", placeholder: "Ghi ngắn gọn" },
};

export const EVIDENCE_KINDS: Record<string, string> = {
  transaction_screenshot: "Ảnh chụp giao dịch",
  receipt: "Biên lai chuyển tiền",
  statement: "Sao kê tài khoản",
  chat: "Tin nhắn, cuộc trò chuyện",
  other: "Khác",
};

/** Nhân viên thấy đủ 4 mức; khách chỉ thấy đã xem hay chưa. */
export const REVIEW_LABEL: Record<ReviewStatus, string> = {
  unreviewed: "Chưa xem", usable: "Đã xem, dùng được", unclear: "Cần bản rõ hơn", not_relevant: "Không liên quan",
};

export const OUTCOMES: Record<string, string> = {
  refunded_full: "Ngân hàng ghi nhận đã hoàn đủ",
  refunded_partial: "Ngân hàng ghi nhận đã hoàn một phần",
  not_refunded: "Không hoàn được",
  withdrawn: "Khách rút hồ sơ",
  duplicate: "Trùng hồ sơ khác",
  out_of_scope: "Không thuộc phạm vi xử lý",
  referred_police: "Chuyển cơ quan công an",
};

export const SCAM_TYPES: Record<string, string> = {
  impersonation_authority: "Giả danh công an, cơ quan nhà nước",
  investment: "Đầu tư, hứa lãi cao",
  online_job: "Việc làm online, làm nhiệm vụ",
  shopping: "Mua bán, đặt cọc trên mạng",
  romance: "Làm quen, tình cảm",
  loan: "Vay tiền online",
  other: "Khác",
};

export const RELATIONS: Record<string, string> = {
  child: "Con", spouse: "Vợ hoặc chồng", parent: "Cha hoặc mẹ", sibling: "Anh chị em", other: "Khác",
};

/** Tên sự kiện nhật ký, tiếng Việt, cho dòng thời gian. */
export const EVENT_LABELS: Record<string, string> = {
  "case.submitted": "Hồ sơ đã được gửi lên Kịp",
  "case.accepted": "Ngân hàng mô phỏng đã tiếp nhận",
  "case.declined": "Ngân hàng mô phỏng chưa tiếp nhận",
  "case.info_requested": "Ngân hàng cần bổ sung thông tin",
  "case.info_confirmed": "Ngân hàng đã nhận phần bổ sung",
  "case.interbank_request_recorded": "Nhân viên đã ghi nhận bước gửi yêu cầu hỗ trợ",
  "case.response_recorded": "Nhân viên đã ghi nhận phản hồi từ ngân hàng nhận tiền",
  "case.closed": "Hồ sơ đã đóng",
  "case.closed_early": "Hồ sơ đã đóng",
  "case.withdrawn": "Khách đã rút hồ sơ",
  "case.withdraw_requested": "Khách yêu cầu rút hồ sơ",
  "case.info_submitted": "Khách đã gửi phần bổ sung",
  "message.posted": "Tin nhắn mới trong hồ sơ",
  "case.link_set": "Nhân viên đánh dấu liên quan giữa hai hồ sơ",
  "case.correction": "Khách gửi đính chính",
  "owner.verified": "Ngân hàng đã xác minh chủ tài khoản",
  "owner.contacted": "Nhân viên đã liên hệ chủ tài khoản",
  "police_doc.received": "Đã nhận giấy tờ công an",
  "case.opened_by_staff": "Nhân viên mở hồ sơ",
  "case.assigned": "Đổi người phụ trách",
  "case.priority_set": "Đổi mức ưu tiên",
  "case.escalated": "Nhân viên báo trưởng nhóm",
  "case.escalation_resolved": "Trưởng nhóm đã xử lý báo cáo",
  "evidence.reviewed": "Nhân viên đã xem bằng chứng",
  "evidence.uploaded": "Khách đã tải lên một tệp bằng chứng",
  "evidence.deleted_by_customer": "Khách đã xoá một tệp bằng chứng",
  "case.recovery_code_issued": "Khách tạo mã khôi phục",
  "case.access_recovered": "Hồ sơ được mở lại trên trình duyệt khác",
};
