import { describe, expect, it } from "vitest";
import { parseStored, sampleDraft, toStored } from "./draft";

const NOW = Date.UTC(2026, 11, 12, 10, 0, 0);
const H = 60 * 60 * 1000;

describe("nháp trên máy", () => {
  it("không ghi tên, email, chủ tài khoản, quan hệ, cam kết xuống máy", () => {
    const stored = toStored({ ...sampleDraft(), ownerName: "Mẹ", relation: "con" }, NOW);
    for (const k of ["contactName", "email", "ownerName", "relation", "commitment"]) expect(stored).not.toHaveProperty(k);
    expect(JSON.stringify(stored)).not.toContain("example.invalid");
    expect(stored.updatedAt).toBe(NOW);
  });

  it("đọc lại nháp còn hạn, bỏ trường cá nhân dù bản cũ có lưu", () => {
    const old = JSON.stringify({ ...sampleDraft(), updatedAt: NOW - 2 * H });
    const { draft, discard } = parseStored(old, NOW);
    expect(discard).toBe(false);
    expect(draft?.txs[0].senderLast4).toBe("4821");
    expect(draft?.email).toBe("");
    expect(draft?.contactName).toBe("");
  });

  it("xoá nháp quá 24 giờ", () => {
    expect(parseStored(JSON.stringify(toStored(sampleDraft(), NOW - 25 * H)), NOW)).toEqual({ draft: null, discard: true });
  });

  it.each([
    ["thiếu mốc lưu", { ...sampleDraft(), updatedAt: undefined }],
    ["mốc lưu không phải số", { ...sampleDraft(), updatedAt: "hôm qua" }],
    ["mốc lưu ở tương lai", { ...sampleDraft(), updatedAt: NOW + 2 * H }],
    ["thiếu giao dịch", { updatedAt: NOW }],
  ])("xoá nháp sai cấu trúc: %s", (_, v) => {
    expect(parseStored(JSON.stringify(v), NOW)).toEqual({ draft: null, discard: true });
  });

  it("xoá nháp hỏng JSON; không có nháp thì không làm gì", () => {
    expect(parseStored("{hỏng", NOW)).toEqual({ draft: null, discard: true });
    expect(parseStored(null, NOW)).toEqual({ draft: null, discard: false });
  });
});
