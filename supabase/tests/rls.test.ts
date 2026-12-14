import { randomUUID } from "node:crypto";
import type { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { as, connect, createDraft, seedWorld, t } from "./helpers";

let db: Client;
let w: Awaited<ReturnType<typeof seedWorld>>;

beforeAll(async () => { db = await connect(); w = await seedWorld(db); });
afterAll(async () => { await db.end(); });

const user = (id: string, anonymous = false) => ({ kind: "user" as const, id, anonymous });
async function submitted(customer = w.customerA) {
  const id = await createDraft(db, customer, w.bankA);
  const p = t(id, "T1", null, {}, randomUUID());
  await as(db, user(customer), p.sql, p.params);
  return id;
}

describe("truy cập chéo (phải bằng 0)", () => {
  it("khách B không thấy hồ sơ, giao dịch, nhật ký của khách A", async () => {
    const id = await submitted();
    for (const tbl of ["cases", "case_transactions", "case_events", "evidence"]) {
      const col = tbl === "cases" ? "id" : "case_id";
      expect(await as(db, user(w.customerB), `select * from public.${tbl} where ${col} = $1`, [id]), tbl).toHaveLength(0);
    }
  });

  it("nhân viên ngân hàng khác không thấy hồ sơ", async () => {
    const id = await submitted();
    expect(await as(db, user(w.staffOther), "select id from public.cases where id = $1", [id])).toHaveLength(0);
    expect(await as(db, user(w.staffOther), "select 1 from public.case_transactions where case_id = $1", [id])).toHaveLength(0);
  });

  it("nhân viên không thấy nháp chưa gửi, kể cả nháp gửi tới ngân hàng mình", async () => {
    const id = await createDraft(db, w.customerA, w.bankA);
    expect(await as(db, user(w.staffA), "select id from public.cases where id = $1", [id])).toHaveLength(0);
  });

  it("nhân viên ngân hàng A thấy hồ sơ đã gửi tới ngân hàng A", async () => {
    const id = await submitted();
    expect(await as(db, user(w.staffA), "select id from public.cases where id = $1", [id])).toHaveLength(1);
  });

  it("hỗ trợ kỹ thuật không mở được nội dung hồ sơ, chỉ đọc nhật ký kỹ thuật", async () => {
    const id = await submitted();
    expect(await as(db, user(w.support), "select * from public.cases where id = $1", [id])).toHaveLength(0);
    expect(await as(db, user(w.support), "select * from public.case_events where case_id = $1", [id])).toHaveLength(0);
    await db.query("insert into public.tech_log (case_code, event) values ('KIP-DEMO-0000', 'upload.failed')");
    expect((await as(db, user(w.support), "select * from public.tech_log")).length).toBeGreaterThan(0);
    expect(await as(db, user(w.customerA), "select * from public.tech_log")).toHaveLength(0);
  });

  it("người chưa đăng nhập không đọc được hồ sơ nào", async () => {
    await submitted();
    await expect(as(db, { kind: "anon" }, "select * from public.cases")).rejects.toThrow(/permission denied/);
  });
});

describe("khách không tự đổi trạng thái", () => {
  it("không update thẳng state được, kể cả hồ sơ của mình", async () => {
    const id = await submitted();
    const rows = await as(db, user(w.customerA), "update public.cases set state = 'accepted_by_bank' where id = $1 returning id", [id]);
    expect(rows).toHaveLength(0);
  });
  it("không ghi thẳng vào nhật ký được", async () => {
    const id = await submitted();
    await expect(as(db, user(w.customerA), "insert into public.case_events (case_id, event, actor_kind) values ($1, 'case.accepted', 'bank_staff')", [id]))
      .rejects.toThrow(/permission denied/);
  });
  it("nháp đã gửi thì không sửa giao dịch được (chỉ đính chính)", async () => {
    const id = await submitted();
    const rows = await as(db, user(w.customerA), "update public.case_transactions set amount_vnd = 1 where case_id = $1 returning id", [id]);
    expect(rows).toHaveLength(0);
  });
});

describe("chuyển trạng thái phía server", () => {
  it("luồng chính: T1 → T2 → T6 → T7 → T8, mỗi bước một dòng nhật ký", async () => {
    const id = await createDraft(db, w.customerA, w.bankA);
    const key = randomUUID();
    const steps: [string, string, string | null, object][] = [
      [w.customerA, "T1", null, {}],
      [w.staffA, "T2", "Ngân hàng mô phỏng đã tiếp nhận lúc 15:10.", {}],
      [w.staffA, "T6", null, { day_t: "2026-12-07" }],
      [w.staffA, "T7", "Ngân hàng B (mô phỏng) đã phản hồi. Nhân viên sẽ liên hệ bạn.", {}],
      [w.staffA, "T8", "Hồ sơ đã đóng. Kết quả: ngân hàng nhận tiền đã phản hồi.", { outcome: "not_refunded" }],
    ];
    const expected = ["submitted_to_kip", "accepted_by_bank", "interbank_request_recorded", "response_recorded", "closed"];
    for (const [i, [who, id2, text, payload]] of steps.entries()) {
      const p = t(id, id2, text, payload, id2 === "T1" ? key : null);
      const [r] = await as<{ state: string }>(db, user(who), p.sql, p.params);
      expect(r.state).toBe(expected[i]);
    }
    const ev = await as<{ event: string; manual_record: boolean }>(db, user(w.staffA), "select event, manual_record from public.case_events where case_id = $1 order by id", [id]);
    expect(ev.map((e) => e.event)).toEqual(["case.submitted", "case.accepted", "case.interbank_request_recorded", "case.response_recorded", "case.closed"]);
    expect(ev.filter((e) => e.manual_record).map((e) => e.event)).toEqual(["case.interbank_request_recorded", "case.response_recorded"]);
  });

  it("gửi hai lần với cùng khoá chỉ tạo một sự kiện", async () => {
    const id = await createDraft(db, w.customerA, w.bankA);
    const key = randomUUID();
    const p = t(id, "T1", null, {}, key);
    await as(db, user(w.customerA), p.sql, p.params);
    await as(db, user(w.customerA), p.sql, p.params);
    const ev = await as(db, user(w.customerA), "select 1 from public.case_events where case_id = $1 and event = 'case.submitted'", [id]);
    expect(ev).toHaveLength(1);
  });

  it("khách ẩn danh (chưa xác minh email) không gửi được", async () => {
    const id = await createDraft(db, w.anonUser, w.bankA);
    const p = t(id, "T1", null, {}, randomUUID());
    await expect(as(db, user(w.anonUser, true), p.sql, p.params)).rejects.toThrow(/forbidden/);
  });

  it("thiếu cả tài khoản nhận lẫn biên lai thì không gửi được", async () => {
    const id = await createDraft(db, w.customerA, w.bankA, { account: null, receipt: false });
    const p = t(id, "T1", null, {}, randomUUID());
    await expect(as(db, user(w.customerA), p.sql, p.params)).rejects.toThrow(/receiving_account_or_receipt_required/);
  });

  it("khách không tự tiếp nhận hồ sơ của mình", async () => {
    const id = await submitted();
    const asCustomer = t(id, "T2", null, {}, null, "customer");
    await expect(as(db, user(w.customerA), asCustomer.sql, asCustomer.params)).rejects.toThrow(/wrong_actor|invalid_transition/);
    const asStaff = t(id, "T2");
    await expect(as(db, user(w.customerA), asStaff.sql, asStaff.params)).rejects.toThrow(/forbidden/);
  });

  it("nhân viên ngân hàng khác không chuyển được", async () => {
    const id = await submitted();
    const p = t(id, "T2");
    await expect(as(db, user(w.staffOther), p.sql, p.params)).rejects.toThrow(/forbidden/);
  });

  it("chuyển không có trong bảng bị từ chối (S2 → S6)", async () => {
    const id = await submitted();
    const p = t(id, "T6", null, { day_t: "2026-12-07" });
    await expect(as(db, user(w.staffA), p.sql, p.params)).rejects.toThrow(/invalid_transition/);
  });

  it("từ chối tiếp nhận bắt buộc có lý do", async () => {
    const id = await submitted();
    const p = t(id, "T3", "Ngân hàng mô phỏng chưa tiếp nhận hồ sơ. Lý do: không phải khách hàng.");
    await expect(as(db, user(w.staffA), p.sql, p.params)).rejects.toThrow(/reason_required/);
    const ok = t(id, "T3", "Ngân hàng mô phỏng chưa tiếp nhận hồ sơ. Lý do: không phải khách hàng.", { reason: "not_customer" });
    const [r] = await as<{ state: string }>(db, user(w.staffA), ok.sql, ok.params);
    expect(r.state).toBe("declined_by_bank");
  });

  it("khai hộ: phải ghi nhận đã liên hệ chủ tài khoản trước khi tiếp nhận", async () => {
    const id = await createDraft(db, w.customerA, w.bankA, { onBehalf: true });
    const s = t(id, "T1", null, {}, randomUUID());
    await as(db, user(w.customerA), s.sql, s.params);
    const p = t(id, "T2");
    await expect(as(db, user(w.staffA), p.sql, p.params)).rejects.toThrow(/owner_contact_required/);
    await as(db, user(w.staffA), "select public.record_case_event($1, 'owner.contacted', 'staff')", [id]);
    const [r] = await as<{ state: string }>(db, user(w.staffA), p.sql, p.params);
    expect(r.state).toBe("accepted_by_bank");
  });

  it("T4 rồi T5 quay về đúng trạng thái trước", async () => {
    const id = await submitted();
    const acc = t(id, "T2");
    await as(db, user(w.staffA), acc.sql, acc.params);
    const ask = t(id, "T4", "Ngân hàng mô phỏng cần bạn bổ sung: ảnh biên lai trước 17:00 ngày 8/12.", { items: "receipt", due: "2026-12-12" });
    await as(db, user(w.staffA), ask.sql, ask.params);
    const back = t(id, "T5");
    const [r] = await as<{ state: string }>(db, user(w.staffA), back.sql, back.params);
    expect(r.state).toBe("accepted_by_bank");
  });

  it("câu cấm bị chặn ở server, kể cả câu nhân viên tự viết", async () => {
    const id = await submitted();
    const acc = t(id, "T2", "Ngân hàng đã phong toả tài khoản nhận.");
    await expect(as(db, user(w.staffA), acc.sql, acc.params)).rejects.toThrow(/banned_phrase/);
  });

  it("khách rút hồ sơ trước khi tiếp nhận (T10)", async () => {
    const id = await submitted();
    const p = t(id, "T10", "Bạn đã rút hồ sơ.");
    const [r] = await as<{ state: string }>(db, user(w.customerA), p.sql, p.params);
    expect(r.state).toBe("closed");
  });
});

describe("nhật ký không sửa được", () => {
  it("chặn update và delete kể cả với quyền quản trị", async () => {
    const id = await submitted();
    await expect(db.query("update public.case_events set event = 'x' where case_id = $1", [id])).rejects.toThrow(/append-only/);
    await expect(db.query("delete from public.case_events where case_id = $1", [id])).rejects.toThrow(/append-only/);
  });
});

describe("chứng cứ", () => {
  it("chỉ nhận JPG, PNG, PDF và tối đa 10 MB", async () => {
    const id = await submitted();
    const ins = "insert into public.evidence (case_id, storage_path, mime_type, size_bytes, uploaded_by) values ($1, $2, $3, $4, $5)";
    await as(db, user(w.customerA), ins, [id, `${id}/a.png`, "image/png", 1000, w.customerA]);
    await expect(as(db, user(w.customerA), ins, [id, `${id}/b.gif`, "image/gif", 1000, w.customerA])).rejects.toThrow(/check/);
    await expect(as(db, user(w.customerA), ins, [id, `${id}/c.pdf`, "application/pdf", 11 * 1024 * 1024, w.customerA])).rejects.toThrow(/check/);
  });
  it("khách khác không tải chứng cứ vào hồ sơ không phải của mình", async () => {
    const id = await submitted();
    const ins = "insert into public.evidence (case_id, storage_path, mime_type, size_bytes, uploaded_by) values ($1, $2, 'image/png', 10, $3)";
    await expect(as(db, user(w.customerB), ins, [id, `${id}/x.png`, w.customerB])).rejects.toThrow(/row-level security/);
  });
});

describe("cấu hình mốc", () => {
  it("có hai quy tắc v1, đều đang chờ xác nhận nghiệp vụ", async () => {
    const rows = await as<{ key: string; business_days: number; confirmation: string }>(db, user(w.staffA),
      "select key, business_days, confirmation from public.deadline_rules where bank_id is null order by key");
    expect(rows).toEqual([
      { key: "police_document", business_days: 3, confirmation: "awaiting_business_confirmation" },
      { key: "stamped_form_01", business_days: 1, confirmation: "awaiting_business_confirmation" },
    ]);
  });
  it("chỉ trưởng nhóm thêm được phiên bản quy tắc cho ngân hàng mình", async () => {
    const ins = `insert into public.deadline_rules (key, version, bank_id, label, business_days, start_event, source_document, source_article, effective_from, confirmation)
                 values ('police_document', 2, $1, 'x', 3, 'case.interbank_request_recorded', 'Sổ tay VNBA 71/QĐ-HHNH', 'Điều 8', '2025-09-30', 'awaiting_business_confirmation')`;
    await expect(as(db, user(w.staffA), ins, [w.bankA])).rejects.toThrow(/row-level security/);
    await as(db, user(w.leadA), ins, [w.bankA]);
    await expect(as(db, user(w.leadA), ins.replace("2, $1", "3, $1"), [w.bankOther])).rejects.toThrow(/row-level security/);
  });
});
