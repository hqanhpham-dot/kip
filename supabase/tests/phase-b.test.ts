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

describe("luồng tin nhắn", () => {
  it("khách và nhân viên đọc được cùng luồng; người ngoài không đọc, không gửi được", async () => {
    const v = await visitor();
    const id = await submitted(v);
    const cw = await pureCustomer(v, id);
    await as(db, v.who, post, [id, "Chào anh/chị, ngân hàng đã nhận hồ sơ và đang xem.", "staff", null, null]);
    await as(db, cw, post, [id, "Cảm ơn, tôi có thêm ảnh chat.", "customer", null, null]);
    expect(await as(db, cw, "select body from public.case_messages where case_id = $1", [id])).toHaveLength(2);
    expect(await as(db, v.who, "select body from public.case_messages where case_id = $1", [id])).toHaveLength(2);
    const other = await visitor();
    expect(await as(db, other.who, "select 1 from public.case_messages where case_id = $1", [id])).toHaveLength(0);
    await expect(as(db, other.who, post, [id, "xin chào", "staff", null, null])).rejects.toThrow(/forbidden/);
    await expect(as(db, cw, post, [id, "giả làm nhân viên", "staff", null, null])).rejects.toThrow(/forbidden/);
    await expect(as(db, cw, "insert into public.case_messages (case_id, author_kind, author_user_id, body) values ($1, 'bank_staff', $2, 'x')", [id, cw.id]))
      .rejects.toThrow(/permission denied/);
    await expect(as(db, cw, "update public.case_messages set body = 'sửa' where case_id = $1", [id])).rejects.toThrow(/permission denied/);
  });

  it("server từ chối câu cấm trong tin gửi khách và số thẻ đầy đủ", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await as(db, v.who, "select public.transition_case($1, 'T2', 'staff', 'Ngân hàng mô phỏng đã tiếp nhận.', '{}'::jsonb, null)", [id]);
    await expect(as(db, v.who, post, [id, "Tài khoản nhận đã được phong toả, anh yên tâm.", "staff", null, null])).rejects.toThrow(/banned_phrase/);
    await expect(as(db, v.who, post, [id, "Chúng tôi sẽ lấy lại tiền cho anh.", "staff", null, null])).rejects.toThrow(/banned_phrase/);
    await expect(as(db, v.who, post, [id, "The receiving account has been frozen, don't worry.", "staff", null, null])).rejects.toThrow(/banned_phrase/);
    await expect(as(db, v.who, post, [id, "You will get your money back.", "staff", null, null])).rejects.toThrow(/banned_phrase/);
    await as(db, v.who, post, [id, "We will get back to you tomorrow.", "staff", null, null]);
    await expect(as(db, v.who, post, [id, "Số thẻ của tôi 4111 1111 1111 1111", "customer", null, null])).rejects.toThrow(/card_number/);
    // Số tài khoản 13 chữ số không qua Luhn thì vẫn gửi được.
    await as(db, v.who, post, [id, "Tài khoản nhận 1903 5678 9012 3", "customer", null, null]);
  });

  it("không nhắn được khi hồ sơ đã đóng", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await as(db, v.who, "select public.transition_case($1, 'T3', 'staff', 'Ngân hàng mô phỏng chưa tiếp nhận hồ sơ. Lý do: không phải khách hàng.', '{\"reason\":\"not_customer\"}'::jsonb, null)", [id]);
    await expect(as(db, v.who, post, [id, "còn đó không?", "customer", null, null])).rejects.toThrow(/case_not_open/);
  });
});

