import { expect, it } from "vitest";
import { SIMULATION_TEXT } from "./simulation-banner";
import { findBannedPhrases } from "@/domain/banned-phrases";

it("câu banner mô phỏng cố định và sạch câu cấm", () => {
  expect(SIMULATION_TEXT).toBe("Simulation: no real bank receives this case.");
  expect(findBannedPhrases(SIMULATION_TEXT, { accepted: false })).toEqual([]);
});
