import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connect } from "./helpers";

let db: Client;
beforeAll(async () => { db = await connect(); });
afterAll(async () => { await db.end(); });

describe("quyền mức bảng và hàm (migration 012)", () => {
  it("anon và authenticated không có TRUNCATE/REFERENCES/TRIGGER trên bảng nào", async () => {
    const { rows } = await db.query(`
      select c.relname, r.role from pg_class c join pg_namespace n on n.oid = c.relnamespace
      cross join (values ('anon'), ('authenticated')) r(role)
      where n.nspname = 'public' and c.relkind = 'r'
        and (has_table_privilege(r.role, c.oid, 'truncate') or has_table_privilege(r.role, c.oid, 'references') or has_table_privilege(r.role, c.oid, 'trigger'))`);
    expect(rows).toEqual([]);
  });

  it("anon chỉ đọc được bảng tra cứu transition_defs", async () => {
    const { rows } = await db.query(`
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and c.relname <> '_kip_migrations'
        and (has_table_privilege('anon', c.oid, 'select') or has_table_privilege('anon', c.oid, 'insert')
          or has_table_privilege('anon', c.oid, 'update') or has_table_privilege('anon', c.oid, 'delete'))`);
    expect(rows.map((r) => r.relname)).toEqual(["transition_defs"]);
  });

  it("không hàm SECURITY DEFINER nào cho anon gọi, và hàm nào cũng cố định search_path với pg_temp đứng cuối", async () => {
    const { rows } = await db.query(`
      select p.proname, has_function_privilege('anon', p.oid, 'execute') as anon_exec,
        coalesce(array_to_string(p.proconfig, ','), '') ~ 'search_path=.*pg_temp' as fixed_path
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
      where n.nspname = 'public' and p.prosecdef`);
    expect(rows.length).toBeGreaterThan(20);
    expect(rows.filter((r) => r.anon_exec).map((r) => r.proname)).toEqual([]);
    expect(rows.filter((r) => !r.fixed_path).map((r) => r.proname)).toEqual([]);
  });

  it("mọi bảng trong public đều bật RLS", async () => {
    const { rows } = await db.query(`
      select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
    expect(rows).toEqual([]);
  });
});

describe("4 số cuối tài khoản chuyển (migration 014)", () => {
  it("được để trống, nhưng có giá trị thì vẫn phải đúng 4 chữ số", async () => {
    const { rows } = await db.query(`select is_nullable from information_schema.columns where table_schema = 'public' and table_name = 'case_transactions' and column_name = 'sender_account_last4'`);
    expect(rows[0].is_nullable).toBe("YES");
    const { rows: chk } = await db.query(`select pg_get_constraintdef(oid) as def from pg_constraint where conrelid = 'public.case_transactions'::regclass and contype = 'c'`);
    expect(chk.map((r) => r.def).join(" ")).toContain("sender_account_last4");
  });
  it("có index theo case_id cho các bảng con", async () => {
    const { rows } = await db.query(`select indexname from pg_indexes where schemaname = 'public' and indexname = any($1)`,
      [["case_events_case", "case_transactions_case", "evidence_case", "case_indicators_case", "case_notes_case", "cases_customer"]]);
    expect(rows).toHaveLength(6);
  });
});
