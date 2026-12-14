/**
 * Kịp không bao giờ hỏi mật khẩu, PIN hay OTP (master prompt + PRD).
 * Nếu khách lỡ gõ một chuỗi trông giống OTP/PIN vào ô mô tả, ta cảnh báo
 * và đề nghị xoá trước khi lưu.
 */

/** Chuỗi 4–8 chữ số đứng riêng, có từ khoá OTP/mã/PIN/mật khẩu ở gần. */
const KEYWORD = /(otp|code|verification|mã\s*(xác\s*(nhận|thực)|otp)?|pin|mật\s*khẩu|password|pass)/iu;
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

/** Số thẻ đầy đủ: 13–19 chữ số (có thể cách bằng dấu cách, gạch), đúng Luhn. Bản phía server: public.has_card_number. */
export function hasCardNumber(text: string): boolean {
  for (const m of text.matchAll(/(?:\d[ -]?){12,18}\d/g)) {
    const d = m[0].replace(/\D/g, "");
    if (d.length < 13 || d.length > 19) continue;
    let s = 0;
    for (let i = 0; i < d.length; i++) {
      let x = Number(d[d.length - 1 - i]);
      if (i % 2 === 1) { x *= 2; if (x > 9) x -= 9; }
      s += x;
    }
    if (s % 10 === 0) return true;
  }
  return false;
}
