"use client";
import { useState } from "react";
import { Button } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/browser";

/**
 * Đặt lại demo: thoát phiên ẩn danh hiện tại và xoá nháp trên máy.
 * Lần mở trang tiếp theo tạo phiên mới với ngân hàng mô phỏng và 5 hồ sơ mẫu mới.
 * Dữ liệu của phiên cũ không mở lại được từ máy này và bị xoá theo lịch 30 ngày.
 */
export function ResetDemo() {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function reset() {
    setBusy(true);
    setErr(null);
    try {
      const { error } = await supabaseBrowser().auth.signOut({ scope: "local" });
      if (error) throw error;
      for (const k of Object.keys(localStorage)) if (k.startsWith("kip.")) localStorage.removeItem(k);
      sessionStorage.setItem("kip-da-dat-lai", "1");
      // Tải lại cả trang (không dùng router) để bỏ phiên đã nhớ trong bộ nhớ và tạo phiên mới.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    } catch {
      setErr("Chưa đặt lại được. Kiểm tra mạng rồi thử lại.");
      setBusy(false);
    }
  }

  if (!ask) return <Button variant="secondary" onClick={() => setAsk(true)}>Đặt lại bản demo</Button>;
  return (
    <div role="group" aria-labelledby="reset-q" className="rounded-2xl bg-surface p-5 ring-1 ring-line-strong">
      <p id="reset-q" className="font-medium">Bắt đầu lại từ đầu?</p>
      <p className="mt-1 text-sm text-ink-body">Các hồ sơ bạn đã tạo trong demo sẽ không mở lại được từ máy này. Bạn sẽ có một ngân hàng mô phỏng mới với 5 hồ sơ mẫu.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={reset} disabled={busy}>{busy ? "Đang đặt lại…" : "Đặt lại"}</Button>
        <Button variant="secondary" onClick={() => setAsk(false)} disabled={busy}>Thôi</Button>
      </div>
      {err && <p role="alert" className="mt-3 text-sm font-medium text-danger-ink">{err}</p>}
    </div>
  );
}
