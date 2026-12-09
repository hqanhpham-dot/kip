import { randomUUID } from "node:crypto";
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, connect, createDraft, t } from "./helpers";

let db: Client;
beforeAll(async () => { db = await connect(); });
afterAll(async () => { await db.end(); });

type V = { id: string; who: { kind: "user"; id: string; anonymous: boolean }; bank: string };
async function visitor(): Promise<V> {
  const id = randomUUID();
  await db.query("insert into auth.users (id) values ($1)", [id]);
  const who = { kind: "user" as const, id, anonymous: true };
  const [{ start_demo: bank }] = await as<{ start_demo: string }>(db, who, "select public.start_demo()");
  await as(db, who, "select public.request_email_code('khach@example.invalid')");
  const [m] = await as<{ body: string }>(db, who, "select body from public.demo_mailbox order by id desc limit 1");
  await as(db, who, "select public.verify_email_code($1)", [m.body.match(/\b\d{6}\b/)![0]]);
  return { id, who, bank };
}
async function submitted(v: V, account: string, phone?: string, rbank?: string) {
  const id = await createDraft(db, v.id, v.bank, { account });
  if (rbank) await as(db, v.who, "update public.case_transactions set receiving_bank = $2 where case_id = $1", [id, rbank]);
  if (phone) await as(db, v.who, "insert into public.case_indicators (case_id, kind, value_display) values ($1, 'phone', $2)", [id, phone]);
  const s = t(id, "T1", null, {}, randomUUID());
  await as(db, v.who, s.sql, s.params);
  return id;
}
const acct = () => String(Math.floor(1e9 + Math.random() * 9e9));
type R = { code: string; reason: string; level: string; link_status: string | null };

describe("gợi ý hồ sơ liên quan", () => {
  it("cùng tài khoản và ngân hàng nhận: trùng chính xác; khác ngân hàng nhận: trùng một phần; cùng số điện thoại dù viết khác", async () => {
    const v = await visitor();
    const a = acct();
    const c1 = await submitted(v, a, "0912 345 678");
    const c2 = await submitted(v, a);
    const c3 = await submitted(v, a, undefined, "Ngân hàng X (mô phỏng)");
    const c4 = await submitted(v, acct(), "+84912345678");
    const rows = await as<R>(db, v.who, "select code, reason, level, link_status from public.related_cases($1)", [c1]);
    const code = async (id: string) => (await as<{ code: string }>(db, v.who, "select code from public.cases where id = $1", [id]))[0].code;
    expect(rows).toEqual(expect.arrayContaining([
      { code: await code(c2), reason: "account", level: "exact", link_status: null },
      { code: await code(c3), reason: "account", level: "partial", link_status: null },
      { code: await code(c4), reason: "phone", level: "exact", link_status: null },
    ]));
    expect(rows).toHaveLength(3);
  });

  it("không bao giờ trả về hồ sơ của ngân hàng khác; khách và người ngoài không gọi được", async () => {
    const v = await visitor();
    const w = await visitor();
    const a = acct();
    const mine = await submitted(v, a, "0988 111 222");
    await submitted(w, a, "0988 111 222");
    expect(await as(db, v.who, "select * from public.related_cases($1)", [mine])).toHaveLength(0);
    await expect(as(db, w.who, "select * from public.related_cases($1)", [mine])).rejects.toThrow(/forbidden/);
  });

  it("nhân viên đánh dấu liên quan hoặc không; không đánh dấu được với hồ sơ ngân hàng khác", async () => {
    const v = await visitor();
    const a = acct();
    const c1 = await submitted(v, a);
    const c2 = await submitted(v, a);
    await as(db, v.who, "select public.set_case_link($1, $2, 'related')", [c2, c1]);
    let rows = await as<R>(db, v.who, "select link_status from public.related_cases($1)", [c1]);
    expect(rows[0].link_status).toBe("related");
    await as(db, v.who, "select public.set_case_link($1, $2, 'unrelated')", [c1, c2]);
    rows = await as<R>(db, v.who, "select link_status from public.related_cases($1)", [c2]);
    expect(rows[0].link_status).toBe("unrelated");
    await as(db, v.who, "select public.set_case_link($1, $2, null)", [c1, c2]);
    expect(await as(db, v.who, "select 1 from public.case_links")).toHaveLength(0);
    const w = await visitor();
    const other = await submitted(w, a);
    await expect(as(db, v.who, "select public.set_case_link($1, $2, 'related')", [c1, other])).rejects.toThrow(/forbidden/);
    const evs = await as(db, v.who, "select 1 from public.case_events where case_id = $1 and event = 'case.link_set' and not visible_to_customer", [c1]);
    expect(evs).toHaveLength(3);
  });
});
