"use client";
/**
 * Captcha Cloudflare Turnstile cho lần tạo phiên demo đầu tiên (chặn bot tạo hàng loạt
 * phiên ẩn danh). Chỉ bật khi có NEXT_PUBLIC_TURNSTILE_SITE_KEY (khoá công khai).
 * Khoá bí mật nằm trong Supabase (Authentication → Attack Protection), không nằm trong app.
 */
type Turnstile = {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  remove(id: string): void;
};
declare global { interface Window { turnstile?: Turnstile } }

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

let script: Promise<Turnstile> | null = null;
function loadScript(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  script ??= new Promise<Turnstile>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("captcha_load")));
    s.onerror = () => { script = null; reject(new Error("captcha_load")); };
    document.head.appendChild(s);
  });
  return script;
}

/** Hiện ô kiểm tra ở góc dưới màn hình; thường tự qua, đôi khi cần bấm một lần. */
export async function getCaptchaToken(): Promise<string> {
  const ts = await loadScript();
  const box = document.createElement("div");
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Check that you are not a bot");
  box.className = "fixed inset-x-0 bottom-0 z-50 border-t border-line bg-surface px-4 py-3 shadow-lg";
  const label = document.createElement("p");
  label.className = "mb-2 text-sm text-ink-body";
  label.textContent = "Quick check to open the demo (stops bots from creating sessions).";
  const slot = document.createElement("div");
  box.append(label, slot);
  document.body.appendChild(box);
  try {
    return await new Promise<string>((resolve, reject) => {
      ts.render(slot, {
        sitekey: TURNSTILE_SITE_KEY,
        language: "vi",
        appearance: "interaction-only",
        callback: (token: string) => resolve(token),
        "error-callback": () => reject(new Error("captcha_failed")),
        "expired-callback": () => reject(new Error("captcha_expired")),
      });
    });
  } finally {
    box.remove();
  }
}
