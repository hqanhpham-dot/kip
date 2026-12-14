/**
 * Content-Security-Policy cho Kip. Thuần (không đọc env trực tiếp) để test được.
 *
 * Nguồn ngoài cần mở, và lý do:
 *  - Supabase (REST, Auth, Storage, Realtime qua WebSocket): gọi dữ liệu và ảnh bằng chứng qua link ký.
 *  - challenges.cloudflare.com: script và khung của Turnstile.
 * script-src vẫn cần 'unsafe-inline': Next.js chèn script khởi động nội tuyến. Muốn bỏ phải dùng nonce qua proxy
 * và dựng trang động mọi lần, trái với cacheComponents đang dùng. Các chỉ thị còn lại vẫn chặn script từ miền lạ,
 * chặn object/embed, chặn đổi <base>, chặn gửi form ra ngoài và chặn nhúng trang vào khung.
 */
export function buildCsp(opts: { supabaseUrl?: string; dev?: boolean }): string {
  let supabase = "https://*.supabase.co";
  let supabaseWs = "wss://*.supabase.co";
  let https = true;
  try {
    if (opts.supabaseUrl) {
      const u = new URL(opts.supabaseUrl);
      supabase = u.origin;
      supabaseWs = `${u.protocol === "https:" ? "wss:" : "ws:"}//${u.host}`;
      https = u.protocol === "https:";
    }
  } catch { /* URL sai: giữ mặc định *.supabase.co */ }
  const turnstile = "https://challenges.cloudflare.com";
  const d: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", turnstile, ...(opts.dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", supabase],
    "font-src": ["'self'"],
    "connect-src": ["'self'", supabase, supabaseWs, turnstile, ...(opts.dev ? ["ws:"] : [])],
    "frame-src": [turnstile],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "media-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const parts = Object.entries(d).map(([k, v]) => `${k} ${v.join(" ")}`);
  // Chỉ nâng http lên https khi backend là https (CI dùng Supabase cục bộ qua http).
  if (https && !opts.dev) parts.push("upgrade-insecure-requests");
  return parts.join("; ");
}
