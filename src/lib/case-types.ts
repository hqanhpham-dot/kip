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
