import { randomUUID } from "node:crypto";
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, connect, createDraft, t } from "./helpers";

// PM review 2026-12-14: đóng sớm sau bước liên ngân hàng; khách đã gọi tổng đài.
let db: Client;
beforeAll(async () => { db = await connect(); });
afterAll(async () => { await db.end(); });

type W = { kind: "user"; id: string; anonymous?: boolean };
async function visitor() {
  const id = randomUUID();
  await db.query("insert into auth.users (id) values ($1)", [id]);
  const who: W = { kind: "user", id, anonymous: true };
  const [{ start_demo: bank }] = await as<{ start_demo: string }>(db, who, "select public.start_demo()");
  return { id, who, bank };
}
async function submitted(v: Awaited<ReturnType<typeof visitor>>) {
  const id = await createDraft(db, v.id, v.bank);
  await as(db, v.who, "select public.request_email_code('khach@example.invalid')");
  const [m] = await as<{ body: string }>(db, v.who, "select body from public.demo_mailbox order by id desc limit 1");
  await as(db, v.who, "select public.verify_email_code($1)", [m.body.match(/\b\d{6}\b/)![0]]);
  const s = t(id, "T1", null, {}, randomUUID());
  await as(db, v.who, s.sql, s.params);
  return id;
}
const staff = (id: string, tr: string, payload: object): [string, unknown[]] =>
  [`select public.transition_case($1, '${tr}', 'staff', 'Cập nhật của ngân hàng mô phỏng.', $2::jsonb, null)`, [id, JSON.stringify(payload)]];

describe("đóng sớm sau bước liên ngân hàng", () => {
  it("khách yêu cầu rút ở S6: nhân viên đóng sớm được, kết quả 'khách rút'", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await as(db, v.who, ...staff(id, "T2", {}));
    await as(db, v.who, ...staff(id, "T6", { day_t: "2026-12-14" }));
    await as(db, v.who, "select public.record_case_event($1, 'case.withdraw_requested', 'customer', 'Bạn đã yêu cầu rút hồ sơ.', '{}'::jsonb)", [id]);
    await as(db, v.who, ...staff(id, "T9", { reason: "customer_withdrew", outcome: "withdrawn" }));
    const [c] = await as<{ state: string; outcome_code: string }>(db, v.who, "select state, outcome_code from public.cases where id = $1", [id]);
    expect(c).toEqual({ state: "closed", outcome_code: "withdrawn" });
  });
  it("ở S7 đóng sớm vì trùng hồ sơ được; 'khách rút' khi khách chưa yêu cầu thì bị chặn", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await as(db, v.who, ...staff(id, "T2", {}));
    await as(db, v.who, ...staff(id, "T6", { day_t: "2026-12-14" }));
    await as(db, v.who, ...staff(id, "T7", {}));
    await expect(as(db, v.who, ...staff(id, "T9", { reason: "customer_withdrew", outcome: "withdrawn" }))).rejects.toThrow(/withdraw_request_missing/);
    await as(db, v.who, ...staff(id, "T9", { reason: "duplicate", outcome: "duplicate" }));
    const [c] = await as<{ state: string }>(db, v.who, "select state from public.cases where id = $1", [id]);
    expect(c.state).toBe("closed");
  });
  it("khách không tự đóng sớm được", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await as(db, v.who, ...staff(id, "T2", {}));
    await expect(as(db, v.who, `select public.transition_case($1, 'T9', 'customer', 'x', '{"reason":"duplicate","outcome":"duplicate"}'::jsonb, null)`, [id])).rejects.toThrow();
  });
});

describe("khách đã gọi tổng đài", () => {
  it("lưu được 'đã gọi' và mã tiếp nhận hợp lệ; mã có ký tự lạ bị cột từ chối", async () => {
    const v = await visitor();
    const id = await createDraft(db, v.id, v.bank);
    await as(db, v.who, "update public.cases set bank_called = 'yes', bank_call_ref = 'HT-2026/0042' where id = $1", [id]);
    const [c] = await as<{ bank_called: string; bank_call_ref: string }>(db, v.who, "select bank_called, bank_call_ref from public.cases where id = $1", [id]);
    expect(c).toEqual({ bank_called: "yes", bank_call_ref: "HT-2026/0042" });
    await expect(as(db, v.who, "update public.cases set bank_call_ref = 'mã; drop' where id = $1", [id])).rejects.toThrow(/check/);
    await expect(as(db, v.who, "update public.cases set bank_called = 'maybe' where id = $1", [id])).rejects.toThrow(/check/);
  });
});
