import type { Lang } from "@/lib/i18n";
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

export const PRIORITY_LABEL: Record<Priority, string> = { normal: "Normal", high: "High", urgent: "Urgent" };

export const CHANNELS: Record<string, string> = {
  bank_transfer: "Bank transfer", ewallet: "E-wallet", card: "Card", other: "Other",
};

export const INDICATOR_KINDS: Record<string, { label: string; placeholder: string }> = {
  phone: { label: "Phone", placeholder: "Number that called or texted you" },
  social: { label: "Zalo, Facebook, Telegram", placeholder: "Account name or profile link" },
  url: { label: "Link", placeholder: "Link they sent you" },
  ewallet: { label: "E-wallet", placeholder: "Wallet number or name" },
  other: { label: "Other", placeholder: "Keep it short" },
};

export const EVIDENCE_KINDS: Record<string, string> = {
  transaction_screenshot: "Transaction screenshot",
  receipt: "Transfer receipt",
  statement: "Account statement",
  chat: "Messages or chat",
  other: "Other",
};

/** Nhân viên thấy đủ 4 mức; khách chỉ thấy đã xem hay chưa. */
export const REVIEW_LABEL: Record<ReviewStatus, string> = {
  unreviewed: "Not reviewed", usable: "Reviewed, usable", unclear: "Needs a clearer copy", not_relevant: "Not relevant",
};

export const OUTCOMES: Record<string, string> = {
  refunded_full: "Bank recorded a full refund",
  refunded_partial: "Bank recorded a partial refund",
  not_refunded: "Not refunded",
  withdrawn: "Customer withdrew the case",
  duplicate: "Duplicate of another case",
  out_of_scope: "Out of scope",
  referred_police: "Referred to the police",
};

export const SCAM_TYPES: Record<string, string> = {
  impersonation_authority: "Posing as police or a government agency",
  investment: "Investment with promised high returns",
  online_job: "Online job or paid tasks",
  shopping: "Online purchase or deposit",
  romance: "Romance or new acquaintance",
  loan: "Online loan",
  other: "Other",
};

export const RELATIONS: Record<string, string> = {
  child: "Child", spouse: "Spouse", parent: "Parent", sibling: "Sibling", other: "Other",
};

/** Tên sự kiện nhật ký, tiếng Việt, cho dòng thời gian. */
export const EVENT_LABELS: Record<string, string> = {
  "case.submitted": "Case sent to Kip",
  "case.accepted": "Simulated bank accepted the case",
  "case.declined": "Simulated bank did not accept the case",
  "case.info_requested": "Bank asked for more information",
  "case.info_confirmed": "Bank received the extra information",
  "case.interbank_request_recorded": "Staff recorded the request sent for support",
  "case.response_recorded": "Staff recorded the receiving bank's response",
  "case.closed": "Case closed",
  "case.closed_early": "Case closed",
  "case.withdrawn": "Customer withdrew the case",
  "case.withdraw_requested": "Customer asked to withdraw the case",
  "case.info_submitted": "Customer sent the extra information",
  "customer.self_record": "Customer's own record",
  "message.posted": "New message on the case",
  "case.link_set": "Staff linked two related cases",
  "case.correction": "Customer sent a correction",
  "owner.verified": "Bank verified the account holder",
  "owner.contacted": "Staff contacted the account holder",
  "police_doc.received": "Police document received",
  "case.opened_by_staff": "Staff opened the case",
  "case.assigned": "Owner changed",
  "case.priority_set": "Priority changed",
  "case.escalated": "Staff escalated to team lead",
  "case.escalation_resolved": "Team lead resolved the escalation",
  "evidence.reviewed": "Staff reviewed evidence",
  "evidence.uploaded": "Customer uploaded an evidence file",
  "evidence.deleted_by_customer": "Customer deleted an evidence file",
  "case.recovery_code_issued": "Customer created a recovery code",
  "case.access_recovered": "Case reopened in another browser",
};

