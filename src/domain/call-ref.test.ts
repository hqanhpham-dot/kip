import { expect, it } from "vitest";
import { callRefOk } from "./call-ref";

it("nhận mã chữ số thông thường", () => {
  expect(callRefOk("HT-2026/0042")).toBe(true);
  expect(callRefOk(" 8812 ")).toBe(true);
});
it("từ chối rỗng, ký tự lạ, quá dài, và chuỗi trông như số thẻ", () => {
  expect(callRefOk("")).toBe(false);
  expect(callRefOk("mã: ổn")).toBe(false);
  expect(callRefOk("A".repeat(41))).toBe(false);
  expect(callRefOk("4111 1111 1111 1111")).toBe(false);
});
