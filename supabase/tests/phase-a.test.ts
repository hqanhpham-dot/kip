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
  return { id, who, bank };
}
async function verify(v: V) {
  await as(db, v.who, "select public.request_email_code('khach@example.invalid')");
  const [m] = await as<{ body: string }>(db, v.who, "select body from public.demo_mailbox order by id desc limit 1");
  await as(db, v.who, "select public.verify_email_code($1)", [m.body.match(/\b\d{6}\b/)![0]]);
}
async function submitted(v: V) {
  const id = await createDraft(db, v.id, v.bank);
  await verify(v);
  const s = t(id, "T1", null, {}, randomUUID());
  await as(db, v.who, s.sql, s.params);
  return id;
}
async function run(v: V, id: string, tr: string, text: string | null, payload: object = {}) {
  const s = t(id, tr, text, payload);
  return as<{ state: string }>(db, v.who, s.sql, s.params);
}

describe("dấu hiệu lừa đảo", () => {
  it("chuẩn hoá số điện thoại và link; người xem khác không đọc được", async () => {
    const v = await visitor();
    const id = await createDraft(db, v.id, v.bank);
    await as(db, v.who, `insert into public.case_indicators (case_id, kind, value_display) values
      ($1, 'phone', '0912 345 678'), ($1, 'phone', '+84 912-345-678'), ($1, 'url', 'https://www.VN-congan.top/xac-minh?id=1')`, [id]);
    const rows = await as<{ value_normalized: string }>(db, v.who, "select value_normalized from public.case_indicators where case_id = $1 order by id", [id]);
    expect(new Set(rows.map((r) => r.value_normalized))).toEqual(new Set(["84912345678", "vn-congan.top"]));
    const other = await visitor();
    expect(await as(db, other.who, "select 1 from public.case_indicators where case_id = $1", [id])).toHaveLength(0);
  });

  it("không thêm được sau khi đã gửi", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await expect(as(db, v.who, "insert into public.case_indicators (case_id, kind, value_display) values ($1, 'phone', '0912345678')", [id]))
      .rejects.toThrow(/row-level security/);
  });
});

