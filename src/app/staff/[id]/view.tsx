"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useDemoSession } from "@/lib/demo-session";
import { Button, ErrorBox, Loading, inputCls } from "@/components/ui";
import { Badge, StaffShell } from "@/components/staff-shell";
import { CaseMilestones } from "@/components/status-pair";
import { EvidenceReview } from "@/components/evidence-upload";
import { MessageThread } from "@/components/message-thread";
import { RelatedCases } from "@/components/related-cases";
import { useStaffMe } from "@/lib/staff-role";
import { CHANNELS, EVENT_LABELS, INDICATOR_KINDS, OUTCOMES, PRIORITY_LABEL, RELATIONS, SCAM_TYPES, type CaseRow, type EventRow, type IndicatorRow, type MessageRow, type NoteRow, type Priority, type TxRow } from "@/lib/case-types";
import { caseCompleteness, COMPLETENESS_LABEL, form01ForRow, infoRequestCount, infoRequestHistory, nextAction, openEscalation, pendingCustomerAsk, queueOf, suggestInfoItems } from "@/lib/staff";
import { applyTransition, TRANSITIONS, type TransitionId } from "@/domain/case-state";
import { findBannedPhrases } from "@/domain/banned-phrases";
import { referenceMilestones, type DeadlineRule } from "@/domain/business-days";
import { formatDateTime, formatTime, formatVnd, groupAccount } from "@/lib/format";

const ACTION_LABEL: Partial<Record<TransitionId, string>> = {
  T2: "Accept case", T4: "Ask customer for more", T3: "Decline case", T5: "Confirm info received",
  T6: "Record support request sent", T7: "Record receiving bank's response", T8: "Close with outcome", T9: "Close early",
};
const DECLINE_REASONS: Record<string, string> = {
  not_customer: "The reporter is not a customer of this bank", out_of_scope: "Out of scope under the bank's rules", other: "Other",
};
const CLOSE_EARLY: Record<string, string> = {
  duplicate: "Duplicate of another case", customer_withdrew: "Customer withdrew", not_eligible: "Not eligible under the bank's rules after review",
};
// Lý do đóng sớm (T9) gắn sẵn với mã kết quả.
const CLOSE_EARLY_OUTCOME: Record<string, string> = { duplicate: "duplicate", customer_withdrew: "withdrawn", not_eligible: "out_of_scope" };
// Kết quả khi đóng bình thường (T8).
const CLOSE_OUTCOMES = ["refunded_full", "refunded_partial", "not_refunded", "referred_police"] as const;
const vnDate = (d: string) => d.split("-").reverse().join("/");
// Yêu cầu bổ sung: mỗi dòng một mục, khách trả lời từng mục.
const itemList = (s: string | undefined) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 20);
const RECORD_ONLY: { event: string; label: string }[] = [
  { event: "owner.verified", label: "Account holder verified" },
  { event: "police_doc.received", label: "Police document received" },
];

function defaultText(id: TransitionId, f: Record<string, string>): string {
  const now = new Date().toISOString();
  switch (id) {
    case "T2": return TRANSITIONS.T2.customerText.replace("{time}", formatTime(now));
    case "T3": return TRANSITIONS.T3.customerText.replace("{reason}", f.explain || "…");
    case "T4": return TRANSITIONS.T4.customerText.replace("{items}", itemList(f.items).join("; ") || "…").replace("{due}", f.due ? vnDate(f.due) : "…");
    case "T5": return TRANSITIONS.T5.customerText;
    case "T6": return TRANSITIONS.T6.customerText.replace("{date}", f.day_t ? f.day_t.split("-").reverse().join("/") : "…");
    default: return f.text ?? "";
  }
}

