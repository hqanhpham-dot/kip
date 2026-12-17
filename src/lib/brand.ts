import type { Lang } from "./i18n";

/**
 * Khẩu hiệu (đổi 12/2026). Bản cũ "Báo kịp, giữ kịp" dễ hiểu là Kip giữ được tiền,
 * trong khi Kip không phong toả, không giữ, không thu hồi tiền.
 */
export const TAGLINE = "Report early, tell it all, track it clearly.";
export const TAGLINE_VI = "Báo sớm, kể đủ, theo dõi rõ.";
export const tagline = (lang: Lang) => (lang === "vi" ? TAGLINE_VI : TAGLINE);
