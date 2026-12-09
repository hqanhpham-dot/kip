const vnd = new Intl.NumberFormat("vi-VN");
export const formatVnd = (n: number) => `${vnd.format(n)}\u00a0đ`;

export function formatTime(iso: string) {
  return new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
}
export function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(iso));
}
/** "chờ 2 giờ 15 phút" — chỉ dùng cho nhân viên. */
export function waitedSince(iso: string, now = Date.now()) {
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins} phút`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h} giờ ${mins % 60} phút`;
  return `${Math.floor(h / 24)} ngày ${h % 24} giờ`;
}
export function groupAccount(acc: string) {
  return acc.replace(/(\d{4})(?=\d)/g, "$1 ");
}
