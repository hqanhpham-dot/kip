import { describe, expect, it } from "vitest";
import { findBannedPhrases } from "./banned-phrases";
import { TRANSITIONS } from "./case-state";

describe("câu cấm", () => {
  it.each([
    "Tài khoản nhận đã phong toả",
    "Tài khoản đã được phong tỏa rồi",
    "Ngân hàng đã giữ tiền của bạn",
    "Bạn sẽ lấy lại được tiền",
    "Chúng tôi chắc chắn thu hồi khoản này",
    "Số tiền đã được hoàn lại tiền",
    "The receiving account has been frozen",
    "Your funds are held by the bank",
    "You will get your money back",
    "Guaranteed refund within 7 days",
    "The money has been recovered",
  ])("chặn: %s", (text) => {
    expect(findBannedPhrases(text, { accepted: true }).length).toBeGreaterThan(0);
  });

  it("'đã gửi tới ngân hàng' chỉ bị chặn trước khi tiếp nhận", () => {
    const t = "Hồ sơ đã gửi tới ngân hàng";
    expect(findBannedPhrases(t, { accepted: false }).map((h) => h.id)).toContain("sent_to_bank");
    expect(findBannedPhrases(t, { accepted: true })).toEqual([]);
  });

  it("'sent to the bank' chỉ bị chặn trước khi tiếp nhận", () => {
    const t = "Your case was sent to the bank";
    expect(findBannedPhrases(t, { accepted: false }).map((h) => h.id)).toContain("sent_to_bank");
    expect(findBannedPhrases(t, { accepted: true })).toEqual([]);
  });

  it.each([
    "Hồ sơ đã được gửi lên Kip. Ngân hàng chưa xác nhận tiếp nhận.",
    "Ngân hàng mô phỏng đã tiếp nhận lúc 15:10.",
    "Kip không phong toả được tài khoản.",
    "Đừng chuyển thêm tiền cho ai hứa lấy lại tiền.",
    "Your case has been sent to Kip. The bank has not confirmed it yet.",
    "We will get back to you within one working day.",
    "Kip cannot freeze accounts.",
    "Do not send more money to anyone who promises to get it back.",
  ])("không chặn câu đúng: %s", (text) => {
    expect(findBannedPhrases(text, { accepted: false })).toEqual([]);
  });

  it("mọi câu cố định trong bảng chuyển trạng thái đều sạch", () => {
    for (const def of Object.values(TRANSITIONS)) {
      expect(findBannedPhrases(def.customerText, { accepted: false }), def.id).toEqual([]);
    }
  });
});
