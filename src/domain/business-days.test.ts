import { describe, expect, it } from "vitest";
import { addBusinessDays, isBusinessDay, referenceMilestones, type Holiday } from "./business-days";
import { DEADLINE_RULES_V1 } from "@/config/deadline-rules";

// Dữ liệu GIẢ chỉ dùng cho test, không phải lịch nghỉ thật.
const FIXTURE: Holiday[] = [
  { date: "2026-12-09", kind: "holiday", name: "Ngày nghỉ giả lập", source: "test fixture" },
  { date: "2026-12-12", kind: "makeup_workday", name: "Ngày làm bù giả lập", source: "test fixture" },
];

describe("ngày làm việc", () => {
  it("thứ Bảy, Chủ nhật không phải ngày làm việc", () => {
    expect(isBusinessDay("2026-12-05", [])).toBe(false); // thứ Bảy
    expect(isBusinessDay("2026-12-06", [])).toBe(false); // Chủ nhật
    expect(isBusinessDay("2026-12-07", [])).toBe(true); // thứ Hai
  });
  it("ngày làm bù cuối tuần là ngày làm việc", () => {
    expect(isBusinessDay("2026-12-12", FIXTURE)).toBe(true);
  });
  it("T+1 và T+3 bỏ qua cuối tuần", () => {
    expect(addBusinessDays("2026-12-04", 1, [])).toBe("2026-12-07"); // thứ Sáu → thứ Hai
    expect(addBusinessDays("2026-12-04", 3, [])).toBe("2026-12-09");
  });
  it("T+3 bỏ qua ngày nghỉ và tính ngày làm bù", () => {
    // T = thứ Hai 7/12; 8 (làm), 9 (nghỉ), 10 (làm), 11 (làm) → T+3 = 11
    expect(addBusinessDays("2026-12-07", 3, FIXTURE)).toBe("2026-12-11");
    // T = 10/12; 11 (làm), 12 (làm bù thứ Bảy), 14 (thứ Hai) → T+3 = 14
    expect(addBusinessDays("2026-12-10", 3, FIXTURE)).toBe("2026-12-14");
  });
  it("T rơi vào ngày nghỉ thì bắt đầu từ ngày làm việc kế tiếp (giả định, chờ xác nhận)", () => {
    expect(addBusinessDays("2026-12-06", 0, [])).toBe("2026-12-07");
  });
  it("từ chối đầu vào sai", () => {
    expect(() => addBusinessDays("2026-02-30", 1, [])).toThrow();
    expect(() => addBusinessDays("2026-12-07", -1, [])).toThrow();
  });
  it("mốc khi chưa xác nhận luôn ghi rõ là tham khảo", () => {
    const ms = referenceMilestones("2026-12-07", DEADLINE_RULES_V1, []);
    expect(ms.map((m) => m.date)).toEqual(["2026-12-08", "2026-12-10"]);
    for (const m of ms) expect(m.caveat).toMatch(/tham khảo.*chưa được xác nhận/);
  });
});
