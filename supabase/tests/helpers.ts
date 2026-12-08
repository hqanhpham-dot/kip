import { randomUUID } from "node:crypto";
import { Client } from "pg";

export type Who =
  | { kind: "anon" }
  | { kind: "user"; id: string; anonymous?: boolean };

export async function connect(): Promise<Client> {
  const c = new Client({ connectionString: process.env.KIP_PG_TEST_URL });
  await c.connect();
  return c;
}

/** Chạy câu lệnh dưới vai trò của một người dùng, giống PostgREST của Supabase. */
export async function as<T = unknown>(db: Client, who: Who, sql: string, params: unknown[] = []): Promise<T[]> {
  await db.query("begin");
  try {
    if (who.kind === "anon") {
      await db.query("set local role anon");
      await db.query("select set_config('request.jwt.claims', '{\"role\":\"anon\"}', true)");
    } else {
      await db.query("set local role authenticated");
      await db.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: who.id, role: "authenticated", is_anonymous: who.anonymous ?? false }),
      ]);
    }
    const r = await db.query(sql, params);
    await db.query("commit");
    return r.rows as T[];
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}

/** Tạo dữ liệu nền bằng quyền quản trị (như service_role). */
export async function seedWorld(db: Client) {
  const ids = {
    customerA: randomUUID(), customerB: randomUUID(), anonUser: randomUUID(),
    staffA: randomUUID(), leadA: randomUUID(), staffOther: randomUUID(), support: randomUUID(),
  };
  const sfx = randomUUID().slice(0, 8);
  const bankA = `bank-a-${sfx}`, bankOther = `bank-c-${sfx}`;
  for (const id of Object.values(ids)) await db.query("insert into auth.users (id) values ($1)", [id]);
  // Khách A, B đã xác minh email liên hệ (mô phỏng); anonUser thì chưa.
  for (const id of [ids.customerA, ids.customerB]) {
    await db.query("insert into public.contact_verifications (user_id, email, verified_at) values ($1, $2, now())", [id, `${id.slice(0, 6)}@example.invalid`]);
  }
  await db.query("insert into public.banks (id, name) values ($1, 'Ngân hàng A (mô phỏng)'), ($2, 'Ngân hàng C (mô phỏng)')", [bankA, bankOther]);
  await db.query(
    `insert into public.staff_members (user_id, bank_id, role, display_name) values
      ($1, $4, 'staff', 'Nhân viên Mẫu'), ($2, $4, 'lead', 'Trưởng nhóm Mẫu'), ($3, $5, 'staff', 'Nhân viên khác')`,
    [ids.staffA, ids.leadA, ids.staffOther, bankA, bankOther],
  );
  await db.query("insert into public.support_members (user_id, display_name) values ($1, 'Hỗ trợ kỹ thuật')", [ids.support]);
  return { ...ids, bankA, bankOther };
}

/** Khách tạo một nháp hợp lệ (qua RLS), trả về id hồ sơ. */
export async function createDraft(db: Client, customer: string, bank: string, opts: { onBehalf?: boolean; receipt?: boolean; account?: string | null } = {}) {
  const [c] = await as<{ id: string }>(db, { kind: "user", id: customer },
    `insert into public.cases (customer_user_id, bank_id, filed_by, owner_name, owner_relation, scam_type, description,
       reported_to_police, contact_name, commitment_accepted)
     values ($1, $2, $3, $4, $5, 'investment', 'Người lạ mời đầu tư rồi chặn liên lạc.', 'unknown', 'Khách Mẫu', true)
     returning id`,
    [customer, bank, opts.onBehalf ? "on_behalf" : "self", opts.onBehalf ? "Chủ Tài Khoản Mẫu" : null, opts.onBehalf ? "child" : null]);
  await as(db, { kind: "user", id: customer },
    `insert into public.case_transactions (case_id, tx_date, time_kind, time_from, amount_vnd, sender_account_last4,
       receiving_account, receiving_bank, trace_code, has_receipt_image)
     values ($1, '2026-12-07', 'exact', '14:05', 12500000, '1234', $2, 'Ngân hàng B (mô phỏng)', null, $3)`,
    [c.id, opts.account === undefined ? "1234567890" : opts.account, opts.receipt ?? false]);
  return c.id;
}

const CUSTOMER_TRANSITIONS = new Set(["T1", "T10"]);
export const t = (caseId: string, id: string, text: string | null = null, payload: object = {}, key: string | null = null,
                  as: "customer" | "staff" = CUSTOMER_TRANSITIONS.has(id) ? "customer" : "staff") => ({
  sql: "select public.transition_case($1, $2, $3, $4, $5::jsonb, $6) as state",
  params: [caseId, id, as, text, JSON.stringify(payload), key],
});
