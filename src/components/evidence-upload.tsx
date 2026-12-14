"use client";
import { useCallback, useEffect, useState } from "react";
import { getDemoSession } from "@/lib/demo-session";
import { EVIDENCE_KINDS, REVIEW_LABEL, type EvidenceRow, type ReviewStatus } from "@/lib/case-types";

const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" };
const MAX = 10 * 1024 * 1024;
const MAX_FILES = 5;

export function validateEvidence(file: { type: string; size: number }, count: number): string | null {
  if (count >= MAX_FILES) return "Each case can hold up to 5 files.";
  if (!TYPES[file.type]) return "Only JPG, PNG or PDF files are accepted.";
  if (file.size > MAX) return "The file is larger than 10 MB. Retake the photo or make it smaller.";
  return null;
}

/** Đầu tệp phải khớp loại khai báo (JPEG FF D8 FF, PNG 89 50 4E 47, PDF %PDF). Không thay kiểm tra ở server. */
export function magicMatches(type: string, head: Uint8Array): boolean {
  const starts = (sig: number[]) => sig.every((b, i) => head[i] === b);
  if (type === "image/jpeg") return starts([0xff, 0xd8, 0xff]);
  if (type === "image/png") return starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (type === "application/pdf") return starts([0x25, 0x50, 0x44, 0x46]);
  return false;
}

/** Tải một tệp lên kho riêng và ghi dòng bằng chứng. Trả về câu lỗi cho khách, hoặc null khi xong. */
export async function uploadEvidence(caseId: string, file: File, kind: string, messageId: number | null = null): Promise<string | null> {
  const { sb, userId } = await getDemoSession();
  const { count } = await sb.from("evidence").select("id", { count: "exact", head: true }).eq("case_id", caseId);
  const v = validateEvidence(file, count ?? 0);
  if (v) return v;
  if (!magicMatches(file.type, new Uint8Array(await file.slice(0, 8).arrayBuffer()))) return "This file is not a real JPG, PNG or PDF.";
  const path = `${caseId}/${crypto.randomUUID()}.${TYPES[file.type]}`;
  const up = await sb.storage.from("evidence").upload(path, file, { contentType: file.type, upsert: false });
  if (up.error) return /row-level security|403|Unauthorized/i.test(up.error.message) ? "The case already has 5 files, or more cannot be added now." : "Could not upload the file. Try again later.";
  const ins = await sb.from("evidence").insert({ case_id: caseId, storage_path: path, mime_type: file.type, size_bytes: file.size, uploaded_by: userId, kind, message_id: messageId });
  if (ins.error) { await sb.storage.from("evidence").remove([path]); return "Could not upload the file. Try again later."; }
  return null;
}

type Item = EvidenceRow & { url?: string };

async function loadItems(caseId: string): Promise<Item[]> {
  const { sb } = await getDemoSession();
  const { data } = await sb.from("evidence").select("*").eq("case_id", caseId).order("created_at");
  const rows = (data as EvidenceRow[]) ?? [];
  return Promise.all(rows.map(async (r) => {
    const s = await sb.storage.from("evidence").createSignedUrl(r.storage_path, 600);
    return { ...r, url: s.data?.signedUrl };
  }));
}

