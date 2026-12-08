"use client";
import { useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase/browser";

/**
 * Phiên demo: đăng nhập ẩn danh (không email, không mật khẩu), rồi tạo
 * ngân hàng mô phỏng riêng cho người xem này (public.start_demo).
 */
export interface DemoSession {
  sb: SupabaseClient;
  userId: string;
  bankId: string;
}

let cached: Promise<DemoSession> | null = null;

export function getDemoSession(): Promise<DemoSession> {
  if (cached) return cached;
  cached = (async () => {
    const sb = supabaseBrowser();
    let { data: { user } } = await sb.auth.getUser();
    if (!user) {
      const { data, error } = await sb.auth.signInAnonymously();
      if (error || !data.user) throw new Error(error?.message ?? "Không tạo được phiên demo");
      user = data.user;
    }
    const { data: bankId, error } = await sb.rpc("start_demo");
    if (error) throw new Error(error.message);
    return { sb, userId: user.id, bankId: bankId as string };
  })();
  cached.catch(() => { cached = null; });
  return cached;
}

export function useDemoSession() {
  const [session, setSession] = useState<DemoSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    getDemoSession().then((s) => alive && setSession(s)).catch((e: Error) => alive && setError(e.message));
    return () => { alive = false; };
  }, []);
  return { session, error };
}
