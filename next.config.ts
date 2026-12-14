import type { NextConfig } from "next";
import { buildCsp } from "./src/lib/csp";

// Header bảo mật. CSP chỉ mở Supabase của dự án và Cloudflare Turnstile (xem src/lib/csp.ts).
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: buildCsp({ supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL, dev: process.env.NODE_ENV !== "production" }) },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Đường dẫn cũ (tiếng Việt) chuyển vĩnh viễn sang đường dẫn tiếng Anh, để link đã chia sẻ vẫn mở được.
  async redirects() {
    return [
      { source: "/ho-so/:id/tom-tat", destination: "/case/:id/summary", permanent: true },
      { source: "/ho-so/:id", destination: "/case/:id", permanent: true },
      { source: "/hop-thu", destination: "/inbox", permanent: true },
      { source: "/khai-bao", has: [{ type: "query", key: "mau", value: "1" }], destination: "/report?sample=1", permanent: true },
      { source: "/khai-bao", destination: "/report", permanent: true },
      { source: "/khan", destination: "/urgent", permanent: true },
      { source: "/mo-lai", destination: "/reopen", permanent: true },
      { source: "/nhan-vien/so-lieu", destination: "/staff/metrics", permanent: true },
      { source: "/nhan-vien/cai-dat", destination: "/staff/settings", permanent: true },
      { source: "/nhan-vien/:id", destination: "/staff/:id", permanent: true },
      { source: "/nhan-vien", destination: "/staff", permanent: true },
      { source: "/ve-ban-demo", destination: "/about", permanent: true },
    ];
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