describe("ghi chú nội bộ, phụ trách, ưu tiên", () => {
  it("khách không đọc được ghi chú; nhân viên ngân hàng khác cũng không", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await as(db, v.who, "insert into public.case_notes (case_id, body) values ($1, 'Đã gọi lại khách 15:20.')", [id]);
    expect(await as(db, v.who, "select body from public.case_notes where case_id = $1", [id])).toHaveLength(1); // cùng người đóng vai nhân viên
    // Một khách thuần (không phải nhân viên) sở hữu hồ sơ: dùng mã khôi phục chuyển hồ sơ sang người khác.
    const [{ issue_recovery_code: code }] = await as<{ issue_recovery_code: string }>(db, v.who, "select public.issue_recovery_code($1)", [id]);
    const customer = randomUUID();
    await db.query("insert into auth.users (id) values ($1)", [customer]);
    const [{ code: caseCode }] = await as<{ code: string }>(db, v.who, "select code from public.cases where id = $1", [id]);
    await as(db, { kind: "user", id: customer }, "select public.redeem_recovery_code($1, $2)", [caseCode, code]);
    expect(await as(db, { kind: "user", id: customer }, "select 1 from public.cases where id = $1", [id])).toHaveLength(1);
    expect(await as(db, { kind: "user", id: customer }, "select body from public.case_notes where case_id = $1", [id])).toHaveLength(0);
    const hidden = await as<{ event: string }>(db, { kind: "user", id: customer }, "select event from public.case_events where case_id = $1", [id]);
    expect(hidden.map((e) => e.event)).not.toContain("case.assigned");
    const other = await visitor();
    expect(await as(db, other.who, "select 1 from public.case_notes where case_id = $1", [id])).toHaveLength(0);
    await expect(as(db, other.who, "insert into public.case_notes (case_id, body) values ($1, 'x')", [id])).rejects.toThrow(/row-level security/);
  });

  it("ưu tiên Cao cần lý do; khách không tự đặt", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await expect(as(db, v.who, "select public.set_case_priority($1, 'high', '')", [id])).rejects.toThrow(/priority_reason_required/);
    await as(db, v.who, "select public.set_case_priority($1, 'high', 'Số tiền lớn, mới chuyển 30 phút')", [id]);
    await as(db, v.who, "select public.assign_case($1, $2)", [id, v.id]);
    const [c] = await as<{ priority: string; assigned_to: string }>(db, v.who, "select priority, assigned_to from public.cases where id = $1", [id]);
    expect(c).toEqual({ priority: "high", assigned_to: v.id });
    const other = await visitor();
    await expect(as(db, other.who, "select public.assign_case($1, $2)", [id, other.id])).rejects.toThrow(/forbidden/);
    await expect(as(db, v.who, "update public.cases set priority = 'urgent' where id = $1", [id])).resolves.toBeDefined();
    const [after] = await as<{ priority: string }>(db, v.who, "select priority from public.cases where id = $1", [id]);
    expect(after.priority).toBe("high"); // không còn ở nháp: chính sách update không khớp, không dòng nào đổi
  });

  it("khách không đọc được lý do ưu tiên ở bất cứ đâu", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await as(db, v.who, "select public.set_case_priority($1, 'urgent', 'Lý do nội bộ bí mật')", [id]);
    const [{ issue_recovery_code: code }] = await as<{ issue_recovery_code: string }>(db, v.who, "select public.issue_recovery_code($1)", [id]);
    const [{ code: caseCode }] = await as<{ code: string }>(db, v.who, "select code from public.cases where id = $1", [id]);
    const customer = randomUUID();
    await db.query("insert into auth.users (id) values ($1)", [customer]);
    const cw = { kind: "user" as const, id: customer };
    await as(db, cw, "select public.redeem_recovery_code($1, $2)", [caseCode, code]);
    const rows = await as<Record<string, unknown>>(db, cw, "select * from public.cases where id = $1", [id]);
    const evs = await as<Record<string, unknown>>(db, cw, "select * from public.case_events where case_id = $1", [id]);
    expect(rows).toHaveLength(1);
    expect(JSON.stringify([rows, evs])).not.toContain("bí mật");
    // Nhân viên vẫn thấy lý do qua sự kiện ẩn.
    const staff = await as<{ reason: string }>(db, v.who, "select payload->>'reason' as reason from public.case_events where case_id = $1 and event = 'case.priority_set'", [id]);
    expect(staff[0].reason).toBe("Lý do nội bộ bí mật");
  });
});

describe("bằng chứng", () => {
  const ins = "insert into public.evidence (case_id, storage_path, mime_type, size_bytes, uploaded_by, kind, review_status) values ($1, $2, 'image/png', 1000, $3, 'chat', $4) returning id";

  it("server chặn tệp thứ 6 của một hồ sơ (trước đây chỉ trình duyệt chặn)", async () => {
    const v = await visitor();
    const id = await submitted(v);
    for (let i = 0; i < 5; i++) await as(db, v.who, ins, [id, `${id}/${i}.png`, v.id, "unreviewed"]);
    await expect(as(db, v.who, ins, [id, `${id}/6.png`, v.id, "unreviewed"])).rejects.toThrow(/evidence_limit/);
  });

  it("khách không tự đánh dấu đã xem; xoá được khi chưa tiếp nhận và chưa ai xem", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await expect(as(db, v.who, ins, [id, `${id}/a.png`, v.id, "usable"])).rejects.toThrow(/row-level security/);
    const [e1] = await as<{ id: string }>(db, v.who, ins, [id, `${id}/b.png`, v.id, "unreviewed"]);
    const [e2] = await as<{ id: string }>(db, v.who, ins, [id, `${id}/c.png`, v.id, "unreviewed"]);
    const [{ delete_own_evidence: path }] = await as<{ delete_own_evidence: string }>(db, v.who, "select public.delete_own_evidence($1)", [e1.id]);
    expect(path).toBe(`${id}/b.png`);
    await as(db, v.who, "select public.review_evidence($1, 'usable')", [e2.id]);
    await expect(as(db, v.who, "select public.delete_own_evidence($1)", [e2.id])).rejects.toThrow(/evidence_locked/);
    const other = await visitor();
    await expect(as(db, other.who, "select public.review_evidence($1, 'not_relevant')", [e2.id])).rejects.toThrow(/forbidden/);
  });

  it("dòng thời gian khách ghi cả lúc tải lên và lúc xoá", async () => {
    const v = await visitor();
    const id = await submitted(v);
    const [e] = await as<{ id: string }>(db, v.who, ins, [id, `${id}/d.png`, v.id, "unreviewed"]);
    await as(db, v.who, "select public.delete_own_evidence($1)", [e.id]);
    const evs = await as<{ event: string }>(db, v.who,
      "select event from public.case_events where case_id = $1 and visible_to_customer and event like 'evidence.%' order by id", [id]);
    expect(evs.map((x) => x.event)).toEqual(["evidence.uploaded", "evidence.deleted_by_customer"]);
  });
});

