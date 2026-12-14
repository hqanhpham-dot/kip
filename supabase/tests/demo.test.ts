import { randomUUID } from "node:crypto";
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, connect, t } from "./helpers";

let db: Client;
beforeAll(async () => { db = await connect(); });
afterAll(async () => { await db.end(); });

async function visitor() {
  const id = randomUUID();
  await db.query("insert into auth.users (id) values ($1)", [id]);
  const who = { kind: "user" as const, id, anonymous: true };
  const [{ start_demo: bank }] = await as<{ start_demo: string }>(db, who, "select public.start_demo()");
  return { id, who, bank };
}
async function codeFromMailbox(who: { kind: "user"; id: string }) {
  const [m] = await as<{ body: string }>(db, who, "select body from public.demo_mailbox order by id desc limit 1");
  return m.body.match(/\b\d{6}\b/)![0];
}

describe("sandbox demo", () => {
  it("mỗi người xem có ngân hàng mô phỏng riêng với 5 hồ sơ mẫu; gọi lại không tạo thêm", async () => {
    const v = await visitor();
    const [again] = await as<{ start_demo: string }>(db, v.who, "select public.start_demo()");
    expect(again.start_demo).toBe(v.bank);
    const cases = await as<{ code: string }>(db, v.who, "select code from public.cases order by code");
    expect(cases.map((c) => c.code)).toEqual(["KIP-DEMO-0360", "KIP-DEMO-0388", "KIP-DEMO-0402", "KIP-DEMO-0419", "KIP-DEMO-0431"]);
    const [bank] = await as<{ is_simulated: boolean; name: string }>(db, v.who, "select is_simulated, name from public.banks where id = $1", [v.bank]);
    expect(bank).toEqual({ is_simulated: true, name: "Bank A (simulated)" });
  });

  it("hai người xem không thấy hồ sơ của nhau", async () => {
    const a = await visitor();
    const b = await visitor();
    const mine = await as<{ bank_id: string }>(db, b.who, "select distinct bank_id from public.cases");
    expect(mine).toEqual([{ bank_id: b.bank }]);
    expect(await as(db, b.who, "select 1 from public.cases where bank_id = $1", [a.bank])).toHaveLength(0);
  });

  it("luồng trọn vẹn: nháp → mã email mô phỏng → gửi → tự tiếp nhận ở vai nhân viên", async () => {
    const v = await visitor();
    const [c] = await as<{ id: string }>(db, v.who,
      `insert into public.cases (customer_user_id, bank_id, scam_type, description, reported_to_police, contact_name, commitment_accepted)
       values ($1, $2, 'investment', 'Người lạ mời đầu tư rồi chặn liên lạc.', 'unknown', 'Khách Thử', true) returning id`, [v.id, v.bank]);
    await as(db, v.who, `insert into public.case_transactions (case_id, tx_date, time_kind, time_from, amount_vnd, sender_account_last4, receiving_account)
       values ($1, '2026-12-08', 'exact', '14:05', 12500000, '1234', '1234567890')`, [c.id]);

    const send = t(c.id, "T1", null, {}, randomUUID());
    await expect(as(db, v.who, send.sql, send.params)).rejects.toThrow(/forbidden/); // chưa xác minh email

    await as(db, v.who, "select public.request_email_code('Khach.Thu@Example.invalid')");
    const code = await codeFromMailbox(v.who);
    const wrong = code === "000000" ? "111111" : "000000";
    expect((await as<{ r: string }>(db, v.who, "select public.verify_email_code($1) as r", [wrong]))[0].r).toBe("wrong");
    expect((await as<{ r: string }>(db, v.who, "select public.verify_email_code($1) as r", [code]))[0].r).toBe("ok");

    expect((await as<{ state: string }>(db, v.who, send.sql, send.params))[0].state).toBe("submitted_to_kip");
    const [row] = await as<{ contact_email: string }>(db, v.who, "select contact_email from public.cases where id = $1", [c.id]);
    expect(row.contact_email).toBe("khach.thu@example.invalid");

    const accept = t(c.id, "T2", "Ngân hàng mô phỏng đã tiếp nhận lúc 15:10.");
    expect((await as<{ state: string }>(db, v.who, accept.sql, accept.params))[0].state).toBe("accepted_by_bank");
  });

  it("mã hết hạn và khoá sau 5 lần sai", async () => {
    const v = await visitor();
    await as(db, v.who, "select public.request_email_code('a@example.invalid')");
    const code = await codeFromMailbox(v.who);
    await db.query("update public.contact_verifications set expires_at = now() - interval '1 minute' where user_id = $1", [v.id]);
    expect((await as<{ r: string }>(db, v.who, "select public.verify_email_code($1) as r", [code]))[0].r).toBe("expired");

    await as(db, v.who, "select public.request_email_code('a@example.invalid')");
    for (let i = 0; i < 5; i++) await as(db, v.who, "select public.verify_email_code('abcdef')");
    const fresh = await codeFromMailbox(v.who);
    expect((await as<{ r: string }>(db, v.who, "select public.verify_email_code($1) as r", [fresh]))[0].r).toBe("locked");
  });

  it("tối đa 5 lần xin mã mỗi giờ", async () => {
    const v = await visitor();
    for (let i = 0; i < 5; i++) await as(db, v.who, "select public.request_email_code('b@example.invalid')");
    await expect(as(db, v.who, "select public.request_email_code('b@example.invalid')")).rejects.toThrow(/too_many_requests/);
  });

  it("hộp thư mô phỏng chỉ chủ nhân đọc được, và người khác không đọc được bảng mã", async () => {
    const a = await visitor();
    const b = await visitor();
    await as(db, a.who, "select public.request_email_code('c@example.invalid')");
    expect(await as(db, b.who, "select * from public.demo_mailbox where user_id = $1", [a.id])).toHaveLength(0);
    await expect(as(db, a.who, "select * from public.contact_verifications")).rejects.toThrow(/permission denied/);
  });

  it("email trong hộp thư nhắc không đọc mã cho ai và không phải xác minh danh tính", async () => {
    const v = await visitor();
    await as(db, v.who, "select public.request_email_code('d@example.invalid')");
    const [m] = await as<{ subject: string; body: string }>(db, v.who, "select subject, body from public.demo_mailbox");
    expect(m.subject).toMatch(/^\[Simulation\]/);
    expect(m.body).toMatch(/Do not read this code to anyone/);
    expect(m.body).toMatch(/does not verify your identity/);
  });
});

