// Hai ngôn ngữ của giao diện. Tiếng Việt cho người dùng thật, tiếng Anh cho người xem portfolio.
// Đường dẫn không đổi theo ngôn ngữ: src/proxy.ts chọn ngôn ngữ (?lang, cookie, trình duyệt) rồi rewrite sang /vi/... hoặc /en/...
export const LANGS = ["vi", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_COOKIE = "kip_lang";

export function isLang(value: unknown): value is Lang {
  return value === "vi" || value === "en";
}

/** Chọn câu theo ngôn ngữ: t("English", "Tiếng Việt"). */
export type T = <V>(en: V, vi: V) => V;
export function tFor(lang: Lang): T {
  return (en, vi) => (lang === "vi" ? vi : en);
}

/** Ngôn ngữ mặc định khi chưa có lựa chọn: tiếng Việt nếu trình duyệt ưu tiên tiếng Việt, còn lại tiếng Anh. */
export function langFromAcceptLanguage(header: string | null | undefined): Lang {
  if (!header) return "en";
  const first = header
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { tag: tag.toLowerCase(), q: q ? Number(q.slice(2)) || 0 : 1 };
    })
    .filter((x) => x.tag && x.q > 0)
    .sort((a, b) => b.q - a.q)[0];
  return first && (first.tag === "vi" || first.tag.startsWith("vi-")) ? "vi" : "en";
}

/** Bỏ tiền tố /vi hoặc /en (khi trang được dựng sẵn, đường dẫn nội bộ có tiền tố này). */
export function stripLang(path: string | null | undefined): string {
  if (!path) return "/";
  const m = /^\/(vi|en)(?=\/|$)/.exec(path);
  if (!m) return path;
  return path.slice(m[0].length) || "/";
}

/** Tên ngân hàng mô phỏng lưu trong DB bằng tiếng Anh ("Bank A (simulated)"): đổi sang tiếng Việt khi hiển thị. */
export function bankName(name: string, lang: Lang): string {
  if (lang !== "vi") return name;
  const m = /^Bank ([A-Z])( \(simulated\))?$/.exec(name.trim());
  return m ? `Ngân hàng ${m[1]}${m[2] ? " (mô phỏng)" : ""}` : name;
}
