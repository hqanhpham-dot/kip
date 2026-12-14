import { randomUUID } from "node:crypto";
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, connect, createDraft, t } from "./helpers";

// Báo trưởng nhóm: nhân viên báo kèm lý do, trưởng nhóm ghi nhận đã xử lý. Khách không thấy.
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
const events = async (id: string) =>
  (await db.query("select event, visible_to_customer, payload from public.case_events where case_id = $1 and event like 'case.escalat%' order by id", [id])).rows;

describe("báo trưởng nhóm", () => {
  it("nhân viên báo kèm lý do; không báo trùng; sự kiện ẩn với khách", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await as(db, v.who, "select public.demo_set_role('staff')");
    await expect(as(db, v.who, "select public.escalate_case($1, 'abc')", [id])).rejects.toThrow(/escalation_reason_required/);
    await as(db, v.who, "select public.escalate_case($1, 'Số tiền lớn, cần trưởng nhóm duyệt')", [id]);
    await expect(as(db, v.who, "select public.escalate_case($1, 'Báo lần nữa cho chắc')", [id])).rejects.toThrow(/already_escalated/);
    expect(await events(id)).toEqual([{ event: "case.escalated", visible_to_customer: false, payload: { reason: "Số tiền lớn, cần trưởng nhóm duyệt" } }]);
  });

  it("chỉ trưởng nhóm ghi nhận đã xử lý; sau đó báo lại được", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await as(db, v.who, "select public.demo_set_role('staff')");
    await as(db, v.who, "select public.escalate_case($1, 'Khách khiếu nại lần hai')", [id]);
    await expect(as(db, v.who, "select public.resolve_escalation($1, 'Đã gọi lại khách')", [id])).rejects.toThrow(/lead_required/);
    await as(db, v.who, "select public.demo_set_role('lead')");
    await expect(as(db, v.who, "select public.resolve_escalation($1, '')", [id])).rejects.toThrow(/resolution_note_required/);
    await as(db, v.who, "select public.resolve_escalation($1, 'Đã gọi lại khách')", [id]);
    await expect(as(db, v.who, "select public.resolve_escalation($1, 'Lần nữa thì sao')", [id])).rejects.toThrow(/no_open_escalation/);
    await as(db, v.who, "select public.escalate_case($1, 'Lại có vấn đề mới')", [id]);
    expect((await events(id)).map((e) => e.event)).toEqual(["case.escalated", "case.escalation_resolved", "case.escalated"]);
  });

  it("người ngoài ngân hàng không báo được; hồ sơ đã đóng thì không báo", async () => {
    const v = await visitor();
    const other = await visitor();
    const id = await submitted(v);
    await expect(as(db, other.who, "select public.escalate_case($1, 'Không phải hồ sơ của tôi')", [id])).rejects.toThrow(/forbidden/);
    await expect(as(db, other.who, "select public.escalation_open($1)", [id])).rejects.toThrow(/permission denied/);
    await as(db, v.who, "select public.transition_case($1, 'T3', 'staff', 'Ngân hàng chưa thể tiếp nhận hồ sơ này.', $2::jsonb, null)",
      [id, JSON.stringify({ reason: "not_customer" })]);
    await expect(as(db, v.who, "select public.escalate_case($1, 'Đã từ chối rồi còn báo')", [id])).rejects.toThrow(/forbidden/);
  });
});