export function View() {
  const { id } = useParams<{ id: string }>();
  const { session, error } = useDemoSession();
  const [c, setC] = useState<CaseRow | null>(null);
  const [txs, setTxs] = useState<TxRow[]>([]);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [rules, setRules] = useState<DeadlineRule[]>([]);
  const [dialog, setDialog] = useState<TransitionId | null>(null);
  const [f, setF] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [dlgErr, setDlgErr] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [inds, setInds] = useState<IndicatorRow[]>([]);
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [msgs, setMsgs] = useState<MessageRow[]>([]);
  const [note, setNote] = useState("");
  const [prio, setPrio] = useState<{ p: Priority; reason: string } | null>(null);
  const [sideErr, setSideErr] = useState<string | null>(null);
  const [esc, setEsc] = useState<{ mode: "raise" | "resolve"; text: string } | null>(null);
  const { me, members } = useStaffMe();

  const load = useCallback(async () => {
    if (!session) return;
    const { sb } = session;
    const [cs, ts, es, rs, is, ns, ms] = await Promise.all([
      sb.from("cases").select("*").eq("id", id).maybeSingle(),
      sb.from("case_transactions").select("*").eq("case_id", id).order("created_at"),
      sb.from("case_events").select("*").eq("case_id", id).order("id"),
      sb.from("deadline_rules").select("*").is("bank_id", null),
      sb.from("case_indicators").select("*").eq("case_id", id).order("created_at"),
      sb.from("case_notes").select("*").eq("case_id", id).order("id"),
      sb.from("case_messages").select("*").eq("case_id", id).not("request_event_id", "is", null).order("id"),
    ]);
    if (!cs.data) { setNotFound(true); return; }
    setC(cs.data as CaseRow);
    setInds((is.data as IndicatorRow[]) ?? []);
    setNotes((ns.data as NoteRow[]) ?? []);
    setMsgs((ms.data as MessageRow[]) ?? []);
    setTxs((ts.data as TxRow[]) ?? []);
    setEvents((es.data as EventRow[]) ?? []);
    setRules(((rs.data as Record<string, unknown>[]) ?? []).map((r) => ({
      key: r.key as string, label: r.label as string, businessDays: r.business_days as number, startEvent: "case.interbank_request_recorded",
      source: { document: r.source_document as string, article: r.source_article as string, effectiveFrom: r.effective_from as string },
      version: r.version as number, confirmation: r.confirmation as DeadlineRule["confirmation"],
    })));
    const ev = (es.data as EventRow[]) ?? [];
    if (cs.data && !ev.some((e) => e.event === "case.opened_by_staff")) {
      await sb.rpc("record_case_event", { p_case: id, p_event: "case.opened_by_staff", p_as: "staff" });
    }
  }, [session, id]);
  // Tải hồ sơ khi có phiên demo.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  const allowed = useMemo(() => {
    if (!c) return [] as TransitionId[];
    return (Object.keys(ACTION_LABEL) as TransitionId[]).filter((t) => applyTransition(c.state, t, "bank_staff", c.previous_state).ok);
  }, [c]);

  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (notFound) return (
    <StaffShell>
      <ErrorBox>This case was not found in your simulated bank. The link may be wrong, or the case belongs to another demo session.</ErrorBox>
      <Link href="/staff" className="mt-4 inline-block text-sm font-medium text-primary-ink">← Back to case list</Link>
    </StaffShell>
  );
  if (!c) return <Loading />;

  const comp = caseCompleteness(txs);
  const total = txs.reduce((s, t) => s + Number(t.amount_vnd), 0);
  const next = nextAction(c, queueOf(c, events), events);
  const lastCustomerText = [...events].reverse().find((e) => e.visible_to_customer && e.customer_text)?.customer_text;
  const interbank = [...events].reverse().find((e) => e.event === "case.interbank_request_recorded");
  const dayT = interbank?.payload?.day_t as string | undefined;
  const milestones = dayT ? referenceMilestones(dayT, rules, []) : [];
  const preview = dialog ? defaultText(dialog, f) : "";
  const banned = dialog ? findBannedPhrases(preview, { accepted: !["submitted_to_kip"].includes(c.state) }) : [];
  const needsOwner = c.filed_by === "on_behalf" && !c.owner_contacted;
  const mine = !!session && c.assigned_to === session.userId;
  // Lý do ưu tiên chỉ có trong sự kiện ẩn mà khách không đọc được.
  const prioReason = [...events].reverse().find((e) => e.event === "case.priority_set")?.payload?.reason as string | undefined;
  const escOpen = openEscalation(events);
  const lastResolved = escOpen ? null : [...events].reverse().find((e) => e.event === "case.escalated" || e.event === "case.escalation_resolved");
  const canEscalate = !["draft", "closed", "declined_by_bank"].includes(c.state);
  const isLead = !!me && me.role !== "staff";
  const refundOutcome = f.outcome === "refunded_full" || f.outcome === "refunded_partial";
  const ask = ["closed", "declined_by_bank"].includes(c.state) ? null : pendingCustomerAsk(events);
  const history = infoRequestHistory(events, msgs);
  const suggestions = suggestInfoItems(txs, history).filter((x) => !itemList(f.items).includes(x));
  const openDialog = (t: TransitionId, init: Record<string, string> = {}) => { setDialog(t); setF(t === "T6" ? { bank: txs[0]?.receiving_bank ?? "", ...init } : init); setDlgErr(null); };

  function required(): string | null {
    switch (dialog) {
      case "T3": return !f.reason ? "Choose a reason for declining." : (f.explain ?? "").trim().length < 5 ? "Write an explanation for the customer." : null;
      case "T4": return itemList(f.items).length === 0 ? "Say exactly what the customer needs to add." : !f.due ? "Choose the bank's deadline for the answer." : null;
      case "T6": return !f.day_t ? "Choose the date the request was sent (day T)." : !(f.bank ?? "").trim() ? "Enter the receiving bank." : null;
      case "T7": return (f.text ?? "").trim().length < 5 ? "Write the text the customer will read." : null;
      case "T8": return !f.outcome ? "Choose an outcome." : refundOutcome && !(Number(f.refunded) > 0) ? "Enter the amount the bank recorded as refunded." : (f.text ?? "").trim().length < 5 ? "Write the text the customer will read." : null;
      case "T9": return !f.reason ? "Choose a reason for closing early." : (f.text ?? "").trim().length < 5 ? "Write an explanation for the customer." : null;
      case "T2": return needsOwner ? "Filed on behalf: record contact with the account holder first." : null;
      default: return null;
    }
  }

  async function submit() {
    if (!session || !c || !dialog) return;
    const r = required();
    if (r) { setDlgErr(r); return; }
    if (banned.length) { setDlgErr(`This phrase is not allowed: “${banned[0].match}”. ${banned[0].why}`); return; }
    setBusy(true); setDlgErr(null);
    const payload: Record<string, string | string[]> = {};
    if (f.reason) payload.reason = f.reason;
    if (dialog === "T4") { payload.item_list = itemList(f.items); payload.items = itemList(f.items).join("; "); }
    if (f.due) payload.due = f.due;
    if (f.day_t) payload.day_t = f.day_t;
    if (f.bank) payload.receiving_bank = f.bank;
    if (f.summary) payload.summary = f.summary;
    if (dialog === "T8" && f.outcome) payload.outcome = f.outcome;
    if (dialog === "T8" && refundOutcome) payload.refunded_vnd = String(Math.round(Number(f.refunded)));
    if (dialog === "T9" && f.reason) payload.outcome = CLOSE_EARLY_OUTCOME[f.reason];
    const { error: e } = await session.sb.rpc("transition_case", { p_case: c.id, p_transition: dialog, p_as: "staff", p_customer_text: preview, p_payload: payload });
    setBusy(false);
    if (e) {
      const m = e.message;
      setDlgErr(m.includes("banned_phrase") ? "The text uses a phrase that is not allowed." : m.includes("outcome_required") ? "Choose an outcome." : m.includes("refunded_amount_required") ? "Enter the refunded amount." : m.includes("due_date_required") ? "Choose a deadline." : `Could not save: ${m}`);
      return;
    }
    setDialog(null); setF({}); await load();
  }

  async function side(fn: string, args: Record<string, unknown>, fail: string) {
    if (!session) return false;
    setSideErr(null);
    const { error: e } = await session.sb.rpc(fn, args);
    if (e) { setSideErr(`${fail}: ${e.message}`); return false; }
    await load();
    return true;
  }

  async function savePriority() {
    if (!prio || !c) return;
    if (prio.p !== "normal" && prio.reason.trim().length < 5) { setSideErr("Give a reason for the priority (at least 5 characters)."); return; }
    if (await side("set_case_priority", { p_case: c.id, p_priority: prio.p, p_reason: prio.reason }, "Could not save the priority")) setPrio(null);
  }

  async function saveEscalation() {
    if (!esc || !c) return;
    if (esc.text.trim().length < 5) { setSideErr(esc.mode === "raise" ? "Say why the team lead needs to look (at least 5 characters)." : "Say what the team lead decided (at least 5 characters)."); return; }
    const ok = esc.mode === "raise"
      ? await side("escalate_case", { p_case: c.id, p_reason: esc.text }, "Could not escalate to the team lead")
      : await side("resolve_escalation", { p_case: c.id, p_note: esc.text }, "Could not record it");
    if (ok) setEsc(null);
  }

  async function addNote() {
    if (!session || !c || !note.trim()) return;
    setSideErr(null);
    const { error: e } = await session.sb.from("case_notes").insert({ case_id: c.id, body: note.trim() });
    if (e) { setSideErr(`Could not save the note: ${e.message}`); return; }
    setNote(""); await load();
  }

  async function record(event: string) {
    if (!session) return;
    await session.sb.rpc("record_case_event", { p_case: id, p_event: event, p_as: "staff" });
    await load();
  }

  return (
    <StaffShell>
      <Link href="/staff" className="text-sm font-medium text-primary-ink">← Case list</Link>
      <nav aria-label="Case sections" className="sticky top-0 z-10 -mx-4 mt-2 flex gap-1 overflow-x-auto border-b border-line bg-[#f6f8f8] px-4 lg:-mx-8 lg:px-8">
        {[["overview", "1. Overview"], ["check", "2. Check"], ["evidence", "3. Evidence"], ["act", "4. Act"]].map(([h, l]) => (
          <a key={h} href={`#${h}`} className="flex min-h-11 items-center whitespace-nowrap border-b-2 border-transparent px-3 text-sm font-medium text-ink-body transition-colors hover:border-line-strong hover:text-primary-ink">{l}</a>
        ))}
      </nav>
      <div className="mt-3 grid gap-8 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {/* 1. Tổng quan: ai, bao nhiêu, đang ở đâu, việc tiếp theo */}
          <section id="overview" className="scroll-mt-14">
            <p className="text-sm text-ink-muted">{c.code} {c.is_sample ? "· sample case" : "· case you filed"}</p>
            <h1 className="mt-1 text-xl font-semibold leading-snug">
              {c.contact_name ?? "Customer"} sent {formatVnd(total)} after being scammed ({SCAM_TYPES[c.scam_type ?? "other"]?.toLowerCase()}).
            </h1>
            {c.description && (
              <blockquote className="mt-2 border-l-2 border-line-strong pl-3 text-sm leading-relaxed text-ink-body">
                <span className="sr-only">In the customer’s words: </span>“{c.description}”
              </blockquote>
            )}
            <div className="mt-4 rounded-[6px] bg-primary-soft px-4 py-3 ring-1 ring-line">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary-ink">Next action</p>
              <p className="mt-0.5 font-semibold">{next}</p>
              {next !== "—" && <a href="#act" className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline underline-offset-2">Go to Act</a>}
            </div>
            <CaseMilestones compact state={c.state} events={events} bankName="Bank A" />
            {ask && ask.kind !== "message" && (
              <div role="note" className="mt-4 rounded-[6px] bg-caution-soft px-4 py-3 text-sm text-caution-ink ring-1 ring-line">
                <p className="font-semibold">{ask.kind === "withdraw" ? "Customer asked to withdraw" : "Customer sent a correction"} at {formatDateTime(ask.event.created_at)}</p>
                {typeof ask.event.payload?.note === "string" && ask.event.payload.note && <p className="mt-1">“{ask.event.payload.note as string}”</p>}
                {ask.kind === "withdraw" && (allowed.includes("T9")
                  ? <p className="mt-1">If the bank agrees, close early with the reason “Customer withdrew”. If not, message the customer with the reason.</p>
                  : <p className="mt-1">The case is waiting for customer info: confirm the info first, then close early with “Customer withdrew”, or message the customer why it cannot be withdrawn yet.</p>)}
                {ask.kind === "withdraw" && allowed.includes("T9") && (
                  <Button variant="secondary" className="mt-2" onClick={() => openDialog("T9", { reason: "customer_withdrew" })}>Close early at customer’s request…</Button>
                )}
              </div>
            )}
            <p className="mt-3 text-sm">Customer called hotline: <b>{c.bank_called === "yes" ? "Yes" : c.bank_called === "no" ? "Not when reporting" : "Not stated"}</b>{c.bank_called === "yes" && c.bank_call_ref ? <> · call reference <b className="tabular-nums">{c.bank_call_ref}</b></> : null}</p>
            {c.filed_by === "on_behalf" && (
              <p className="mt-3 text-sm"><Badge tone="neutral">On behalf</Badge> Account holder: <b>{c.owner_name}</b> (filed by their {RELATIONS[c.owner_relation ?? "other"]?.toLowerCase()}). {c.owner_contacted ? "Account holder contacted." : "Contact the account holder before accepting."}</p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-line py-3 text-sm">
              {infoRequestCount(events) > 0 && <span>Info requests: <b className="tabular-nums">{infoRequestCount(events)}</b></span>}
              <span>Owner: <b>{c.assigned_to ? (mine ? "You" : members.find((m) => m.user_id === c.assigned_to)?.display_name ?? "Another staff member") : "Unassigned"}</b></span>
              {me && me.role !== "staff" && members.length > 1 && (
                <>
                  <label htmlFor="assign-to" className="sr-only">Assign to</label>
                  <select id="assign-to" value={c.assigned_to ?? ""} onChange={(e) => side("assign_case", { p_case: c.id, p_user: e.target.value || null }, "Could not assign the case")}
                    className="min-h-11 rounded-[6px] bg-surface px-2 ring-1 ring-line-strong">
                    <option value="">Unassigned</option>
                    {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}{m.user_id === session?.userId ? " (you)" : ""}</option>)}
                  </select>
                </>
              )}
              {c.state !== "draft" && (mine
                ? <Button variant="quiet" onClick={() => side("assign_case", { p_case: c.id, p_user: null }, "Could not release the case")}>Release case</Button>
                : <Button variant="secondary" onClick={() => side("assign_case", { p_case: c.id, p_user: session?.userId }, "Could not take the case")}>Take case</Button>)}
              <span className="ml-auto">Priority: <Badge tone={c.priority === "normal" ? "neutral" : c.priority === "urgent" ? "danger" : "lookup"}>{PRIORITY_LABEL[c.priority]}</Badge></span>
              {!prio && <Button variant="quiet" aria-label="Change priority" onClick={() => setPrio({ p: c.priority, reason: prioReason ?? "" })}>Change</Button>}
            </div>
            {c.priority !== "normal" && prioReason && !prio && <p className="mt-2 text-sm text-ink-muted">Priority reason (hidden from customer): {prioReason}</p>}
            {prio && (
              <div className="mt-3 rounded-[6px] bg-sunk px-4 py-3">
                <label className="block text-sm font-semibold" htmlFor="prio">Priority</label>
                <select id="prio" className={`${inputCls()} mt-2`} value={prio.p} onChange={(e) => setPrio({ ...prio, p: e.target.value as Priority })}>
                  {(Object.keys(PRIORITY_LABEL) as Priority[]).map((k) => <option key={k} value={k}>{PRIORITY_LABEL[k]}</option>)}
                </select>
                {prio.p !== "normal" && (
                  <>
                    <label className="mt-3 block text-sm font-semibold" htmlFor="prio-reason">Why (required, staff only)</label>
                    <input id="prio-reason" maxLength={300} className={`${inputCls()} mt-2`} value={prio.reason} onChange={(e) => setPrio({ ...prio, reason: e.target.value })} placeholder="e.g. the transfer was less than 1 hour ago" />
                  </>
                )}
                <div className="mt-3 flex gap-2"><Button onClick={savePriority}>Save</Button><Button variant="secondary" onClick={() => setPrio(null)}>Cancel</Button></div>
              </div>
            )}
            {escOpen && (
              <div role="note" className="mt-3 rounded-[6px] bg-danger-soft px-4 py-3 text-sm text-danger-ink ring-1 ring-line">
                <p className="font-semibold">Escalated to team lead at {formatDateTime(escOpen.event.created_at)}</p>
                <p className="mt-1">Reason (hidden from customer): {escOpen.reason}</p>
                {isLead
                  ? !esc && <Button variant="secondary" className="mt-2" onClick={() => setEsc({ mode: "resolve", text: "" })}>Record as resolved…</Button>
                  : <p className="mt-1">Waiting for the team lead. You can keep handling the case as usual.</p>}
              </div>
            )}
            {lastResolved?.event === "case.escalation_resolved" && typeof lastResolved.payload?.note === "string" && (
              <p className="mt-2 text-sm text-ink-muted">Team lead resolved at {formatDateTime(lastResolved.created_at)}: {lastResolved.payload.note as string}</p>
            )}
            {!escOpen && canEscalate && !esc && (
              <Button variant="quiet" className="mt-1 -ml-3" onClick={() => setEsc({ mode: "raise", text: "" })}>Escalate to team lead…</Button>
            )}
            {esc && (
              <div className="mt-3 rounded-[6px] bg-sunk px-4 py-3">
                <label className="block text-sm font-semibold" htmlFor="esc-text">{esc.mode === "raise" ? "Why the team lead needs to look (required, staff only)" : "What the team lead decided (staff only)"}</label>
                <input id="esc-text" maxLength={300} className={`${inputCls()} mt-2`} value={esc.text} onChange={(e) => setEsc({ ...esc, text: e.target.value })}
                  placeholder={esc.mode === "raise" ? "e.g. second complaint from the customer; decide whether to call back" : "e.g. called the customer back; keep high priority"} />
                <div className="mt-3 flex gap-2"><Button onClick={saveEscalation}>{esc.mode === "raise" ? "Escalate" : "Save"}</Button><Button variant="secondary" onClick={() => setEsc(null)}>Cancel</Button></div>
              </div>
            )}
            {sideErr && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{sideErr}</p>}
            {c.outcome_code && (
              <p className="mt-3 text-sm">Recorded outcome: <b>{OUTCOMES[c.outcome_code] ?? c.outcome_code}</b>{c.outcome_refunded_vnd ? ` · ${formatVnd(Number(c.outcome_refunded_vnd))}` : ""}</p>
            )}
          </section>

          {/* 2. Đối chiếu: trường Mẫu 01, dấu hiệu khách khai, hồ sơ liên quan */}
          <div id="check" className="mt-10 scroll-mt-14">
          <h2 className="border-b border-line pb-2 text-lg font-semibold">2. Check</h2>
          <section className="mt-4">
            <h3 className="flex items-center gap-2 font-semibold">Transaction details (Form 01 fields) <Badge tone={comp.status === "complete" ? "ok" : comp.status === "bank_lookup" ? "lookup" : "missing"}>{COMPLETENESS_LABEL[comp.status]}</Badge></h3>
            {txs.map((t, i) => {
              const st = Object.fromEntries(form01ForRow(t).map((x) => [x.field, x.status]));
              const tag = (s: string) => <Badge tone={s === "complete" ? "ok" : s === "bank_lookup" ? "lookup" : "missing"}>{COMPLETENESS_LABEL[s as keyof typeof COMPLETENESS_LABEL]}</Badge>;
              const rows: [string, string, string][] = [
                ["Date and time", `${t.tx_date.split("-").reverse().join("/")} ${t.time_kind === "exact" ? t.time_from.slice(0, 5) : "· customer doesn't recall the time"}`, "complete"],
                ["Amount", formatVnd(Number(t.amount_vnd)), "complete"],
                ["Paid by", CHANNELS[t.channel ?? "bank_transfer"] ?? "Other", "complete"],
                ["Sending account", t.sender_account_last4 ? `•••• ${t.sender_account_last4} (look up the full number in customer records)` : "Customer doesn't recall; look up in customer records", "bank_lookup"],
                ["Receiving account", t.receiving_account ? groupAccount(t.receiving_account) : t.has_receipt_image ? "Unknown · receipt photo attached" : "Unknown", st.receiving_account],
                ["Receiving bank", t.receiving_bank ?? "Unknown", st.receiving_bank],
                ["Transaction reference", t.trace_code ?? "Unknown", st.trace_code],
              ];
              return (
                <table key={t.id} className="mt-3 w-full text-left text-sm">
                  {txs.length > 1 && <caption className="pb-1 text-left text-xs text-ink-muted">Transaction {i + 1}</caption>}
                  <tbody>{rows.map(([k, v, s]) => (
                    <tr key={k} className="border-b border-line"><th className="w-24 py-2 pr-2 align-top font-medium text-ink-muted sm:w-40 sm:pr-3">{k}</th><td className="break-words py-2 pr-2 align-top tabular-nums sm:pr-3">{v}<div className="mt-1 sm:hidden">{tag(s)}</div></td><td className="hidden py-2 align-top sm:table-cell sm:w-[200px]">{tag(s)}</td></tr>
                  ))}</tbody>
                </table>
              );
            })}
          </section>

          {/* Dấu hiệu khách khai */}
          <section className="mt-8">
            <h3 className="font-semibold">Scammer’s contact details</h3>
            <p className="mt-1 text-xs text-ink-muted">Reported by the customer and not verified. Do not use this to conclude that a person or account is a scammer.</p>
            {inds.length === 0 ? <p className="mt-2 text-sm text-ink-muted">Not provided by the customer.</p> : (
              <table className="mt-2 w-full text-left text-sm"><tbody>{inds.map((x) => (
                <tr key={x.id} className="border-b border-line"><th className="w-40 py-2 pr-3 font-medium text-ink-muted">{INDICATOR_KINDS[x.kind]?.label ?? "Other"}</th><td className="break-all py-2">{x.value_display}</td></tr>
              ))}</tbody></table>
            )}
          </section>

          {/* Hồ sơ có thể liên quan */}
          <section className="mt-8">
            <h3 className="font-semibold">Possibly related cases in this bank</h3>
            <RelatedCases caseId={c.id} />
          </section>
          </div>

          {/* 3. Chứng cứ */}
          <section id="evidence" className="mt-10 scroll-mt-14">
            <h2 className="border-b border-line pb-2 text-lg font-semibold">3. Evidence</h2>
            <p className="mt-2 text-xs text-ink-muted">Files the customer uploaded. Mark them reviewed so the customer knows the bank has them.</p>
            <EvidenceReview caseId={c.id} />
          </section>

          {/* 4. Xử lý: ba loại thao tác tách bạch */}
          <div id="act" className="mt-10 scroll-mt-14">
            <h2 className="border-b border-line pb-2 text-lg font-semibold">4. Act</h2>
            <p className="mt-2 text-sm text-ink-body">Three kinds of action, each shown differently to the customer. Internal work (taking the case, priority, escalation, notes) is hidden from the customer.</p>
            <section aria-labelledby="xl-a" className="mt-4 rounded-[6px] bg-sunk px-4 py-4">
              <h3 id="xl-a" className="font-semibold">Update status</h3>
              <p className="mt-1 text-xs text-ink-muted">Moves the case to another step. The customer sees the new status and the text you approve in their timeline.</p>
            {allowed.length === 0 ? <p className="mt-1 text-sm text-ink-muted">No steps left. The case has ended.</p> : (
              <div className="mt-2 flex flex-wrap gap-2">
                {allowed.map((t) => (
                  <Button key={t} variant={t === "T3" ? "secondary" : allowed[0] === t ? "primary" : "secondary"} className={t === "T3" ? "text-danger-ink" : ""}
                    onClick={() => openDialog(t)}>{ACTION_LABEL[t]}…</Button>
                ))}
              </div>
            )}
            </section>
            <section aria-labelledby="xl-b" className="mt-3 rounded-[6px] bg-sunk px-4 py-4">
              <h3 id="xl-b" className="font-semibold">Record an event</h3>
              <p className="mt-1 text-xs text-ink-muted">Does not change the status. The customer sees one line in their timeline.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {needsOwner && <Button variant="secondary" onClick={() => record("owner.contacted")}>Account holder contacted</Button>}
              {RECORD_ONLY.map((r) => <Button key={r.event} variant="secondary" disabled={!["accepted_by_bank", "interbank_request_recorded", "response_recorded", "info_requested", "submitted_to_kip"].includes(c.state)} onClick={() => record(r.event)}>{r.label}</Button>)}
            </div>
            </section>
            <section aria-labelledby="xl-c" className="mt-3 rounded-[6px] bg-surface px-4 py-4 ring-1 ring-line">
              <h3 id="xl-c" className="font-semibold">Messages with the customer</h3>
              <p className="mt-1 text-xs text-ink-muted">Messages inside the case. The demo sends no email or SMS: the customer reads them on their case page.</p>
            <MessageThread caseId={c.id} viewer="staff" canPost={!["closed", "declined_by_bank"].includes(c.state)}
              accepted={c.state !== "submitted_to_kip"} onPosted={load}
              itemLabel={(reqId, i) => {
                const p = events.find((e) => e.id === reqId)?.payload;
                return Array.isArray(p?.item_list) ? (p.item_list as string[])[i] : typeof p?.items === "string" ? p.items : undefined;
              }} />
            </section>
          <section className="mt-6">
            <h3 className="font-semibold">Case log</h3>
            <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr className="border-b border-line"><th className="py-2 pr-3">When</th><th className="py-2 pr-3">Event</th><th className="py-2 pr-3">Who</th><th className="py-2">Type</th></tr></thead>
              <tbody>{events.map((e) => (
                <tr key={e.id} className="border-b border-line align-top">
                  <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{formatDateTime(e.created_at)}</td>
                  <td className="py-2 pr-3">{e.event === "message.posted" ? (e.payload?.author_kind === "customer" ? "Customer sent a message" : "Staff messaged the customer") : (EVENT_LABELS[e.event] ?? e.event)}{e.customer_text && <div className="text-xs text-ink-muted">Customer reads: {e.customer_text}</div>}</td>
                  <td className="py-2 pr-3">{e.actor_kind === "bank_staff" ? "Staff" : e.actor_kind === "customer" ? "Customer" : "System"}</td>
                  <td className="py-2">{e.transition_id ? <Badge tone="neutral">Status {e.transition_id}</Badge> : e.event === "message.posted" ? <Badge tone="ok">Message</Badge> : e.visible_to_customer ? <Badge tone="lookup">Record</Badge> : <Badge tone="neutral">Internal</Badge>}{e.manual_record && <div className="mt-1 text-xs text-ink-muted">manual record</div>}</td>
                </tr>
              ))}</tbody>
            </table>
            </div>
            <p className="mt-2 text-xs text-ink-muted">The log cannot be edited or deleted. Status: the case moved to a new step. Record: the customer sees one line and the status stays the same. Message: a message in the case. Internal: hidden from the customer.</p>
          </section>

          </div>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-4 xl:self-start">
          <div className="rounded-[6px] bg-surface px-4 py-3 ring-1 ring-line">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Customer currently sees</p>
            <p className="mt-1 text-sm">{lastCustomerText ?? "—"}</p>
          </div>
          <div className="rounded-[6px] bg-surface px-4 py-3 ring-1 ring-line">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Reference dates</p>
            {milestones.length === 0 ? <p className="mt-1 text-sm text-ink-muted">Shown after the support request is recorded (day T).</p> : (
              <ul className="mt-1 space-y-2 text-sm">{milestones.map((m) => <li key={m.ruleKey}><b className="tabular-nums">{m.date.split("-").reverse().join("/")}</b> · {m.label}<div className="text-xs text-ink-muted">{m.caveat}. Public holidays not yet excluded.</div></li>)}</ul>
            )}
          </div>
          <div className="rounded-[6px] bg-caution-soft px-4 py-3 ring-1 ring-line">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Internal notes</p>
            <p className="text-xs text-ink-muted">Hidden from the customer. Notes cannot be edited or deleted.</p>
            <ul className="mt-2 space-y-2 text-sm">{notes.map((n) => (
              <li key={n.id}><span className="text-xs text-ink-muted tabular-nums">{formatDateTime(n.created_at)}{session && n.author_user_id === session.userId ? " · you" : ""}</span><div className="whitespace-pre-wrap">{n.body}</div></li>
            ))}</ul>
            <label htmlFor="note" className="sr-only">Add an internal note</label>
            <textarea id="note" rows={2} maxLength={2000} className={`${inputCls()} mt-2 py-2`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a note…" />
            <Button variant="secondary" className="mt-2" disabled={!note.trim()} onClick={addNote}>Save note</Button>
          </div>
        </aside>
      </div>

      {dialog && (
        <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="dlg-title">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[6px] bg-surface p-5">
            <h2 id="dlg-title" className="text-lg font-semibold">{ACTION_LABEL[dialog]} · {c.code}</h2>
            {dialog === "T3" && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="reason">Reason (required)</label>
                <select id="reason" className={`${inputCls()} mt-2`} value={f.reason ?? ""} onChange={(e) => setF({ ...f, reason: e.target.value })}>
                  <option value="">Choose a reason</option>{Object.entries(DECLINE_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <label className="mt-4 block text-sm font-semibold" htmlFor="explain">Explanation for the customer and what they can do</label>
                <textarea id="explain" rows={3} className={`${inputCls()} mt-2 py-2`} value={f.explain ?? ""} onChange={(e) => setF({ ...f, explain: e.target.value })} />
              </>
            )}
            {dialog === "T4" && (
              <>
                {infoRequestCount(events) > 0 && (
                  <p role="note" className="mt-4 rounded-[6px] bg-caution-soft px-3 py-2 text-sm text-caution-ink">
                    The customer has been asked for more {infoRequestCount(events)} time(s). Put every missing item into this request so they don’t have to come back again.
                  </p>
                )}
                {history.length > 0 && (
                  <div className="mt-4">
                    <p className="text-sm font-semibold">Asked before</p>
                    <ul className="mt-1 max-h-40 space-y-1 overflow-auto text-sm">
                      {history.flatMap((h, k) => h.items.map((it, i) => (
                        <li key={`${h.eventId}-${i}`} className="flex flex-wrap gap-x-2">
                          <span className="text-ink-muted tabular-nums">Request {k + 1}:</span><span>{it.label}</span>
                          <span className={it.none ? "font-medium text-caution-ink" : "text-ink-muted"}>→ {it.answer ? (it.none ? "customer doesn't have it" : `“${it.answer.slice(0, 60)}”`) : "no answer yet"}</span>
                        </li>
                      )))}
                    </ul>
                    <p className="mt-1 text-xs text-ink-muted">Don’t ask again for items the customer said they don’t have, unless there is a new reason.</p>
                  </div>
                )}
                <label className="mt-4 block text-sm font-semibold" htmlFor="items">What the customer needs to add</label>
                <p className="mt-1 text-xs text-ink-muted">One item per line. The customer answers and attaches files item by item.</p>
                {suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-ink-muted">Suggested from missing Form 01 fields:</span>
                    {suggestions.map((x) => (
                      <button key={x} type="button" className="min-h-9 rounded-full bg-surface px-3 font-medium text-primary-ink ring-1 ring-line-strong"
                        onClick={() => setF({ ...f, items: [...itemList(f.items), x].join("\n") })}>+ {x}</button>
                    ))}
                  </div>
                )}
                <textarea id="items" rows={3} className={`${inputCls()} mt-2 py-2`} value={f.items ?? ""} onChange={(e) => setF({ ...f, items: e.target.value })} placeholder={"e.g.\nPhoto of the transfer receipt\nScreenshot of the chat with the recipient"} />
                <label className="mt-4 block text-sm font-semibold" htmlFor="due">Deadline set by the bank</label>
                <input id="due" type="date" className={`${inputCls()} mt-2`} value={f.due ?? ""} onChange={(e) => setF({ ...f, due: e.target.value })} />
              </>
            )}
            {dialog === "T6" && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="dayt">Date the request was sent (day T)</label>
                <input id="dayt" type="date" className={`${inputCls()} mt-2`} value={f.day_t ?? ""} onChange={(e) => setF({ ...f, day_t: e.target.value })} />
                <label className="mt-4 block text-sm font-semibold" htmlFor="rbank">Receiving bank</label>
                <input id="rbank" className={`${inputCls()} mt-2`} value={f.bank ?? ""} onChange={(e) => setF({ ...f, bank: e.target.value })} />
                <p className="mt-2 text-xs text-ink-muted">Channel: simulated. Kip sends nothing; this is a manual record.</p>
              </>
            )}
            {dialog === "T9" && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="reason9">Reason (required)</label>
                <select id="reason9" className={`${inputCls()} mt-2`} value={f.reason ?? ""} onChange={(e) => setF({ ...f, reason: e.target.value })}>
                  <option value="">Choose a reason</option>{Object.entries(CLOSE_EARLY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </>
            )}
            {dialog === "T8" && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="outcome">Outcome (required)</label>
                <select id="outcome" className={`${inputCls()} mt-2`} value={f.outcome ?? ""} onChange={(e) => setF({ ...f, outcome: e.target.value })}>
                  <option value="">Choose an outcome</option>{CLOSE_OUTCOMES.map((k) => <option key={k} value={k}>{OUTCOMES[k]}</option>)}
                </select>
                {refundOutcome && (
                  <>
                    <label className="mt-4 block text-sm font-semibold" htmlFor="refunded">Amount refunded (VND), per the bank’s records</label>
                    <input id="refunded" inputMode="numeric" className={`${inputCls()} mt-2 tabular-nums`} value={f.refunded ?? ""} onChange={(e) => setF({ ...f, refunded: e.target.value.replace(/\D/g, "") })} />
                  </>
                )}
              </>
            )}
            {(dialog === "T7" || dialog === "T8" || dialog === "T9") && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="text">Text the customer will read</label>
                <textarea id="text" rows={3} className={`${inputCls()} mt-2 py-2`} value={f.text ?? ""} onChange={(e) => setF({ ...f, text: e.target.value })} />
              </>
            )}
            <div className="mt-5 rounded-[6px] bg-sunk px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">The customer will see this on their case page</p>
              <p className="mt-1 text-sm">{preview || "—"}</p>
              <p className="mt-1 text-xs text-ink-muted">This is a status update plus one line in the customer’s timeline. The demo sends no email or SMS.</p>
              {banned.length > 0 && <p className="mt-2 text-sm font-medium text-danger-ink">This phrase is not allowed: &ldquo;{banned[0].match}&rdquo;</p>}
            </div>
            {dlgErr && <p role="alert" className="mt-3 text-sm font-medium text-danger-ink">{dlgErr}</p>}
            <p className="mt-3 text-xs text-ink-muted">This action is logged with your name and the time, and cannot be edited.</p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDialog(null)}>Back</Button>
              <Button variant={dialog === "T3" ? "danger" : "primary"} disabled={busy} onClick={submit}>{busy ? "Saving…" : ACTION_LABEL[dialog]}</Button>
            </div>
          </div>
        </div>
      )}
    </StaffShell>
  );
}
