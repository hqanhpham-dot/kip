import { describe, expect, it } from "vitest";
import { hasCardNumber } from "./sensitive-input";

describe("số thẻ đầy đủ", () => {
  it("bắt số thẻ đúng Luhn, kể cả có dấu cách hoặc gạch", () => {
    expect(hasCardNumber("thẻ 4111 1111 1111 1111 nhé")).toBe(true);
    expect(hasCardNumber("4111-1111-1111-1111")).toBe(true);
    expect(hasCardNumber("5500005555555559")).toBe(true);
  });
  it("bỏ qua số tài khoản không qua Luhn, số tiền và chuỗi ngắn", () => {
    expect(hasCardNumber("TK 1903 5678 9012 3")).toBe(false);
    expect(hasCardNumber("chuyển 15.000.000 đ")).toBe(false);
    expect(hasCardNumber("mã giao dịch FT2634512345")).toBe(false);
  });
});
