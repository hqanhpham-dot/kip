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
      setErr("Could not reset. Check your connection and try again.");
      setBusy(false);
    }
  }

  if (!ask) return <Button variant="secondary" onClick={() => setAsk(true)}>Reset the demo</Button>;
  return (
    <div role="group" aria-labelledby="reset-q" className="rounded-2xl bg-surface p-5 ring-1 ring-line-strong">
      <p id="reset-q" className="font-medium">Start over from scratch?</p>
      <p className="mt-1 text-sm text-ink-body">Cases you created in the demo will no longer open from this device. You will get a new simulated bank with 5 sample cases.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={reset} disabled={busy}>{busy ? "Resetting…" : "Reset"}</Button>
        <Button variant="secondary" onClick={() => setAsk(false)} disabled={busy}>Cancel</Button>
      </div>
      {err && <p role="alert" className="mt-3 text-sm font-medium text-danger-ink">{err}</p>}
    </div>
  );
}
