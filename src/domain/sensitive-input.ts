/**
 * Kịp không bao giờ hỏi mật khẩu, PIN hay OTP (master prompt + PRD).
 * Nếu khách lỡ gõ một chuỗi trông giống OTP/PIN vào ô mô tả, ta cảnh báo
 * và đề nghị xoá trước khi lưu.
 */

/** Chuỗi 4–8 chữ số đứng riêng, có từ khoá OTP/mã/PIN/mật khẩu ở gần. */
const KEYWORD = /(otp|mã\s*(xác\s*(nhận|thực)|otp)?|pin|mật\s*khẩu|password|pass)/iu;
const STANDALONE_DIGITS = /(?<![\d.,])\d{4,8}(?![\d.,])/gu;

export interface SensitiveHit { kind: "otp_like"; value: string; index: number }

export function findOtpLike(text: string): SensitiveHit[] {
  const hits: SensitiveHit[] = [];
  for (const m of text.matchAll(STANDALONE_DIGITS)) {
    const idx = m.index ?? 0;
    const around = text.slice(Math.max(0, idx - 30), idx + m[0].length + 10);
    const isSix = m[0].length === 6;
    if (KEYWORD.test(around) || isSix) hits.push({ kind: "otp_like", value: m[0], index: idx });
  }
  return hits;
}

/** Ẩn số tài khoản, chỉ giữ 4 số cuối (PRD: chỉ lưu 4 số cuối tài khoản chuyển). */
export function lastFour(account: string): string {
  const digits = account.replace(/\D/g, "");
  return digits.slice(-4);
}
