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
    expect(allowed).toBe(13); // T4 có 3 nguồn, T7 có 2, còn lại 1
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
    expect(statusPair(S.S2)).toEqual({ kip: "Đã nhận hồ sơ", bank: "Chưa tiếp nhận" });
  });
  it("câu sau T1 đúng như PRD", () => {
    expect(TRANSITIONS.T1.customerText).toBe("Hồ sơ đã được gửi lên Kịp. Ngân hàng chưa xác nhận tiếp nhận.");
  });
});
