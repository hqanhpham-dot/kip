import { describe, expect, it } from "vitest";
import { applyTransition, CASE_STATES as S, TRANSITIONS, type Actor, type CaseState, type TransitionId, statusPair } from "./case-state";

const ALL_STATES = Object.values(S) as CaseState[];
const ACTORS: Actor[] = ["customer_verified", "bank_staff"];

describe("bảng chuyển trạng thái", () => {
  it("có đúng 10 chuyển T1–T10", () => {
    expect(Object.keys(TRANSITIONS)).toEqual(["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10"]);
  });

  it.each([
    ["T1", S.S1, "customer_verified", S.S2],
    ["T2", S.S2, "bank_staff", S.S3],
    ["T3", S.S2, "bank_staff", S.S5],
    ["T4", S.S2, "bank_staff", S.S4],
    ["T4", S.S3, "bank_staff", S.S4],
    ["T4", S.S6, "bank_staff", S.S4],
    ["T6", S.S3, "bank_staff", S.S6],
    ["T7", S.S6, "bank_staff", S.S7],
    ["T7", S.S7, "bank_staff", S.S7],
    ["T8", S.S7, "bank_staff", S.S8],
    ["T9", S.S3, "bank_staff", S.S8],
    ["T9", S.S6, "bank_staff", S.S8],
    ["T9", S.S7, "bank_staff", S.S8],
    ["T10", S.S2, "customer_verified", S.S8],
  ] as const)("%s: %s → %s cho phép", (id, from, actor, to) => {
    expect(applyTransition(from, id, actor)).toEqual({ ok: true, to, auditEvent: TRANSITIONS[id].auditEvent });
  });

  it("T5 quay về đúng trạng thái trước khi yêu cầu bổ sung", () => {
    for (const prev of [S.S2, S.S3, S.S6]) {
      expect(applyTransition(S.S4, "T5", "bank_staff", prev)).toMatchObject({ ok: true, to: prev });
    }
    expect(applyTransition(S.S4, "T5", "bank_staff", null)).toEqual({ ok: false, reason: "no_previous_state" });
    expect(applyTransition(S.S4, "T5", "bank_staff", S.S8)).toEqual({ ok: false, reason: "no_previous_state" });
  });

  it("mọi tổ hợp không có trong bảng đều bị từ chối", () => {
    let allowed = 0;
    for (const id of Object.keys(TRANSITIONS) as TransitionId[]) {
      for (const from of ALL_STATES) {
        for (const actor of ACTORS) {
          const def = TRANSITIONS[id];
          const res = applyTransition(from, id, actor, S.S3);
          const expected = def.from.includes(from) && def.actor === actor;
          expect(res.ok, `${id} ${from} ${actor}`).toBe(expected);
          if (res.ok) allowed++;
        }
      }
    }
    expect(allowed).toBe(15); // T4 có 3 nguồn, T9 có 3, T7 có 2, còn lại 1
  });

  it("khách không bao giờ tự tiếp nhận, từ chối hay đóng hồ sơ đã được tiếp nhận", () => {
    for (const id of ["T2", "T3", "T6", "T8", "T9"] as const) {
      for (const from of ALL_STATES) expect(applyTransition(from, id, "customer_verified").ok).toBe(false);
    }
  });

  it("không có chuyển nào rời khỏi trạng thái đã đóng hoặc bị từ chối", () => {
    for (const id of Object.keys(TRANSITIONS) as TransitionId[]) {
      for (const actor of ACTORS) {
        expect(applyTransition(S.S8, id, actor, S.S3).ok).toBe(false);
        expect(applyTransition(S.S5, id, actor, S.S3).ok).toBe(false);
      }
    }
  });
});

describe("trạng thái hai dòng", () => {
  it("trước khi tiếp nhận, dòng ngân hàng luôn nói chưa tiếp nhận", () => {
    expect(statusPair(S.S2)).toEqual({ kip: "Case received", bank: "Not accepted yet" });
  });
  it("câu sau T1 đúng như PRD", () => {
    expect(TRANSITIONS.T1.customerText).toBe("Your case has been sent to Kip. The bank has not confirmed it yet.");
  });
});

describe("ba mốc đã gửi / đã tiếp nhận / đang xử lý", () => {
  it("tách bạch theo trạng thái", async () => {
    const { stageOf, milestonesReached } = await import("./case-state");
    expect(stageOf(S.S2)).toBe("sent");
    expect(stageOf(S.S3)).toBe("accepted");
    expect(stageOf(S.S6)).toBe("processing");
    expect(stageOf(S.S7)).toBe("processing");
    expect(milestonesReached(S.S2, false, false)).toBe(1);
    expect(milestonesReached(S.S3, true, false)).toBe(2);
    expect(milestonesReached(S.S6, true, true)).toBe(3);
    // Cần bổ sung sau khi đã tiếp nhận: vẫn giữ mốc đã đạt, không lùi.
    expect(milestonesReached(S.S4, true, false)).toBe(2);
    expect(milestonesReached(S.S4, false, false)).toBe(1);
  });
  it("câu chữ các mốc không có cụm từ cấm", async () => {
    const { MILESTONES, STAGE_LABEL, statusPair } = await import("./case-state");
    const { findBannedPhrases } = await import("./banned-phrases");
    const texts = [...MILESTONES.flatMap((m) => [m.label, m.meaning]), ...Object.values(STAGE_LABEL),
      ...Object.values(S).flatMap((s) => Object.values(statusPair(s)))];
    for (const t of texts) expect(findBannedPhrases(t, { accepted: false })).toEqual([]);
  });
});