describe("yêu cầu bổ sung theo từng mục", () => {
  it("khách trả lời từng mục và đính kèm tệp vào đúng tin của mình", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await as(db, v.who, "select public.transition_case($1, 'T4', 'staff', 'Ngân hàng mô phỏng cần bạn bổ sung: a; b trước 12/12/2026.', $2::jsonb, null)",
      [id, JSON.stringify({ items: "Ảnh biên lai; Ảnh đoạn chat", item_list: ["Ảnh biên lai", "Ảnh đoạn chat"], due: "2026-12-12" })]);
    const [req] = await as<{ id: string }>(db, v.who, "select id from public.case_events where case_id = $1 and event = 'case.info_requested'", [id]);
    const cw = await pureCustomer(v, id);
    const [m0] = await as<{ id: string }>(db, cw, post, [id, "Đây là biên lai.", "customer", req.id, 0]);
    await as(db, cw, post, [id, "Tôi không còn đoạn chat, họ đã xoá.", "customer", req.id, 1]);
    await expect(as(db, cw, post, [id, "mục không tồn tại", "customer", req.id, 2])).rejects.toThrow(/bad_reply/);
    await expect(as(db, v.who, post, [id, "nhân viên không trả lời thay khách", "staff", req.id, 0])).rejects.toThrow(/bad_reply/);
    const ins = "insert into public.evidence (case_id, storage_path, mime_type, size_bytes, uploaded_by, kind, message_id) values ($1, $2, 'image/png', 1000, $3, 'receipt', $4) returning id";
    await as(db, cw, ins, [id, `${id}/r.png`, cw.id, m0.id]);
    const [staffMsg] = await as<{ id: string }>(db, v.who, post, [id, "Đã nhận, cảm ơn.", "staff", null, null]);
    await expect(as(db, cw, ins, [id, `${id}/s.png`, cw.id, staffMsg.id])).rejects.toThrow(/row-level security/);
    const rows = await as<{ item_index: number }>(db, v.who, "select item_index from public.case_messages where request_event_id = $1 order by item_index", [req.id]);
    expect(rows.map((r) => r.item_index)).toEqual([0, 1]);
  });

  it("danh sách mục rỗng hoặc sai kiểu bị từ chối", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await expect(as(db, v.who, "select public.transition_case($1, 'T4', 'staff', 'Ngân hàng mô phỏng cần bạn bổ sung: x trước 12/12/2026.', $2::jsonb, null)",
      [id, JSON.stringify({ items: "x", item_list: ["x", " "], due: "2026-12-12" })])).rejects.toThrow(/bad_item_list/);
  });
});

describe("ba vai trong một ngân hàng", () => {
  async function colleague(v: V) {
    const id = randomUUID();
    await db.query("insert into auth.users (id) values ($1)", [id]);
    await db.query("insert into public.staff_members (user_id, bank_id, role, display_name) values ($1, $2, 'staff', 'Đồng nghiệp mẫu')", [id, v.bank]);
    return { id, who: { kind: "user" as const, id } };
  }

  it("nhân viên chỉ tự nhận; trưởng nhóm giao cho người khác và đặt ngưỡng; chỉ quản trị đổi vai", async () => {
    const v = await visitor();
    const id = await submitted(v);
    const col = await colleague(v);
    await as(db, v.who, "select public.demo_set_role('staff')");
    await expect(as(db, v.who, "select public.assign_case($1, $2)", [id, col.id])).rejects.toThrow(/lead_required/);
    await as(db, v.who, "select public.assign_case($1, $2)", [id, v.id]);
    await expect(as(db, v.who, "select public.set_wait_threshold('accept', 2)")).rejects.toThrow(/forbidden/);
    await expect(as(db, v.who, "select public.set_member_role($1, 'lead')", [col.id])).rejects.toThrow(/forbidden/);

    await as(db, v.who, "select public.demo_set_role('lead')");
    await as(db, v.who, "select public.assign_case($1, $2)", [id, col.id]);
    await as(db, v.who, "select public.set_wait_threshold('accept', 2)");
    await expect(as(db, v.who, "select public.set_member_role($1, 'lead')", [col.id])).rejects.toThrow(/forbidden/);

    await as(db, v.who, "select public.demo_set_role('admin')");
    await as(db, v.who, "select public.set_member_role($1, 'lead')", [col.id]);
    await expect(as(db, v.who, "select public.set_member_role($1, 'staff')", [v.id])).rejects.toThrow(/last_admin/);
    // Đồng nghiệp (trưởng nhóm) không tự nâng mình lên quản trị được, và không dùng được công tắc demo.
    await expect(as(db, col.who, "select public.set_member_role($1, 'admin')", [col.id])).rejects.toThrow(/forbidden/);
    await expect(as(db, col.who, "select public.demo_set_role('admin')")).rejects.toThrow(/forbidden/);
    const [{ hours }] = await as<{ hours: number }>(db, col.who, "select hours from public.wait_thresholds where kind = 'accept'");
    expect(hours).toBe(2);
  });

  it("ngưỡng chờ: ngân hàng mô phỏng mới có sẵn ngưỡng ví dụ; ngân hàng khác không đọc được", async () => {
    const v = await visitor();
    const rows = await as<{ kind: string; hours: number }>(db, v.who, "select kind, hours from public.wait_thresholds order by kind");
    expect(rows).toEqual([{ kind: "accept", hours: 4 }, { kind: "next_step", hours: 24 }, { kind: "reply", hours: 8 }]);
    const other = await visitor();
    expect(await as(db, other.who, "select 1 from public.wait_thresholds where bank_id = $1", [v.bank])).toHaveLength(0);
    await expect(as(db, v.who, "select public.set_wait_threshold('accept', 0)")).rejects.toThrow(/invalid_hours/);
    await as(db, v.who, "select public.set_wait_threshold('accept', null)");
    expect(await as(db, v.who, "select 1 from public.wait_thresholds where kind = 'accept'")).toHaveLength(0);
  });
});
