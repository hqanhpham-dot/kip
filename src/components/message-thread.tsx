"use client";
import { useCallback, useEffect, useState } from "react";
import { getDemoSession } from "@/lib/demo-session";
import { EVIDENCE_KINDS, type EvidenceRow, type MessageRow } from "@/lib/case-types";
import { findBannedPhrases } from "@/domain/banned-phrases";
import { findOtpLike, hasCardNumber } from "@/domain/sensitive-input";
import { formatDateTime } from "@/lib/format";
import { uploadEvidence } from "./evidence-upload";

type Attach = EvidenceRow & { url?: string };

export function messageError(m: string): string {
  if (m.includes("banned_phrase")) return "Tin có cụm từ không được dùng với khách. Hãy viết lại.";
  if (m.includes("card_number")) return "Tin có dãy số giống số thẻ đầy đủ. Kịp không nhận số thẻ, hãy xoá đi (chỉ cần 4 số cuối).";
  if (m.includes("case_not_open")) return "Hồ sơ đã đóng, không nhắn thêm được.";
  return "Chưa gửi được. Thử lại sau.";
}

/**
 * Một luồng tin cho mỗi hồ sơ, giữa khách và nhân viên ngân hàng của hồ sơ đó.
 * Tin không sửa, không xoá. Tin gửi khách bị kiểm câu cấm ở cả trình duyệt và server.
 */