describe("kết quả khi đóng", () => {
  it("T8 bắt buộc mã kết quả; hoàn tiền bắt buộc số tiền", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await run(v, id, "T2", "Ngân hàng mô phỏng đã tiếp nhận.");
    await run(v, id, "T6", "Nhân viên đã ghi nhận bước gửi yêu cầu hỗ trợ.", { day_t: "2026-12-08" });
    await run(v, id, "T7", "Ngân hàng nhận tiền đã phản hồi.");
    await expect(run(v, id, "T8", "Hồ sơ đã đóng.")).rejects.toThrow(/outcome_required/);
    await expect(run(v, id, "T8", "Hồ sơ đã đóng.", { outcome: "refunded_partial" })).rejects.toThrow(/refunded_amount_required/);
    const [{ state }] = await run(v, id, "T8", "Hồ sơ đã đóng. Ngân hàng ghi nhận khoản hoàn 5.000.000 đ.", { outcome: "refunded_partial", refunded_vnd: 5000000 });
    expect(state).toBe("closed");
    const [c] = await as<{ outcome_code: string; outcome_refunded_vnd: string }>(db, v.who, "select outcome_code, outcome_refunded_vnd from public.cases where id = $1", [id]);
    expect(c).toEqual({ outcome_code: "refunded_partial", outcome_refunded_vnd: "5000000" });
  });

  it("T4 bắt buộc hạn là ngày", async () => {
    const v = await visitor();
    const id = await submitted(v);
    await expect(run(v, id, "T4", "Ngân hàng cần ảnh biên lai.", { items: "receipt", due: "trước Ảnh biên lai" })).rejects.toThrow(/due_date_required/);
    expect((await run(v, id, "T4", "Ngân hàng cần ảnh biên lai.", { items: "receipt", due: "2026-12-12" }))[0].state).toBe("info_requested");
  });
});

describe("mã khôi phục", () => {
  it("sai 5 lần thì khoá; mã đúng dùng một lần", async () => {
    const v = await visitor();
    const id = await submitted(v);
    const [{ code: caseCode }] = await as<{ code: string }>(db, v.who, "select code from public.cases where id = $1", [id]);
    const [{ issue_recovery_code: code }] = await as<{ issue_recovery_code: string }>(db, v.who, "select public.issue_recovery_code($1)", [id]);
    expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    const thief = randomUUID();
    await db.query("insert into auth.users (id) values ($1)", [thief]);
    for (let i = 0; i < 5; i++) {
      const [r] = await as<{ r: string | null }>(db, { kind: "user", id: thief }, "select public.redeem_recovery_code($1, 'AAAA-AAAA-AAAA') as r", [caseCode]);
      expect(r.r).toBeNull();
    }
    await expect(as(db, { kind: "user", id: thief }, "select public.redeem_recovery_code($1, $2)", [caseCode, code])).rejects.toThrow(/locked/);

    const [{ issue_recovery_code: fresh }] = await as<{ issue_recovery_code: string }>(db, v.who, "select public.issue_recovery_code($1)", [id]);
    const me = randomUUID();
    await db.query("insert into auth.users (id) values ($1)", [me]);
    const [ok] = await as<{ r: string }>(db, { kind: "user", id: me }, "select public.redeem_recovery_code($1, $2) as r", [caseCode.toLowerCase(), fresh.toLowerCase().replace(/-/g, " ")]);
    expect(ok.r).toBe(id);
    await expect(as(db, { kind: "user", id: thief }, "select public.redeem_recovery_code($1, $2)", [caseCode, fresh])).rejects.toThrow(/no_match/);
    expect(await as(db, v.who, "select 1 from public.cases where id = $1 and customer_user_id = $2", [id, v.id])).toHaveLength(0);
  });
});
