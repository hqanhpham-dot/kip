import { describe, expect, it } from "vitest";
import { magicMatches, validateEvidence } from "./evidence-upload";

const b = (...x: number[]) => new Uint8Array(x);

describe("kiểm tệp bằng chứng", () => {
  it("nhận đầu tệp đúng loại", () => {
    expect(magicMatches("image/jpeg", b(0xff, 0xd8, 0xff, 0xe0))).toBe(true);
    expect(magicMatches("image/png", b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe(true);
    expect(magicMatches("application/pdf", b(0x25, 0x50, 0x44, 0x46, 0x2d))).toBe(true);
  });
  it("từ chối tệp đổi đuôi hoặc loại lạ", () => {
    expect(magicMatches("image/png", b(0x3c, 0x73, 0x76, 0x67))).toBe(false); // <svg
    expect(magicMatches("application/pdf", b(0x3c, 0x68, 0x74, 0x6d))).toBe(false); // <htm
    expect(magicMatches("text/html", b(0x25, 0x50, 0x44, 0x46))).toBe(false);
  });
  it("giữ giới hạn loại, cỡ và số tệp", () => {
    expect(validateEvidence({ type: "image/svg+xml", size: 10 }, 0)).toMatch(/JPG, PNG/);
    expect(validateEvidence({ type: "image/png", size: 11 * 1024 * 1024 }, 0)).toMatch(/10 MB/);
    expect(validateEvidence({ type: "image/png", size: 10 }, 5)).toMatch(/tối đa 5/);
    expect(validateEvidence({ type: "image/png", size: 10 }, 4)).toBeNull();
  });
});