describe("tách dữ liệu giữa người xem (audit 2026-12-09)", () => {
  const draftSql = `insert into public.cases (customer_user_id, bank_id, scam_type, description, contact_name, commitment_accepted, is_sample)
    values ($1, $2, 'other', 'Thử gửi chéo sang ngân hàng khác.', 'Khách B', true, $3) returning id`;

  it("không tạo được nháp vào ngân hàng mô phỏng của người khác", async () => {
    const a = await visitor();
    const b = await visitor();
    await expect(as(db, b.who, draftSql, [b.id, a.bank, false])).rejects.toThrow(/row-level security/);
    expect(await as(db, b.who, draftSql, [b.id, b.bank, false])).toHaveLength(1);
  });

  it("không tự gắn cờ hồ sơ mẫu hay tự điền email liên hệ", async () => {
    const b = await visitor();
    await expect(as(db, b.who, draftSql, [b.id, b.bank, true])).rejects.toThrow(/row-level security/);
    const [c] = await as<{ id: string }>(db, b.who, draftSql, [b.id, b.bank, false]);
    await expect(as(db, b.who, "update public.cases set is_sample = true where id = $1", [c.id])).rejects.toThrow(/row-level security/);
    await expect(as(db, b.who, "update public.cases set contact_email = 'x@example.invalid' where id = $1", [c.id])).rejects.toThrow(/row-level security/);
  });

  it("không chuyển nháp của mình sang ngân hàng người khác", async () => {
    const a = await visitor();
    const b = await visitor();
    const [c] = await as<{ id: string }>(db, b.who, draftSql, [b.id, b.bank, false]);
    await expect(as(db, b.who, "update public.cases set bank_id = $2 where id = $1", [c.id, a.bank])).rejects.toThrow(/row-level security/);
  });

  it("không thấy ngân hàng mô phỏng của người khác, không đọc được owner_user_id, anon không đọc bảng banks", async () => {
    const a = await visitor();
    const b = await visitor();
    expect(await as(db, b.who, "select id from public.banks where id = $1", [a.bank])).toHaveLength(0);
    await expect(as(db, b.who, "select owner_user_id from public.banks")).rejects.toThrow(/permission denied/);
    await expect(as(db, { kind: "anon" }, "select id from public.banks")).rejects.toThrow(/permission denied/);
  });
});
