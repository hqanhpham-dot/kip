"use client";
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button, inputCls } from "@/components/ui";
import { hasCardNumber } from "@/domain/sensitive-input";
import { useLang } from "@/components/lang-provider";
import { type Lang, tFor } from "@/lib/i18n";

/** Loại việc khách tự ghi. Câu chữ hiện trên dòng thời gian do DB dựng (migration 019). */
export const SELF_KINDS = [
  { k: "called_bank", label: "I called my bank", note: "Call reference or what they said (optional)", vi: ["Tôi đã gọi ngân hàng", "Mã tham chiếu cuộc gọi hoặc ngân hàng đã nói gì (không bắt buộc)"], needNote: false },
  { k: "reported_police", label: "I reported it to the police", note: "Where, and any reference number (optional)", vi: ["Tôi đã báo công an", "Báo ở đâu, và số tham chiếu nếu có (không bắt buộc)"], needNote: false },
  { k: "bank_reference", label: "My bank gave me a reference", note: "The reference", vi: ["Ngân hàng đã cho tôi mã tham chiếu", "Mã tham chiếu"], needNote: true },
  { k: "note", label: "Add a note", note: "What happened", vi: ["Thêm ghi chú", "Chuyện gì đã xảy ra"], needNote: true },
] as const;
type Kind = (typeof SELF_KINDS)[number]["k"];

export function selfRecordError(message: string | undefined, lang: Lang = "en"): string {
  const t = tFor(lang);
  const retry = t("Could not save. Try again later.", "Chưa lưu được. Hãy thử lại sau.");
  if (!message) return retry;
  if (message.includes("banned_phrase")) return t("This text uses a phrase that is not allowed. Please rewrite it.", "Nội dung có cụm từ không được phép. Hãy viết lại.");
  if (message.includes("card_number")) return t("Remove the card number. Kip never needs it.", "Hãy xóa số thẻ. Kip không bao giờ cần số thẻ.");
  if (message.includes("note_required")) return t("Write the reference or note first.", "Hãy ghi mã tham chiếu hoặc ghi chú trước.");
  if (message.includes("too_many")) return t("This case already has many notes. Contact your bank directly.", "Vụ việc này đã có nhiều ghi chú. Hãy liên hệ trực tiếp với ngân hàng.");
  return retry;
}

/**
 * Khách tự ghi việc mình đã làm, để dòng thời gian vẫn có ích khi ngân hàng không phản hồi trên Kip.
 * Chỉ là ghi chép của khách: không đổi trạng thái hồ sơ, không báo cho ai.
 */
export function SelfRecord({ sb, caseId, onSaved }: { sb: SupabaseClient; caseId: string; onSaved: () => void }) {
  const [kind, setKind] = useState<Kind | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const cur = SELF_KINDS.find((x) => x.k === kind);
  const lang = useLang();
  const t = tFor(lang);

  async function save() {
    if (!cur) return;
    setErr(null);
    if (cur.needNote && !note.trim()) { setErr(selfRecordError("note_required", lang)); return; }
    if (hasCardNumber(note)) { setErr(selfRecordError("card_number", lang)); return; }
    setBusy(true);
    const { error } = await sb.rpc("record_self_action", { p_case: caseId, p_kind: cur.k, p_note: note.trim() || null });
    setBusy(false);
    if (error) { setErr(selfRecordError(error.message, lang)); return; }
    setKind(null); setNote(""); onSaved();
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {SELF_KINDS.map((x) => (
          <button key={x.k} type="button" aria-pressed={kind === x.k} onClick={() => { setKind(kind === x.k ? null : x.k); setErr(null); }}
            className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium ring-1 ${kind === x.k ? "bg-primary-soft text-primary-ink ring-primary-ink" : "bg-surface text-primary-ink ring-line-strong"}`}>{t(x.label, x.vi[0])}</button>
        ))}
      </div>
      {cur && (
        <div className="mt-4">
          <label htmlFor="self-note" className="block text-sm font-medium">{t(cur.note, cur.vi[1])}</label>
          <input id="self-note" maxLength={300} className={`${inputCls()} mt-2`} value={note} onChange={(e) => setNote(e.target.value)} />
          {err && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{err}</p>}
          <Button className="mt-3 w-full" disabled={busy} onClick={save}>{busy ? t("Saving…", "Đang lưu…") : t("Save to my timeline", "Lưu vào dòng thời gian")}</Button>
        </div>
      )}
    </div>
  );
}
