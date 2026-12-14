import { describe, expect, it } from "vitest";
import { buildCsp } from "./csp";

const dir = (csp: string, name: string) => csp.split("; ").find((p) => p.startsWith(`${name} `)) ?? "";

describe("CSP", () => {
  const prod = buildCsp({ supabaseUrl: "https://abc.supabase.co" });
  it("chỉ mở Supabase của dự án và Turnstile", () => {
    expect(dir(prod, "connect-src")).toBe("connect-src 'self' https://abc.supabase.co wss://abc.supabase.co https://challenges.cloudflare.com");
    expect(dir(prod, "script-src")).toBe("script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com");
    expect(dir(prod, "frame-src")).toBe("frame-src https://challenges.cloudflare.com");
    expect(dir(prod, "img-src")).toContain("https://abc.supabase.co");
  });
  it("chặn nhúng khung, object, base, form ra ngoài; không có unsafe-eval ở production", () => {
    for (const x of ["frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "upgrade-insecure-requests"]) expect(prod).toContain(x);
    expect(prod).not.toContain("unsafe-eval");
  });
  it("Supabase cục bộ qua http: dùng ws và không nâng lên https", () => {
    const local = buildCsp({ supabaseUrl: "http://127.0.0.1:54321" });
    expect(dir(local, "connect-src")).toContain("http://127.0.0.1:54321 ws://127.0.0.1:54321");
    expect(local).not.toContain("upgrade-insecure-requests");
  });
  it("thiếu hoặc sai URL thì chỉ mở *.supabase.co", () => {
    expect(dir(buildCsp({}), "connect-src")).toContain("https://*.supabase.co wss://*.supabase.co");
    expect(dir(buildCsp({ supabaseUrl: "không phải url" }), "connect-src")).toContain("https://*.supabase.co");
  });
  it("dev mở unsafe-eval cho công cụ phát triển", () => {
    expect(dir(buildCsp({ dev: true }), "script-src")).toContain("'unsafe-eval'");
  });
});
