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
    why: "Kip cannot freeze an account and has no proof that anything was frozen." },
  { id: "frozen", pattern: /\b(has been|have been|was|were|is|are) (temporarily )?(frozen|locked|put on hold)/u,
    why: "Kip cannot freeze an account and has no proof that anything was frozen." },
  { id: "money_held", pattern: /(đã|được)\s+giữ\s+(lại\s+)?(tiền|khoản\s+tiền|số\s+tiền)/u,
    why: "Do not say the money is being held without proof." },
  { id: "money_held", pattern: /\b(funds|money|amount) (has been|have been|was|were|is|are) (held|secured|retained)/u,
    why: "Do not say the money is being held without proof." },
  { id: "will_recover", pattern: /(sẽ|chắc\s+chắn)\s+(lấy\s+lại|thu\s+hồi|hoàn\s+lại)/u,
    why: "Do not promise the money will come back." },
  { id: "will_recover", pattern: /\b(will|guaranteed to|certainly) get (your |the )?(money|funds) back|\b(money|funds) will be (recovered|refunded|returned)|\bguaranteed (refund|recovery)/u,
    why: "Do not promise the money will come back." },
  { id: "recovered", pattern: /(đã|được)\s+(lấy\s+lại|thu\s+hồi|hoàn\s+trả|hoàn\s+lại)\s+(được\s+)?(tiền|khoản|số\s+tiền)/u,
    why: "Do not say the money was recovered without proof." },
  { id: "recovered", pattern: /\b(money|funds|amount) (has been|have been|was|were) (recovered|returned|refunded)/u,
    why: "Do not say the money was recovered without proof." },
  { id: "sent_to_bank", pattern: /đã\s+gửi\s+(tới|đến|sang|cho)\s+ngân\s+hàng/u,
    why: "Until the bank accepts the case, only say it was “sent to Kip”.", onlyBeforeAccepted: true },
  { id: "sent_to_bank", pattern: /\b(sent|forwarded|submitted) to (the |your )?bank\b/u,
    why: "Until the bank accepts the case, only say it was “sent to Kip”.", onlyBeforeAccepted: true },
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
    if (m && !hits.some((h) => h.id === rule.id)) hits.push({ id: rule.id, match: m[0], why: rule.why });
  }
  return hits;
}

/** Lý do chặn bằng tiếng Việt, theo id luật (bản tiếng Anh ở trường why). */
const WHY_VI: Record<string, string> = {
  frozen: "Kip không phong tỏa được tài khoản và không có bằng chứng là đã phong tỏa.",
  money_held: "Đừng nói tiền đang được giữ khi chưa có bằng chứng.",
  will_recover: "Đừng hứa là sẽ lấy lại được tiền.",
  recovered: "Đừng nói đã lấy lại được tiền khi chưa có bằng chứng.",
  sent_to_bank: "Khi ngân hàng chưa tiếp nhận, chỉ nói là “đã gửi lên Kip”.",
};
export function bannedWhy(hit: BannedHit, lang: "vi" | "en"): string {
  return lang === "vi" ? WHY_VI[hit.id] ?? hit.why : hit.why;
}
