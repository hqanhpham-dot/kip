"use client";
import { useCallback, useEffect, useState } from "react";
import { getDemoSession } from "@/lib/demo-session";
import type { EvidenceRow } from "@/lib/case-types";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" };
const MAX = 10 * 1024 * 1024;
const MAX_FILES = 5;

export function validateEvidence(file: { type: string; size: number }, count: number): string | null {
  if (count >= MAX_FILES) return "Mỗi hồ sơ tải tối đa 5 tệp.";
  if (!TYPES[file.type]) return "Chỉ nhận ảnh JPG, PNG hoặc tệp PDF.";
  if (file.size > MAX) return "Tệp lớn hơn 10 MB. Hãy chụp lại hoặc giảm kích thước.";
  return null;
}

/** Ảnh và tệp trong bucket riêng tư; xem qua link ký hết hạn sau 10 phút. */
export function EvidenceList({ caseId, refreshKey = 0 }: { caseId: string; refreshKey?: number }) {
  const [items, setItems] = useState<(EvidenceRow & { url?: string })[]>([]);
  useEffect(() => {
    let alive = true;
    (async () => {
      const { sb } = await getDemoSession();
      const { data } = await sb.from("evidence").select("*").eq("case_id", caseId).order("created_at");
      const rows = (data as EvidenceRow[]) ?? [];
      const signed = await Promise.all(rows.map(async (r) => {
        const s = await sb.storage.from("evidence").createSignedUrl(r.storage_path, 600);
        return { ...r, url: s.data?.signedUrl };
      }));
      if (alive) setItems(signed);
    })();
    return () => { alive = false; };
  }, [caseId, refreshKey]);
  if (!items.length) return <p className="mt-2 text-sm text-ink-muted">Chưa có tệp nào.</p>;
  return (
    <ul className="mt-3 flex flex-wrap gap-3">
      {items.map((r) => (
        <li key={r.id}>
          <a href={r.url} target="_blank" rel="noreferrer" className="flex h-20 w-24 flex-col items-center justify-center gap-1 rounded-md bg-sunk text-xs text-ink-body ring-1 ring-line">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              {r.mime_type === "application/pdf" ? <path d="M6 2h9l5 5v15H6zM14 2v6h6" /> : <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 17l-5-5-9 8" /></>}
            </svg>
            {(r.size_bytes / 1024).toFixed(0)} KB
          </a>
        </li>
      ))}
    </ul>
  );
}

export function EvidenceUpload({ caseId }: { caseId: string }) {
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(0);

  const onFile = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setErr(null);
    const { sb, userId } = await getDemoSession();
    const { count } = await sb.from("evidence").select("id", { count: "exact", head: true }).eq("case_id", caseId);
    const v = validateEvidence(file, count ?? 0);
    if (v) { setErr(v); return; }
    setBusy(true);
    try {
      const path = `${caseId}/${crypto.randomUUID()}.${TYPES[file.type]}`;
      const up = await sb.storage.from("evidence").upload(path, file, { contentType: file.type, upsert: false });
      if (up.error) throw up.error;
      const ins = await sb.from("evidence").insert({ case_id: caseId, storage_path: path, mime_type: file.type, size_bytes: file.size, uploaded_by: userId });
      if (ins.error) throw ins.error;
      setKey((k) => k + 1);
    } catch {
      setErr("Chưa tải được tệp. Thử lại sau.");
    } finally { setBusy(false); }
  }, [caseId]);

  return (
    <div>
      <EvidenceList caseId={caseId} refreshKey={key} />
      <label className="mt-3 inline-flex min-h-12 cursor-pointer items-center rounded-lg border border-line-strong bg-surface px-5 font-semibold">
        {busy ? "Đang tải…" : "+ Thêm ảnh hoặc PDF"}
        <input type="file" accept="image/jpeg,image/png,application/pdf" className="sr-only" disabled={busy} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      <p className="mt-2 text-sm text-ink-muted">JPG, PNG hoặc PDF, tối đa 10 MB, 5 tệp. Đừng tải ảnh giấy tờ tuỳ thân hay ảnh khuôn mặt.</p>
      {err && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{err}</p>}
    </div>
  );
}
