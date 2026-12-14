import { describe, expect, it } from "vitest";
import { caseMilestones } from "./milestones";

const ev = (event: string, h: number) => ({ event, created_at: `2026-12-14T0${h}:00:00Z` });
const B = "Ngân hàng A";

describe("mốc thật của hồ sơ", () => {
  it("mới gửi: mốc 1 có giờ, mốc 2 đang chờ ngân hàng, còn lại chưa có", () => {
    const m = caseMilestones("submitted_to_kip", [ev("case.submitted", 1)], B);
    expect(m.map((x) => x.tone)).toEqual(["done", "waiting", "todo", "todo", "todo"]);
    expect(m[0].at).toBe("2026-12-14T01:00:00Z");
    expect(m[1].who).toBe("bank");
  });
  it("cần bổ sung: mốc kế tiếp chờ khách", () => {
    const m = caseMilestones("info_requested", [ev("case.submitted", 1), ev("case.accepted", 2), ev("case.info_requested", 3)], B);
    expect(m.find((x) => x.tone === "waiting")).toMatchObject({ key: "interbank", who: "customer" });
  });
  it("bị từ chối: chỉ hiện mốc đã qua, mốc từ chối là dừng", () => {
    const m = caseMilestones("declined_by_bank", [ev("case.submitted", 1), ev("case.declined", 2)], B);
    expect(m.map((x) => [x.key, x.tone])).toEqual([["submitted", "done"], ["declined", "stopped"]]);
  });
  it("đóng sớm sau tiếp nhận: không hiện các bước không đi qua", () => {
    const m = caseMilestones("closed", [ev("case.submitted", 1), ev("case.accepted", 2), ev("case.closed_early", 3)], B);
    expect(m.map((x) => x.key)).toEqual(["submitted", "accepted", "closed"]);
  });
});
