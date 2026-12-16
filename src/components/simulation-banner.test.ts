import { expect, it } from "vitest";
import { findBannedPhrases } from "@/domain/banned-phrases";
import { GUIDANCE_TEXT, SIMULATION_TEXT, isGuidancePath } from "./simulation-banner";

it("câu banner mô phỏng cố định và sạch câu cấm", () => {
  expect(SIMULATION_TEXT).toBe("Simulation: no bank or police receives cases filed here.");
  expect(GUIDANCE_TEXT).toMatch(/portfolio project/);
  expect(GUIDANCE_TEXT).toMatch(/Filing a case is a simulation/);
  for (const t of [SIMULATION_TEXT, GUIDANCE_TEXT]) expect(findBannedPhrases(t, { accepted: false })).toEqual([]);
});

it("chỉ trang hướng dẫn dùng banner hướng dẫn; mọi trang có dữ liệu hồ sơ dùng banner mô phỏng", () => {
  for (const p of ["/", "/urgent", "/after", "/about"]) expect(isGuidancePath(p)).toBe(true);
  for (const p of ["/report", "/case/x", "/case/x/summary", "/staff", "/staff/x", "/inbox", "/reopen", "/urgent/x"]) expect(isGuidancePath(p)).toBe(false);
});
