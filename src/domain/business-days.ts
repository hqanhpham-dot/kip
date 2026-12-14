/**
 * Ngày làm việc và mốc tham khảo T+1, T+3 (PRD, mục "Quy tắc mốc T+1 và T+3").
 *
 * - Trạng thái nghiệp vụ: CHỜ XÁC NHẬN. Giao diện chỉ được gọi đây là
 *   "mốc tham khảo theo Sổ tay 71", không phải "hạn".
 * - Không viết cứng con số nào trong logic: số ngày nằm trong bản ghi quy tắc.
 * - Lịch nghỉ là dữ liệu có nguồn. Code không tự đặt ra ngày nghỉ nào.
 * - Mọi tính toán theo ngày lịch Việt Nam (Asia/Ho_Chi_Minh), dạng "YYYY-MM-DD".
 */

export interface DeadlineRule {
  key: string;
  label: string;
  businessDays: number;
  startEvent: "case.interbank_request_recorded";
  source: { document: string; article: string; effectiveFrom: string };
  version: number;
  confirmation: "awaiting_business_confirmation" | "confirmed";
}

export interface Holiday {
  date: string; // YYYY-MM-DD
  /** Ngày làm bù rơi vào thứ Bảy/Chủ nhật thì là ngày làm việc. */
  kind: "holiday" | "makeup_workday";
  name: string;
  source: string;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parse(date: string): Date {
  if (!DATE_RE.test(date)) throw new Error(`Invalid date: ${date}`);
  const [y, m, d] = date.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) throw new Error(`Date does not exist: ${date}`);
  return dt;
}

function fmt(dt: Date): string {
  return dt.toISOString().slice(0, 10);
}

export function isBusinessDay(date: string, holidays: readonly Holiday[]): boolean {
  const h = holidays.find((x) => x.date === date);
  if (h) return h.kind === "makeup_workday";
  const dow = parse(date).getUTCDay();
  return dow !== 0 && dow !== 6;
}

/**
 * Ngày làm việc thứ n sau ngày T (n >= 0). n = 0 trả về T nếu T là ngày làm việc,
 * nếu không thì ngày làm việc kế tiếp. Câu hỏi "T rơi vào ngày nghỉ thì tính
 * thế nào" vẫn chờ xác nhận nghiệp vụ; cách này là giả định, ghi trong docs.
 */
export function addBusinessDays(start: string, n: number, holidays: readonly Holiday[]): string {
  if (!Number.isInteger(n) || n < 0) throw new Error("Business days must be a non-negative integer");
  const dt = parse(start);
  while (!isBusinessDay(fmt(dt), holidays)) dt.setUTCDate(dt.getUTCDate() + 1);
  let left = n;
  while (left > 0) {
    dt.setUTCDate(dt.getUTCDate() + 1);
    if (isBusinessDay(fmt(dt), holidays)) left--;
  }
  return fmt(dt);
}

export interface ReferenceMilestone {
  ruleKey: string;
  ruleVersion: number;
  label: string;
  date: string;
  /** Luôn đi kèm khi hiển thị cho nhân viên. */
  caveat: string;
}

export function referenceMilestones(
  dayT: string,
  rules: readonly DeadlineRule[],
  holidays: readonly Holiday[],
): ReferenceMilestone[] {
  return rules.map((r) => ({
    ruleKey: r.key,
    ruleVersion: r.version,
    label: r.label,
    date: addBusinessDays(dayT, r.businessDays, holidays),
    caveat:
      r.confirmation === "confirmed"
        ? `Theo ${r.source.document}, ${r.source.article}`
        : `Reference date based on ${r.source.document}, not yet confirmed by the business`,
  }));
}
