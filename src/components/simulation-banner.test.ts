import { expect, it } from "vitest";
import { SIMULATION_TEXT } from "./simulation-banner";
import { findBannedPhrases } from "@/domain/banned-phrases";

it("câu banner mô phỏng cố định và sạch câu cấm", () => {
  expect(SIMULATION_TEXT).toBe("Bản mô phỏng: không có ngân hàng thật nào nhận hồ sơ này.");
  expect(findBannedPhrases(SIMULATION_TEXT, { accepted: false })).toEqual([]);
});
