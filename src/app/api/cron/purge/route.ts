import { createHash, timingSafeEqual } from "node:crypto";
import { purgeDemoData } from "@/lib/purge";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Vercel Cron gọi hằng ngày (vercel.json) với header Authorization: Bearer <CRON_SECRET>.
 * Không trả về id hay nội dung hồ sơ, chỉ số đếm.
 */
/** So khoá theo thời gian cố định (băm trước để hai bên luôn cùng độ dài). */
function sameSecret(given: string, expected: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !process.env.SUPABASE_SECRET_KEY) {
    return Response.json({ ok: false, error: "not_configured" }, { status: 503 });
  }
  if (!sameSecret(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return Response.json({ ok: false }, { status: 401 });
  }
  try {
    const report = await purgeDemoData(supabaseAdmin());
    return Response.json({ ok: report.failed === 0, ...report });
  } catch {
    return Response.json({ ok: false, error: "purge_failed" }, { status: 500 });
  }
}