// Bản tiếng Việt của các nhãn trên. Dùng labels(lang) trong giao diện; bản tiếng Anh ở trên giữ nguyên cho test và dữ liệu.
const VI = {
  PRIORITY_LABEL: { normal: "Bình thường", high: "Cao", urgent: "Khẩn" } as Record<Priority, string>,
  CHANNELS: { bank_transfer: "Chuyển khoản ngân hàng", ewallet: "Ví điện tử", card: "Thẻ", other: "Khác" } as Record<string, string>,
  INDICATOR_KINDS: {
    phone: { label: "Số điện thoại", placeholder: "Số đã gọi hoặc nhắn tin cho bạn" },
    social: { label: "Zalo, Facebook, Telegram", placeholder: "Tên tài khoản hoặc đường link trang cá nhân" },
    url: { label: "Đường link", placeholder: "Đường link họ gửi cho bạn" },
    ewallet: { label: "Ví điện tử", placeholder: "Số ví hoặc tên ví" },
    other: { label: "Khác", placeholder: "Ghi ngắn gọn" },
  } as Record<string, { label: string; placeholder: string }>,
  EVIDENCE_KINDS: {
    transaction_screenshot: "Ảnh chụp giao dịch",
    receipt: "Biên lai chuyển khoản",
    statement: "Sao kê tài khoản",
    chat: "Tin nhắn",
    other: "Khác",
  } as Record<string, string>,
  REVIEW_LABEL: { unreviewed: "Chưa xem", usable: "Đã xem, dùng được", unclear: "Cần bản rõ hơn", not_relevant: "Không liên quan" } as Record<ReviewStatus, string>,
  OUTCOMES: {
    refunded_full: "Ngân hàng ghi nhận đã hoàn đủ tiền",
    refunded_partial: "Ngân hàng ghi nhận đã hoàn một phần",
    not_refunded: "Không hoàn được tiền",
    withdrawn: "Khách đã rút vụ việc",
    duplicate: "Trùng với vụ việc khác",
    out_of_scope: "Ngoài phạm vi xử lý",
    referred_police: "Chuyển sang công an",
  } as Record<string, string>,
  SCAM_TYPES: {
    impersonation_authority: "Giả danh công an, cơ quan nhà nước",
    investment: "Đầu tư hứa lãi cao",
    online_job: "Việc làm online, làm nhiệm vụ nhận tiền",
    shopping: "Mua hàng, đặt cọc online",
    romance: "Làm quen, hẹn hò qua mạng",
    loan: "Vay tiền online",
    other: "Khác",
  } as Record<string, string>,
  RELATIONS: { child: "Con", spouse: "Vợ hoặc chồng", parent: "Bố hoặc mẹ", sibling: "Anh chị em", other: "Khác" } as Record<string, string>,
  EVENT_LABELS: {
    "case.submitted": "Đã gửi vụ việc lên Kip",
    "case.accepted": "Ngân hàng mô phỏng đã tiếp nhận vụ việc",
    "case.declined": "Ngân hàng mô phỏng không tiếp nhận vụ việc",
    "case.info_requested": "Ngân hàng cần bổ sung thông tin",
    "case.info_confirmed": "Ngân hàng đã nhận thông tin bổ sung",
    "case.interbank_request_recorded": "Nhân viên ghi nhận đã gửi đề nghị hỗ trợ",
    "case.response_recorded": "Nhân viên ghi nhận phản hồi của ngân hàng nhận tiền",
    "case.closed": "Đã đóng vụ việc",
    "case.closed_early": "Đã đóng vụ việc",
    "case.withdrawn": "Khách đã rút vụ việc",
    "case.withdraw_requested": "Khách đề nghị rút vụ việc",
    "case.info_submitted": "Khách đã gửi thông tin bổ sung",
    "customer.self_record": "Khách tự ghi lại",
    "message.posted": "Có tin nhắn mới",
    "case.link_set": "Nhân viên liên kết hai vụ việc liên quan",
    "case.correction": "Khách gửi đính chính",
    "owner.verified": "Ngân hàng đã xác minh chủ tài khoản",
    "owner.contacted": "Nhân viên đã liên hệ chủ tài khoản",
    "police_doc.received": "Đã nhận văn bản của công an",
    "case.opened_by_staff": "Nhân viên đã mở vụ việc",
    "case.assigned": "Đổi người phụ trách",
    "case.priority_set": "Đổi mức ưu tiên",
    "case.escalated": "Nhân viên chuyển lên trưởng nhóm",
    "case.escalation_resolved": "Trưởng nhóm đã xử lý yêu cầu chuyển lên",
    "evidence.reviewed": "Nhân viên đã xem bằng chứng",
    "evidence.uploaded": "Khách tải lên tệp bằng chứng",
    "evidence.deleted_by_customer": "Khách xóa một tệp bằng chứng",
    "case.recovery_code_issued": "Khách tạo mã mở lại",
    "case.access_recovered": "Vụ việc được mở lại trên trình duyệt khác",
  } as Record<string, string>,
};
const EN = { PRIORITY_LABEL, CHANNELS, INDICATOR_KINDS, EVIDENCE_KINDS, REVIEW_LABEL, OUTCOMES, SCAM_TYPES, RELATIONS, EVENT_LABELS };
export type Labels = typeof EN;
export const labels = (lang: Lang): Labels => (lang === "vi" ? VI : EN);
