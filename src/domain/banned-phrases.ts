/**
 * Câu cấm trong mọi câu khách thấy, kể cả câu nhân viên tự viết (PRD).
 * Hệ thống cảnh báo và chặn lưu. Danh sách được mở rộng có chủ đích: những
 * biến thể gần nghĩa cũng bị chặn vì chúng ngụ ý một kết quả chưa được xác nhận.
 */

export interface BannedRule {
  id: string;
  /** Mẫu khớp trên chuỗi đã chuẩn hoá (chữ thường, bỏ dấu cách thừa). */
  pattern: RegExp;
  why: string;
  /** Câu chỉ bị cấm khi hồ sơ chưa được ngân hàng tiếp nhận (chưa có T2). */
  onlyBeforeAccepted?: boolean;
}

export const BANNED_RULES: readonly BannedRule[] = [
  { id: "frozen", pattern: /(đã|được)\s+(phong\s*to[aả]|phong\s*tỏa|tạm\s+khoá|tạm\s+khóa)/u,
    why: "Kịp không phong toả được tài khoản và không có bằng chứng đã phong toả." },
  { id: "money_held", pattern: /(đã|được)\s+giữ\s+(lại\s+)?(tiền|khoản\s+tiền|số\s+tiền)/u,
    why: "Không được nói tiền đã được giữ khi chưa có bằng chứng." },
  { id: "will_recover", pattern: /(sẽ|chắc\s+chắn)\s+(lấy\s+lại|thu\s+hồi|hoàn\s+lại)/u,
    why: "Không hứa lấy lại tiền." },
  { id: "recovered", pattern: /(đã|được)\s+(lấy\s+lại|thu\s+hồi|hoàn\s+trả|hoàn\s+lại)\s+(được\s+)?(tiền|khoản|số\s+tiền)/u,
    why: "Không nói tiền đã được lấy lại khi chưa có bằng chứng." },
  { id: "sent_to_bank", pattern: /đã\s+gửi\s+(tới|đến|sang|cho)\s+ngân\s+hàng/u,
    why: "Trước khi ngân hàng tiếp nhận, chỉ được nói 'đã gửi lên Kịp'.", onlyBeforeAccepted: true },
];

export interface BannedHit { id: string; match: string; why: string }

export function normalise(text: string): string {
  return text.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
}

export function findBannedPhrases(text: string, opts: { accepted: boolean }): BannedHit[] {
  const t = normalise(text);
  const hits: BannedHit[] = [];
  for (const rule of BANNED_RULES) {
    if (rule.onlyBeforeAccepted && opts.accepted) continue;
    const m = t.match(rule.pattern);
    if (m) hits.push({ id: rule.id, match: m[0], why: rule.why });
  }
  return hits;
}
