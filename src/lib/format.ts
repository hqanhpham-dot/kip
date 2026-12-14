const vnd = new Intl.NumberFormat("en-US");
export const formatVnd = (n: number) => `${vnd.format(n)}\u00a0VND`;

export function formatTime(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
}
export function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(iso));
}
/** "chờ 2 giờ 15 phút" — chỉ dùng cho nhân viên. */
export function waitedSince(iso: string, now = Date.now()) {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} h ${mins % 60} min`;
  return `${Math.floor(h / 24)} d ${h % 24} h`;
}
export function groupAccount(acc: string) {
  return acc.replace(/(\d{4})(?=\d)/g, "$1 ");
}
