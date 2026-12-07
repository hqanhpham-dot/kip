import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";

/** Client theo phiên người dùng: mọi truy vấn chịu RLS. Dùng mặc định. */
export async function supabaseServer() {
  const env = publicEnv();
  const store = await cookies();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Gọi từ Server Component: không ghi được cookie, proxy sẽ làm mới phiên.
        }
      },
    },
  });
}

/**
 * Client quản trị: BỎ QUA RLS. Chỉ dùng cho việc hệ thống (tạo lại dữ liệu demo,
 * job xoá sau 30 ngày). Khoá bí mật chỉ đọc ở server; `server-only` làm build
 * lỗi nếu file này bị import vào code chạy trên trình duyệt.
 */
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("Thiếu SUPABASE_SECRET_KEY (chỉ đặt ở server)");
  return createClient(publicEnv().NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false } });
}