export function MessageThread({ caseId, viewer, canPost, accepted, itemLabel, refreshKey = 0, onPosted }: {
  caseId: string;
  viewer: "customer" | "staff";
  canPost: boolean;
  accepted: boolean;
  itemLabel?: (requestEventId: number, index: number) => string | undefined;
  refreshKey?: number;
  onPosted?: () => void;
}) {
  const [msgs, setMsgs] = useState<MessageRow[] | null>(null);
  const [files, setFiles] = useState<Attach[]>([]);
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [kind, setKind] = useState("other");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [key, setKey] = useState(0);

  const load = useCallback(async () => {
    const { sb } = await getDemoSession();
    const [m, e] = await Promise.all([
      sb.from("case_messages").select("*").eq("case_id", caseId).order("id"),
      sb.from("evidence").select("*").eq("case_id", caseId).not("message_id", "is", null),
    ]);
    const ev = (e.data as EvidenceRow[]) ?? [];
    const withUrl = await Promise.all(ev.map(async (r) => ({ ...r, url: (await sb.storage.from("evidence").createSignedUrl(r.storage_path, 600)).data?.signedUrl })));
    return { m: (m.data as MessageRow[]) ?? [], f: withUrl };
  }, [caseId]);

  useEffect(() => {
    let alive = true;
    load().then(({ m, f }) => { if (alive) { setMsgs(m); setFiles(f); } });
    return () => { alive = false; };
  }, [load, key, refreshKey]);

  const banned = viewer === "staff" ? findBannedPhrases(text, { accepted }) : [];
  const card = hasCardNumber(text);
  const otp = viewer === "customer" && findOtpLike(text).length > 0;

  async function send() {
    if (!text.trim() && !file) return;
    if (banned.length) { setErr(`Có cụm từ không được dùng: “${banned[0].match}”. ${banned[0].why}`); return; }
    if (card) { setErr(messageError("card_number")); return; }
    setBusy(true); setErr(null);
    try {
      const { sb } = await getDemoSession();
      const body = text.trim() || "Đã đính kèm một tệp.";
      const { data, error } = await sb.rpc("post_case_message", { p_case: caseId, p_body: body, p_as: viewer, p_request: null, p_item: null });
      if (error) { setErr(messageError(error.message)); return; }
      if (file) {
        const e = await uploadEvidence(caseId, file, kind, data as number);
        if (e) setErr(`Tin đã gửi, nhưng tệp chưa tải được: ${e}`);
      }
      setText(""); setFile(null); setKey((k) => k + 1); onPosted?.();
    } finally { setBusy(false); }
  }

  const me = viewer === "customer" ? "customer" : "bank_staff";
  const who = (m: MessageRow) => m.author_kind === me ? "Bạn" : m.author_kind === "customer" ? "Khách" : "Ngân hàng A (mô phỏng)";

  return (
    <div>
      {msgs === null ? <p className="mt-2 text-sm text-ink-muted">Đang tải tin nhắn…</p> : msgs.length === 0 ? (
        <p className="mt-2 text-sm text-ink-muted">Chưa có tin nào.</p>
      ) : (
        <ol className="mt-3 space-y-3">
          {msgs.map((m) => {
            const mine = m.author_kind === me;
            const label = m.request_event_id != null && m.item_index != null ? itemLabel?.(m.request_event_id, m.item_index) : undefined;
            const att = files.filter((f) => f.message_id === m.id);
            return (
              <li key={m.id} className={`max-w-[85%] rounded-[20px] px-4 py-3 [.staff_&]:rounded-[6px] text-[15px] leading-relaxed ${mine ? "ml-auto bg-primary-soft" : "bg-surface [.staff_&]:bg-container"}`}>
                <p className="text-xs text-ink-muted"><b className="font-semibold text-ink-body">{who(m)}</b> · <span className="tabular-nums">{formatDateTime(m.created_at)}</span></p>
                {label && <p className="mt-1 text-xs font-semibold text-ink-body">Trả lời mục: {label}</p>}
                <p className="mt-1 whitespace-pre-wrap break-words">{m.body}</p>
                {att.map((a) => (
                  <a key={a.id} href={a.url} target="_blank" rel="noreferrer" className="mt-2 flex min-h-11 items-center gap-2 text-sm font-medium text-primary-ink underline underline-offset-2">
                    Tệp đính kèm: {EVIDENCE_KINDS[a.kind] ?? "Tệp"}
                  </a>
                ))}
              </li>
            );
          })}
        </ol>
      )}
      {canPost && (
        <div className="mt-4">
          <label htmlFor={`msg-${viewer}`} className="text-sm font-semibold">{viewer === "staff" ? "Nhắn khách" : "Nhắn ngân hàng"}</label>
          {viewer === "staff" && <p className="text-xs text-ink-muted">Khách đọc được tin này. Ghi chú chỉ cho nhân viên thì dùng ô ghi chú nội bộ.</p>}
          <textarea id={`msg-${viewer}`} rows={3} maxLength={2000} className="mt-2 w-full rounded-2xl bg-surface px-4 [.staff_&]:rounded-[6px] py-3 text-[15px] ring-1 ring-line-strong focus:outline-none focus:ring-2 focus:ring-primary-ink"
            value={text} onChange={(e) => setText(e.target.value)} />
          {banned.length > 0 && <p className="mt-1 text-sm font-medium text-danger-ink">Có cụm từ không được dùng: &ldquo;{banned[0].match}&rdquo;</p>}
          {card && <p className="mt-1 text-sm font-medium text-danger-ink">Có dãy số giống số thẻ đầy đủ. Hãy xoá đi.</p>}
          {otp && !card && <p className="mt-1 text-sm font-medium text-caution-ink">Có dãy số giống mã OTP. Ngân hàng và Kịp không bao giờ hỏi OTP. Nếu đó là OTP, hãy xoá đi.</p>}
          {viewer === "customer" && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <label htmlFor={`msgkind-${viewer}`} className="sr-only">Loại tệp đính kèm</label>
              <select id={`msgkind-${viewer}`} value={kind} onChange={(e) => setKind(e.target.value)} className="min-h-11 rounded-full bg-surface px-4 [.staff_&]:rounded-[6px] text-sm ring-1 ring-line-strong">
                {Object.entries(EVIDENCE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-container-high px-4 text-sm font-medium text-primary-ink [.staff_&]:rounded-[6px]">
                {file ? file.name : "+ Đính kèm tệp"}
                <input type="file" accept="image/jpeg,image/png,application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
              {file && <button type="button" className="min-h-11 px-2 text-sm text-ink-muted" onClick={() => setFile(null)}>Bỏ tệp</button>}
            </div>
          )}
          {err && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{err}</p>}
          <button type="button" disabled={busy || (!text.trim() && !file) || banned.length > 0 || card} onClick={send}
            className="mt-3 inline-flex min-h-12 items-center justify-center rounded-full bg-primary px-6 font-medium [.staff_&]:rounded-[6px] text-on-primary hover:bg-primary-hover disabled:bg-sunk disabled:text-ink-faint">
            {busy ? "Đang gửi…" : "Gửi tin"}
          </button>
        </div>
      )}
    </div>
  );
}
