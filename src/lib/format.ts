import type { Lang } from "./i18n";

const vnd = new Intl.NumberFormat("en-US");
const vndVi = new Intl.NumberFormat("vi-VN");
export const formatVnd = (n: number, lang: Lang = "en") => (lang === "vi" ? `${vndVi.format(n)}\u00a0đ` : `${vnd.format(n)}\u00a0VND`);

export function formatTime(iso: string, lang: Lang = "en") {
  return new Intl.DateTimeFormat(lang === "vi" ? "vi-VN" : "en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
}
export function formatDateTime(iso: string, lang: Lang = "en") {
  if (lang === "vi") {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", hourCycle: "h23", timeZone: "Asia/Ho_Chi_Minh" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
    return `${p.hour}:${p.minute} ${p.day}/${p.month}`;
  }
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(iso));
}
/** "chờ 2 giờ 15 phút" — chỉ dùng cho nhân viên. */
export function waitedSince(iso: string, now = Date.now(), lang: Lang = "en") {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  const vi = lang === "vi";
  if (mins < 60) return vi ? `${mins} phút` : `${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 24) return vi ? `${h} giờ ${mins % 60} phút` : `${h} h ${mins % 60} min`;
  return vi ? `${Math.floor(h / 24)} ngày ${h % 24} giờ` : `${Math.floor(h / 24)} d ${h % 24} h`;
}
export function groupAccount(acc: string) {
  return acc.replace(/(\d{4})(?=\d)/g, "$1 ");
}
