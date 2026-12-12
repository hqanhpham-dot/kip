import { describe, expect, it } from "vitest";
import { CASE_STATES } from "./case-state";
import { nextStepFor } from "./next-step";
import { findBannedPhrases } from "./banned-phrases";

const bankName = "Ngân hàng A (mô phỏng)";

describe("nextStepFor", () => {
  it("mọi trạng thái đều có câu trả lời, và không câu nào hứa giữ hay lấy lại tiền", () => {
    for (const s of Object.values(CASE_STATES)) {
      for (const infoAnswered of [false, true]) {
        const n = nextStepFor(s, { bankName, infoAnswered });
        expect(n.title.length).toBeGreaterThan(0);
        expect(findBannedPhrases(`${n.title} ${n.body}`, { accepted: s !== "submitted_to_kip" && s !== "draft" })).toEqual([]);
      }
    }
  });
  it("chưa tiếp nhận: việc của ngân hàng, khách không cần làm gì trên Kịp", () => {
    const n = nextStepFor("submitted_to_kip", { bankName });
    expect(n.who).toBe("bank");
    expect(n.title).toContain(bankName);
  });
  it("cần bổ sung: của khách cho tới khi khách trả lời", () => {
    expect(nextStepFor("info_requested", { bankName }).who).toBe("customer");
    expect(nextStepFor("info_requested", { bankName, infoAnswered: true }).who).toBe("bank");
  });
});
