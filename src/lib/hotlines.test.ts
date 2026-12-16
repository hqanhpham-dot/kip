import { describe, expect, it } from "vitest";
import { HOTLINES } from "./hotlines";

describe("hotlines", () => {
  it("each number dials what it shows and has an official https source", () => {
    for (const h of HOTLINES) {
      expect(h.display.replace(/\s/g, "")).toBe(h.tel);
      expect(h.tel).toMatch(/^1[89]00\d{4,6}$/);
      expect(h.source).toMatch(/^https:\/\//);
    }
  });
  it("lists each bank once", () => {
    expect(new Set(HOTLINES.map((h) => h.bank)).size).toBe(HOTLINES.length);
  });
});
