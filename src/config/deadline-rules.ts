import type { DeadlineRule, Holiday } from "@/domain/business-days";

/**
 * Bản ghi quy tắc mốc, phiên bản 1. Nguồn: Quyết định 71/QĐ-HHNH của Hiệp hội
 * Ngân hàng Việt Nam (ký 30/9/2025), Điều 8. Trạng thái: chờ xác nhận nghiệp vụ.
 * Khi chạy với Supabase, bảng kip.deadline_rules là nguồn chính; file này là
 * giá trị khởi tạo (seed) và dùng cho test.
 */
const SOURCE = { document: "VNBA handbook, Decision 71/QĐ-HHNH", article: "Article 8", effectiveFrom: "2025-09-30" };

export const DEADLINE_RULES_V1: readonly DeadlineRule[] = [
  { key: "stamped_form_01", label: "Stamped Form 01 (Mẫu 01) reaches the receiving bank", businessDays: 1,
    startEvent: "case.interbank_request_recorded", source: SOURCE, version: 1,
    confirmation: "awaiting_business_confirmation" },
  { key: "police_document", label: "Police document reaches the receiving bank", businessDays: 3,
    startEvent: "case.interbank_request_recorded", source: SOURCE, version: 1,
    confirmation: "awaiting_business_confirmation" },
];

/**
 * Lịch nghỉ lễ: CHƯA NHẬP. Cần nguồn chính thức (thông báo của Bộ Nội vụ cho
 * từng năm) trước khi điền. Không tự suy đoán ngày nghỉ.
 */
export const HOLIDAYS: readonly Holiday[] = [];