const FileIcon = ({ pdf }: { pdf: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="flex-none text-ink-muted">
    {pdf ? <path d="M6 2h9l5 5v15H6zM14 2v6h6" /> : <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="M21 17l-5-5-9 8" /></>}
  </svg>
);

/** Phía khách: tải tệp kèm loại, thấy ngân hàng đã xem hay chưa, xoá tệp nhầm khi ngân hàng chưa tiếp nhận. */
export function EvidenceUpload({ caseId, canDelete = false }: { caseId: string; canDelete?: boolean }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [kind, setKind] = useState("transaction_screenshot");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(0);

  useEffect(() => {
    let alive = true;
    loadItems(caseId).then((r) => { if (alive) setItems(r); });
    return () => { alive = false; };
  }, [caseId, key]);

  const onFile = useCallback(async (file: File | undefined) => {
    if (!file) return;
    setErr(null); setBusy(true);
    try {
      const e = await uploadEvidence(caseId, file, kind);
      if (e) setErr(e); else setKey((k) => k + 1);
    } catch {
      setErr("Could not upload the file. Try again later.");
    } finally { setBusy(false); }
  }, [caseId, kind]);

  async function remove(it: Item) {
    setErr(null); setBusy(true);
    try {
      const { sb } = await getDemoSession();
      const { data, error } = await sb.rpc("delete_own_evidence", { p_evidence: it.id });
      if (error) throw error;
      await sb.storage.from("evidence").remove([data as string]);
      setKey((k) => k + 1);
    } catch (e) {
      setErr((e as { message?: string }).message?.includes("evidence_locked")
        ? "The bank has reviewed this file or accepted the case, so you cannot delete it here. Message the bank below to ask for it to be removed."
        : "Could not delete. Try again later.");
    } finally { setBusy(false); }
  }

  return (
    <div>
      {items === null ? <p className="mt-2 text-sm text-ink-muted">Loading files…</p> : items.length === 0 ? (
        <p className="mt-2 text-sm text-ink-muted">No files yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-container overflow-hidden rounded-[20px] bg-surface px-4 [.staff_&]:rounded-[6px] [.staff_&]:bg-surface [.staff_&]:px-0 [.staff_&]:divide-line">
          {items.map((r) => (
            <li key={r.id} className="flex min-h-14 items-center gap-3 py-2">
              <FileIcon pdf={r.mime_type === "application/pdf"} />
              <a href={r.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{EVIDENCE_KINDS[r.kind] ?? "File"}</span>
                <span className="block text-xs text-ink-muted">{(r.size_bytes / 1024).toFixed(0)} KB · {r.review_status === "unreviewed" ? "Not yet reviewed by the bank" : "Reviewed by the bank"}</span>
              </a>
              {canDelete && r.review_status === "unreviewed" && (
                <button type="button" disabled={busy} onClick={() => remove(r)} className="min-h-11 px-2 text-sm font-medium text-danger-ink">Delete</button>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label htmlFor="evkind" className="sr-only">Evidence type</label>
        <select id="evkind" value={kind} onChange={(e) => setKind(e.target.value)} className="min-h-12 rounded-full bg-surface px-4 [.staff_&]:rounded-[6px] text-[15px] ring-1 ring-line-strong">
          {Object.entries(EVIDENCE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="inline-flex min-h-12 cursor-pointer items-center rounded-full bg-container-high px-5 font-medium text-primary-ink [.staff_&]:rounded-[6px]">
          {busy ? "Working…" : "+ Add file"}
          <input type="file" accept="image/jpeg,image/png,application/pdf" className="sr-only" disabled={busy} onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
      </div>
      <p className="mt-2 text-sm text-ink-muted">JPG, PNG or PDF, up to 10 MB each, 5 files. Do not upload ID documents or photos of your face.</p>
      {err && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{err}</p>}
    </div>
  );
}

/** Phía nhân viên: xem tệp, đặt trạng thái xem xét. Không dùng chữ "đã xác minh". */
export function EvidenceReview({ caseId }: { caseId: string }) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [key, setKey] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadItems(caseId).then((r) => { if (alive) setItems(r); });
    return () => { alive = false; };
  }, [caseId, key]);

  async function setStatus(id: string, status: ReviewStatus) {
    setErr(null);
    const { sb } = await getDemoSession();
    const { error } = await sb.rpc("review_evidence", { p_evidence: id, p_status: status });
    if (error) setErr("Could not save the review status. Try again later."); else setKey((k) => k + 1);
  }

  if (items === null) return <p className="mt-2 text-sm text-ink-muted">Loading…</p>;
  if (!items.length) return <p className="mt-2 text-sm text-ink-muted">The customer has not uploaded any files.</p>;
  return (
    <>
      <table className="mt-2 w-full text-left text-[13px]">
        <thead className="text-[11px] uppercase tracking-wide text-ink-muted">
          <tr className="border-b border-line"><th className="py-1.5 pr-2 font-semibold">File</th><th className="py-1.5 pr-2 font-semibold">Uploaded</th><th className="py-1.5 font-semibold">Review</th></tr>
        </thead>
        <tbody>
          {items.map((r) => (
            <tr key={r.id} className="border-b border-line">
              <td className="py-2 pr-2"><a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 font-medium text-primary-ink underline-offset-2 hover:underline"><FileIcon pdf={r.mime_type === "application/pdf"} />{EVIDENCE_KINDS[r.kind] ?? "File"}</a></td>
              <td className="whitespace-nowrap py-2 pr-2 tabular-nums text-ink-body">{new Date(r.created_at).toLocaleString("en-GB", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}</td>
              <td className="py-2">
                <label className="sr-only" htmlFor={`rv${r.id}`}>Review status</label>
                <select id={`rv${r.id}`} value={r.review_status} onChange={(e) => setStatus(r.id, e.target.value as ReviewStatus)}
                  className={`min-h-9 rounded-[6px] px-2 text-[13px] ring-1 ${r.review_status === "usable" ? "bg-primary-soft ring-primary-ink" : r.review_status === "unreviewed" ? "bg-surface ring-line-strong" : "bg-caution-soft ring-caution"}`}>
                  {Object.entries(REVIEW_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {err && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{err}</p>}
    </>
  );
}
