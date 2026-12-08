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
  contact_name: string | null;
  contact_email: string | null;
  submitted_at: string | null;
  created_at: string;
  is_sample: boolean;
}

export interface TxRow {
  id: string;
  case_id: string;
  tx_date: string;
  time_kind: "exact" | "range";
  time_from: string;
  time_to: string | null;
  amount_vnd: number;
  sender_account_last4: string;
  receiving_account: string | null;
  receiving_bank: string | null;
  trace_code: string | null;
  transfer_note: string | null;
  has_receipt_image: boolean;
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
}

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
  "case.correction": "Khách gửi đính chính",
  "owner.verified": "Ngân hàng đã xác minh chủ tài khoản",
  "owner.contacted": "Nhân viên đã liên hệ chủ tài khoản",
  "police_doc.received": "Đã nhận giấy tờ công an",
  "case.opened_by_staff": "Nhân viên mở hồ sơ",
};
