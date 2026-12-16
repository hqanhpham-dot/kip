"use client";
import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Button, inputCls } from "@/components/ui";
import { hasCardNumber } from "@/domain/sensitive-input";

/** Loại việc khách tự ghi. Câu chữ hiện trên dòng thời gian do DB dựng (migration 019). */
export const SELF_KINDS = [
  { k: "called_bank", label: "I called my bank", note: "Call reference or what they said (optional)", needNote: false },
  { k: "reported_police", label: "I reported it to the police", note: "Where, and any reference number (optional)", needNote: false },
  { k: "bank_reference", label: "My bank gave me a reference", note: "The reference", needNote: true },
  { k: "note", label: "Add a note", note: "What happened", needNote: true },
] as const;
type Kind = (typeof SELF_KINDS)[number]["k"];

export function selfRecordError(message: string | undefined): string {
  if (!message) return "Could not save. Try again later.";
  if (message.includes("banned_phrase")) return "This text uses a phrase that is not allowed. Please rewrite it.";
  if (message.includes("card_number")) return "Remove the card number. Kip never needs it.";
  if (message.includes("note_required")) return "Write the reference or note first.";
  if (message.includes("too_many")) return "This case already has many notes. Contact your bank directly.";
  return "Could not save. Try again later.";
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

  async function save() {
    if (!cur) return;
    setErr(null);
    if (cur.needNote && !note.trim()) { setErr("Write the reference or note first."); return; }
    if (hasCardNumber(note)) { setErr("Remove the card number. Kip never needs it."); return; }
    setBusy(true);
    const { error } = await sb.rpc("record_self_action", { p_case: caseId, p_kind: cur.k, p_note: note.trim() || null });
    setBusy(false);
    if (error) { setErr(selfRecordError(error.message)); return; }
    setKind(null); setNote(""); onSaved();
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {SELF_KINDS.map((x) => (
          <button key={x.k} type="button" aria-pressed={kind === x.k} onClick={() => { setKind(kind === x.k ? null : x.k); setErr(null); }}
            className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium ring-1 ${kind === x.k ? "bg-primary-soft text-primary-ink ring-primary-ink" : "bg-surface text-primary-ink ring-line-strong"}`}>{x.label}</button>
        ))}
      </div>
      {cur && (
        <div className="mt-4">
          <label htmlFor="self-note" className="block text-sm font-medium">{cur.note}</label>
          <input id="self-note" maxLength={300} className={`${inputCls()} mt-2`} value={note} onChange={(e) => setNote(e.target.value)} />
          {err && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{err}</p>}
          <Button className="mt-3 w-full" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save to my timeline"}</Button>
        </div>
      )}
    </div>
  );
}
