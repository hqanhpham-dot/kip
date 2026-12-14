import { randomUUID } from "node:crypto";
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, connect, createDraft, t } from "./helpers";

let db: Client;
beforeAll(async () => { db = await connect(); });
afterAll(async () => { await db.end(); });

/** Người xem ẩn danh, có ngân hàng mô phỏng và một hồ sơ đã gửi; lùi mọi mốc thời gian `daysAgo` ngày. */
async function visitor(daysAgo: number, anonymous = true) {
  const id = randomUUID();
  await db.query("insert into auth.users (id, is_anonymous) values ($1, $2)", [id, anonymous]);
  const who = { kind: "user" as const, id, anonymous };
  const [{ start_demo: bank }] = await as<{ start_demo: string }>(db, who, "select public.start_demo()");
  await as(db, who, "select public.request_email_code('khach@example.invalid')");
  const [m] = await as<{ body: string }>(db, who, "select body from public.demo_mailbox order by id desc limit 1");
  await as(db, who, "select public.verify_email_code($1)", [m.body.match(/\b\d{6}\b/)![0]]);
  const caseId = await createDraft(db, id, bank);
  const s = t(caseId, "T1", null, {}, randomUUID());
  await as(db, who, s.sql, s.params);
  await as(db, who, "select public.post_case_message($1, 'Tôi bổ sung thêm thông tin.', 'customer')", [caseId]).catch(() => undefined);
  if (daysAgo > 0) {
    const ago = `now() - interval '${daysAgo} days'`;
    await db.query("alter table public.case_events disable trigger case_events_no_update");
    await db.query(`update public.case_events set created_at = ${ago} where case_id in (select id from public.cases where customer_user_id = $1 or bank_id = $2)`, [id, bank]);
    await db.query("alter table public.case_events enable trigger case_events_no_update");
    await db.query(`update public.cases set created_at = ${ago} where customer_user_id = $1 or bank_id = $2`, [id, bank]);
    await db.query(`update public.demo_mailbox set created_at = ${ago} where user_id = $1`, [id]);
    await db.query(`update auth.users set created_at = ${ago} where id = $1`, [id]);
  }
  return { id, who, bank, caseId };
}
const count = async (sql: string, p: unknown[]) => Number((await db.query(sql, p)).rows[0].n);

describe("xoá dữ liệu demo sau 30 ngày", () => {
  it("chỉ chọn người xem ẩn danh không hoạt động quá 30 ngày", async () => {
    const old = await visitor(31);
    const recent = await visitor(29);
    const named = await visitor(31, false);
    const ids = (await db.query("select user_id from public.demo_purge_candidates(30)")).rows.map((r) => r.user_id);
    expect(ids).toContain(old.id);
    expect(ids).not.toContain(recent.id);
    expect(ids).not.toContain(named.id);
  });

  it("xoá hồ sơ, nhật ký, tin nhắn, ngân hàng mô phỏng và tài khoản; người khác còn nguyên", async () => {
    const old = await visitor(31);
    const recent = await visitor(29);
    const caseIds = (await db.query("select * from public.demo_purge_case_ids($1)", [[old.id]])).rows.map((r) => Object.values(r)[0]);
    expect(caseIds).toContain(old.caseId);
    expect(caseIds.length).toBeGreaterThan(1); // gồm cả hồ sơ mẫu trong ngân hàng mô phỏng

    const [{ demo_purge: n }] = (await db.query("select public.demo_purge($1, 30)", [[old.id, recent.id]])).rows;
    expect(n).toBe(1); // người còn hoạt động bị bỏ qua dù có trong danh sách
    expect(await count("select count(*) n from public.cases where id = any($1)", [caseIds])).toBe(0);
    expect(await count("select count(*) n from public.case_events where case_id = any($1)", [caseIds])).toBe(0);
    expect(await count("select count(*) n from public.banks where id = $1", [old.bank])).toBe(0);
    expect(await count("select count(*) n from auth.users where id = $1", [old.id])).toBe(0);
    expect(await count("select count(*) n from public.cases where id = $1", [recent.caseId])).toBe(1);
    expect(await count("select count(*) n from public.case_events where case_id = $1", [recent.caseId])).toBeGreaterThan(0);
  });

  it("người dùng không gọi được job xoá; nhật ký vẫn không xoá được", async () => {
    const v = await visitor(0);
    await expect(as(db, v.who, "select public.demo_purge($1, 30)", [[v.id]])).rejects.toThrow(/permission denied/);
    await expect(as(db, v.who, "select * from public.demo_purge_candidates(30)")).rejects.toThrow(/permission denied/);
    await expect(db.query("delete from public.case_events where case_id = $1", [v.caseId])).rejects.toThrow(/append-only/);
    // Sau khi job chạy, trigger chặn xoá vẫn bật.
    await db.query("select public.demo_purge($1, 30)", [[randomUUID()]]);
    const old = await visitor(31);
    await db.query("select public.demo_purge($1, 30)", [[old.id]]);
    const on = await db.query("select tgenabled from pg_trigger where tgname in ('case_events_no_update', 'case_messages_no_update')");
    expect(on.rows.map((r) => r.tgenabled)).toEqual(["O", "O"]);
    await expect(db.query("delete from public.case_events where case_id = $1", [v.caseId])).rejects.toThrow(/append-only/);
    await as(db, v.who, "delete from public.cases where id = $1", [v.caseId]).catch(() => undefined);
    expect(await count("select count(*) n from public.cases where id = $1", [v.caseId])).toBe(1);
  });
});
