import { describe, expect, it } from "vitest";
import { CASE_STATES } from "./case-state";
import { nextStepFor } from "./next-step";
import { findBannedPhrases } from "./banned-phrases";

const bankName = "Bank A (simulated)";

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
  it("chưa tiếp nhận: việc của ngân hàng, khách không cần làm gì trên Kip", () => {
    const n = nextStepFor("submitted_to_kip", { bankName });
    expect(n.who).toBe("bank");
    expect(n.title).toContain(bankName);
  });
  it("cần bổ sung: của khách cho tới khi khách trả lời", () => {
    expect(nextStepFor("info_requested", { bankName }).who).toBe("customer");
    expect(nextStepFor("info_requested", { bankName, infoAnswered: true }).who).toBe("bank");
  });
});

describe("việc tiếp theo theo ngữ cảnh (PM review 2)", () => {
  it("đang chờ ngân hàng xem yêu cầu rút: việc của ngân hàng, ở mọi trạng thái còn mở", () => {
    for (const s of ["accepted_by_bank", "interbank_request_recorded", "response_recorded", "info_requested"] as const) {
      expect(nextStepFor(s, { bankName, withdrawPending: true }).title).toContain("request to withdraw");
    }
    expect(nextStepFor("closed", { bankName, withdrawPending: true }).who).toBe("none");
  });
  it("quá hạn bổ sung: vẫn gửi được, không nói hồ sơ bị huỷ", () => {
    const n = nextStepFor("info_requested", { bankName, infoOverdue: true });
    expect(n.who).toBe("customer");
    expect(n.body).toContain("can still send");
  });
  it("bị từ chối vì không phải khách hàng: chỉ đúng nơi cần báo", () => {
    const n = nextStepFor("declined_by_bank", { bankName, declineReason: "not_customer" });
    expect(n.who).toBe("customer");
    expect(n.body).toContain("bank that holds the account");
  });
  it("các câu mới cũng không hứa giữ hay lấy lại tiền", () => {
    for (const ctx of [{ withdrawPending: true }, { infoOverdue: true }, { declineReason: "not_customer" }]) {
      for (const s of Object.values(CASE_STATES)) {
        const n = nextStepFor(s, { bankName, ...ctx });
        expect(findBannedPhrases(`${n.title} ${n.body}`, { accepted: true })).toEqual([]);
      }
    }
  });
});
