import { randomUUID } from "node:crypto";
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, connect, createDraft, t } from "./helpers";

let db: Client;
beforeAll(async () => { db = await connect(); });
afterAll(async () => { await db.end(); });

type W = { kind: "user"; id: string; anonymous?: boolean };
type V = { id: string; who: W; bank: string };
async function visitor(): Promise<V> {
  const id = randomUUID();
  await db.query("insert into auth.users (id) values ($1)", [id]);
  const who = { kind: "user" as const, id, anonymous: true };
  const [{ start_demo: bank }] = await as<{ start_demo: string }>(db, who, "select public.start_demo()");
  return { id, who, bank };
}
async function submitted(v: V) {
  const id = await createDraft(db, v.id, v.bank);
  await as(db, v.who, "select public.request_email_code('khach@example.invalid')");
  const [m] = await as<{ body: string }>(db, v.who, "select body from public.demo_mailbox order by id desc limit 1");
  await as(db, v.who, "select public.verify_email_code($1)", [m.body.match(/\b\d{6}\b/)![0]]);
  const s = t(id, "T1", null, {}, randomUUID());
  await as(db, v.who, s.sql, s.params);
  return id;
}
/** Tách vai: chuyển hồ sơ sang một khách thuần (không phải nhân viên ngân hàng nào). */
async function pureCustomer(v: V, id: string): Promise<W> {
  const [{ issue_recovery_code: code }] = await as<{ issue_recovery_code: string }>(db, v.who, "select public.issue_recovery_code($1)", [id]);
  const [{ code: caseCode }] = await as<{ code: string }>(db, v.who, "select code from public.cases where id = $1", [id]);
  const cid = randomUUID();
  await db.query("insert into auth.users (id) values ($1)", [cid]);
  const cw = { kind: "user" as const, id: cid };
  await as(db, cw, "select public.redeem_recovery_code($1, $2)", [caseCode, code]);
  return cw;
}
const post = "select public.post_case_message($1, $2, $3, $4, $5) as id";
const rec = "select public.record_self_action($1, $2, $3) as id";

describe("khách tự ghi việc đã làm (migration 019)", () => {
  it("chủ hồ sơ ghi được; câu do DB dựng; không đổi trạng thái; người ngoài và anon không ghi được", async () => {
    const v = await visitor();
    const id = await submitted(v);
    const cw = await pureCustomer(v, id);
    await as(db, cw, rec, [id, "called_bank", "Ref 12345"]);
    await as(db, cw, rec, [id, "reported_police", null]);
    const ev = await as<{ customer_text: string; actor_kind: string; visible_to_customer: boolean; event: string }>(db, cw,
      "select customer_text, actor_kind, visible_to_customer, event from public.case_events where case_id = $1 and event = 'customer.self_record' order by id", [id]);
    expect(ev.map((e) => e.customer_text)).toEqual(["You called your bank's hotline: Ref 12345", "You reported it to the police."]);
    expect(ev.every((e) => e.actor_kind === "customer" && e.visible_to_customer)).toBe(true);
    const [{ state }] = await as<{ state: string }>(db, cw, "select state from public.cases where id = $1", [id]);
    expect(state).toBe("submitted_to_kip");
    const other = await visitor();
    await expect(as(db, other.who, rec, [id, "called_bank", null])).rejects.toThrow(/forbidden|case_not_found/);
    await expect(as(db, { kind: "anon" }, rec, [id, "called_bank", null])).rejects.toThrow();
  });

  it("từ chối loại lạ, thiếu ghi chú bắt buộc, số thẻ, câu cấm, ghi chú quá dài", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await expect(as(db, v.who, rec, [id, "bank_froze", null])).rejects.toThrow(/bad_kind/);
    await expect(as(db, v.who, rec, [id, "bank_reference", "  "])).rejects.toThrow(/note_required/);
    await expect(as(db, v.who, rec, [id, "note", "My card 4111 1111 1111 1111"])).rejects.toThrow(/card_number/);
    await expect(as(db, v.who, rec, [id, "note", "The receiving account has been frozen"])).rejects.toThrow(/banned_phrase/);
    await expect(as(db, v.who, rec, [id, "note", "x".repeat(301)])).rejects.toThrow(/note_too_long/);
    await as(db, v.who, rec, [id, "bank_reference", "TS-2026-0001"]);
  });

  it("không ghi được vào bản nháp", async () => {
    const v = await visitor();
    const id = await createDraft(db, v.id, v.bank);
    await expect(as(db, v.who, rec, [id, "called_bank", null])).rejects.toThrow(/forbidden/);
  });
});
