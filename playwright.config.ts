import { defineConfig, devices } from "@playwright/test";

/**
 * Hành trình khách và nhân viên, chạy trên Supabase cục bộ (supabase start) và bản build của app.
 * KIP_E2E_URL: địa chỉ app đang chạy (mặc định http://127.0.0.1:3100).
 */
export default defineConfig({
  testDir: "e2e",
  testMatch: "**/*.e2e.ts",
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: process.env.KIP_E2E_URL ?? "http://127.0.0.1:3100", trace: "off", locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh" },
  projects: [
    { name: "mobile-390", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "desktop-1280", use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 900 } } },
  ],
});
