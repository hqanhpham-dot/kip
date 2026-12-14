import { hasCardNumber } from "./sensitive-input";

/**
 * Mã tiếp nhận cuộc gọi mà tổng đài ngân hàng có thể cho khách (không phải ngân hàng nào cũng cho).
 * Cùng ràng buộc với cột cases.bank_call_ref: chữ, số, dấu cách, chấm, gạch, gạch chéo, 1 đến 40 ký tự.
 * Từ chối chuỗi trông như số thẻ đầy đủ.
 */
export function callRefOk(raw: string): boolean {
  const v = raw.trim();
  return /^[A-Za-z0-9 ._/-]{1,40}$/.test(v) && !hasCardNumber(v);
}
