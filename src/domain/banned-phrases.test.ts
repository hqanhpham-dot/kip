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
  ])("chặn: %s", (text) => {
    expect(findBannedPhrases(text, { accepted: true }).length).toBeGreaterThan(0);
  });

  it("'đã gửi tới ngân hàng' chỉ bị chặn trước khi tiếp nhận", () => {
    const t = "Hồ sơ đã gửi tới ngân hàng";
    expect(findBannedPhrases(t, { accepted: false }).map((h) => h.id)).toContain("sent_to_bank");
    expect(findBannedPhrases(t, { accepted: true })).toEqual([]);
  });

  it.each([
    "Hồ sơ đã được gửi lên Kịp. Ngân hàng chưa xác nhận tiếp nhận.",
    "Ngân hàng mô phỏng đã tiếp nhận lúc 15:10.",
    "Kịp không phong toả được tài khoản.",
    "Đừng chuyển thêm tiền cho ai hứa lấy lại tiền.",
  ])("không chặn câu đúng: %s", (text) => {
    expect(findBannedPhrases(text, { accepted: false })).toEqual([]);
  });

  it("mọi câu cố định trong bảng chuyển trạng thái đều sạch", () => {
    for (const def of Object.values(TRANSITIONS)) {
      expect(findBannedPhrases(def.customerText, { accepted: false }), def.id).toEqual([]);
    }
  });
});
