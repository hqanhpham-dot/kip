"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useDemoSession } from "@/lib/demo-session";
import { CaseMilestones } from "@/components/status-pair";
import { Button, ErrorBox, Loading, Note, SectionTitle, card, inputCls } from "@/components/ui";
import { ChatIcon, DocIcon, IconDot, ImageIcon, KeyIcon, PhoneIcon, ShieldIcon } from "@/components/icons";
import { EvidenceUpload, uploadEvidence } from "@/components/evidence-upload";
import { SelfRecord } from "@/components/self-record";
import { MessageThread, messageError } from "@/components/message-thread";
import { hasCardNumber } from "@/domain/sensitive-input";
import { EVENT_LABELS, EVIDENCE_KINDS, OUTCOMES, type CaseRow, type EventRow } from "@/lib/case-types";
import { formatDateTime, formatVnd } from "@/lib/format";
import { TRANSITIONS } from "@/domain/case-state";
import { nextStepFor } from "@/domain/next-step";
import { NONE_ANSWER, pendingCustomerAsk } from "@/lib/staff";

export function View() {
  const { id } = useParams<{ id: string }>();
  const isNew = useSearchParams().get("moi") === "1";
  const { session, error } = useDemoSession();
  // Ngày hôm nay theo giờ Việt Nam, lấy một lần khi mở trang (so với hạn bổ sung YYYY-MM-DD).
  const [todayVn] = useState(() => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10));
  const [c, setC] = useState<CaseRow | null>(null);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [bankName, setBankName] = useState("Bank A (simulated)");
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [panel, setPanel] = useState<"none" | "withdraw">("none");
  const [answers, setAnswers] = useState<Record<number, { text: string; file: File | null; kind: string }>>({});
  const [ansErr, setAnsErr] = useState<string | null>(null);
  const [threadKey, setThreadKey] = useState(0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [recovery, setRecovery] = useState<string | null>(null);
  const [recoveryErr, setRecoveryErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    const { sb } = session;
    const { data, error: e } = await sb.from("cases").select("*").eq("id", id).maybeSingle();
    if (e || !data || data.customer_user_id !== session.userId) { setLoadErr("This case was not found in your browser. If you created a recovery code, reopen the case at /reopen."); return; }
    setC(data as CaseRow);
    const ev = await sb.from("case_events").select("*").eq("case_id", id).eq("visible_to_customer", true).order("id");
    setEvents((ev.data as EventRow[]) ?? []);
    const b = await sb.from("banks").select("name").eq("id", data.bank_id).single();
    if (b.data) setBankName(b.data.name);
  }, [session, id]);
  // Tải hồ sơ khi có phiên demo.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (loadErr) return <ErrorBox>{loadErr}</ErrorBox>;
  if (!c) return <Loading />;

  const accepted = events.find((e) => e.event === "case.accepted");
  const processing = events.some((e) => e.event === "case.interbank_request_recorded");
  const infoReq = c.state === "info_requested" ? [...events].reverse().find((e) => e.event === "case.info_requested") : null;
  // Khách đã trả lời yêu cầu gần nhất: không còn là "việc của bạn" nữa.
  const infoAnswered = !!infoReq && events.some((e) => e.event === "case.info_submitted" && e.id > infoReq.id);
  // Danh sách mục ngân hàng cần (bản cũ chỉ có một chuỗi items).
  const itemsOf = (e: EventRow | undefined | null): string[] => {
    const list = e?.payload?.item_list;
    if (Array.isArray(list)) return list as string[];
    return typeof e?.payload?.items === "string" ? [e.payload.items as string] : [];
  };
  const reqItems = itemsOf(infoReq);
  const itemLabel = (reqId: number, i: number) => itemsOf(events.find((e) => e.id === reqId))[i];
  const due = typeof infoReq?.payload?.due === "string" ? (infoReq.payload.due as string).split("-").reverse().join("/") : null;

  async function makeRecovery() {
    if (!session || !c) return;
    setRecoveryErr(null);
    const { data, error: e } = await session.sb.rpc("issue_recovery_code", { p_case: c.id });
    if (e || !data) { setRecoveryErr("Could not create a code. Try again later."); return; }
    setRecovery(data as string);
    await load();
  }

  async function answerItems() {
    if (!session || !c || !infoReq) return;
    const missing = reqItems.findIndex((_, i) => !(answers[i]?.text.trim() || answers[i]?.file));
    if (missing >= 0) { setAnsErr(`Item ${missing + 1} has no answer or file. If you don't have it, write "${NONE_ANSWER}".`); return; }
    if (reqItems.some((_, i) => hasCardNumber(answers[i]?.text ?? ""))) { setAnsErr(messageError("card_number")); return; }
    setBusy(true); setAnsErr(null);
    try {
      for (let i = 0; i < reqItems.length; i++) {
        const a = answers[i];
        const { data, error: e } = await session.sb.rpc("post_case_message", {
          p_case: c.id, p_body: a.text.trim() || "Attached a file.", p_as: "customer", p_request: infoReq.id, p_item: i,
        });
        if (e) { setAnsErr(messageError(e.message)); return; }
        if (a.file) {
          const fe = await uploadEvidence(c.id, a.file, a.kind, data as number);
          if (fe) { setAnsErr(`Item ${i + 1}: ${fe}`); return; }
        }
      }
      const { error: e } = await session.sb.rpc("record_case_event", {
        p_case: c.id, p_event: "case.info_submitted", p_as: "customer", p_customer_text: "You sent the additional information.", p_payload: { request_event_id: infoReq.id },
      });
      if (e) { setAnsErr("Could not send. Try again later."); return; }
      setAnswers({}); setThreadKey((k) => k + 1); await load();
    } finally { setBusy(false); }
  }

  async function act(kind: "withdraw") {
    if (!session || !c) return;
    setBusy(true); setMsg(null);
    try {
      if (kind === "withdraw" && c.state === "submitted_to_kip") {
        const { error: e } = await session.sb.rpc("transition_case", { p_case: c.id, p_transition: "T10", p_as: "customer", p_customer_text: TRANSITIONS.T10.customerText, p_payload: { reason: text || null } });
        if (e) throw e;
      } else {
        const { error: e } = await session.sb.rpc("record_case_event", {
          p_case: c.id, p_event: "case.withdraw_requested", p_as: "customer",
          p_customer_text: "You asked to withdraw the case. The bank will review it.", p_payload: { note: text },
        });
        if (e) throw e;
      }
      setPanel("none"); setText(""); await load();
    } catch (e) {
      setMsg((e as { message?: string }).message?.includes("banned_phrase") ? "This text uses a phrase that is not allowed. Please rewrite it." : "Could not send. Try again later.");
    } finally { setBusy(false); }
  }

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 pb-20 pt-6">
      {isNew && c.state === "submitted_to_kip" && (
        <div className="fade-in mb-5 rounded-2xl bg-primary-soft px-5 py-4 text-primary-ink">
          <p className="font-medium">{TRANSITIONS.T1.customerText.split(". ")[0]}.</p>
          <p className="mt-1 text-sm">The bank has not confirmed it yet. Sending to Kip did not notify your bank or the police, so call them yourself if you have not.</p>
        </div>
      )}
      <p className="px-1"><span className="inline-flex rounded-full bg-container px-3 py-1 text-sm text-ink-muted">Case <span className="ml-1 font-medium text-ink tabular-nums">{c.code}</span></span></p>
      <h1 className="mt-3 px-1 text-[26px] font-medium leading-[1.25] tracking-tight text-balance">{c.state === "info_requested" ? (infoAnswered ? "Information sent, waiting for the bank to review" : "The bank needs more from you") : c.state === "closed" ? "Case closed" : c.state === "declined_by_bank" ? `${bankName} did not accept the case` : processing ? `${bankName} is handling your case` : accepted ? `${bankName} accepted your case` : "Sent to Kip, waiting for the bank to accept"}</h1>
      <section aria-labelledby="moc" className={`${card} mt-5 p-5`}>
        <h2 id="moc" className="text-sm font-medium text-ink-muted">Recorded milestones</h2>
        <div className="mt-3"><CaseMilestones state={c.state} events={events} bankName={bankName} /></div>
        <p className="mt-3 text-xs leading-relaxed text-ink-muted">Times come from the case log. A milestone without a time has not been recorded yet; it does not mean it is late. Steps after acceptance have no common deadline across banks.</p>
      </section>
      {(() => {
        const dueIso = typeof infoReq?.payload?.due === "string" ? (infoReq.payload.due as string) : null;
        const declineReason = [...events].reverse().find((e) => e.event === "case.declined")?.payload?.reason as string | undefined;
        const n = nextStepFor(c.state, {
          bankName, infoAnswered, declineReason,
          withdrawPending: pendingCustomerAsk(events)?.kind === "withdraw",
          infoOverdue: !!dueIso && dueIso < todayVn,
        });
        const tone = n.who === "customer" ? "bg-caution-soft text-caution-ink" : "bg-primary-soft text-primary-ink";
        return (
          <section aria-labelledby="next" className={`mt-4 rounded-2xl px-5 py-4 ${n.who === "none" ? "bg-container" : tone}`}>
            <p className="text-xs font-medium uppercase tracking-wide opacity-80">{n.who === "customer" ? "Your turn" : n.who === "bank" ? "Next step" : "Now"}</p>
            <h2 id="next" className="mt-1 font-medium text-ink">{n.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-body">{n.body}</p>
          </section>
        );
      })()}

      {infoReq && !infoAnswered && (
        <section aria-labelledby="todo" className="mt-4 rounded-2xl bg-caution-soft p-5">
          <h2 id="todo" className="text-lg font-medium">Your to-do</h2>
          <p className="mt-1 text-[15px] leading-relaxed">{infoReq.customer_text}</p>
          {due && <p className="mt-1 text-sm text-ink-body">Deadline set by the bank: {due}</p>}
          <p className="mt-1 text-sm text-ink-body">For anything you don’t have, press &ldquo;{NONE_ANSWER}&rdquo;. Sending what you have is better than waiting to have it all.</p>
          <ol className="mt-4 space-y-5">
            {reqItems.map((it, i) => {
              const a = answers[i] ?? { text: "", file: null, kind: "other" };
              const set = (p: Partial<typeof a>) => setAnswers({ ...answers, [i]: { ...a, ...p } });
              return (
                <li key={i}>
                  <label htmlFor={`ans-${i}`} className="block font-medium"><span className="tabular-nums">{i + 1}.</span> {it}</label>
                  <textarea id={`ans-${i}`} rows={2} maxLength={2000} className={`${inputCls()} mt-2 py-2`} value={a.text} onChange={(e) => set({ text: e.target.value })} />
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button type="button" aria-pressed={a.text === NONE_ANSWER} onClick={() => set({ text: a.text === NONE_ANSWER ? "" : NONE_ANSWER })}
                      className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium ring-1 ${a.text === NONE_ANSWER ? "bg-primary-ink text-white ring-primary-ink" : "bg-surface text-primary-ink ring-line-strong"}`}>{NONE_ANSWER}</button>
                    <label htmlFor={`ansk-${i}`} className="sr-only">File type for item {i + 1}</label>
                    <select id={`ansk-${i}`} value={a.kind} onChange={(e) => set({ kind: e.target.value })} className="min-h-11 rounded-full bg-surface px-4 text-sm ring-1 ring-line-strong">
                      {Object.entries(EVIDENCE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-surface px-4 text-sm font-medium text-primary-ink">
                      {a.file ? a.file.name : "+ Attach file"}
                      <input type="file" accept="image/jpeg,image/png,application/pdf" className="sr-only" onChange={(e) => set({ file: e.target.files?.[0] ?? null })} />
                    </label>
                  </div>
                </li>
              );
            })}
          </ol>
          {ansErr && <p role="alert" className="mt-3 text-sm font-medium text-danger-ink">{ansErr}</p>}
          <Button className="mt-4 w-full" disabled={busy} onClick={answerItems}>{busy ? "Sending…" : "Send answers"}</Button>
        </section>
      )}
      {infoAnswered && <Note tone="info">You have sent your answers. The next step is the bank’s.</Note>}
      {c.state === "closed" && c.outcome_code && (
        <div className={`${card} mt-4 px-5 py-4`}>
          <p className="text-sm text-ink-muted">Outcome recorded by the bank</p>
          <p className="mt-1 text-lg font-medium">{OUTCOMES[c.outcome_code] ?? c.outcome_code}{c.outcome_refunded_vnd ? `: ${formatVnd(Number(c.outcome_refunded_vnd))}` : ""}</p>
        </div>
      )}

      <SectionTitle>What you can do</SectionTitle>
      <ul className={`${card} mt-3 overflow-hidden text-[15px]`}>
        <li className="flex items-center gap-4 px-5 py-5"><IconDot size={40}><PhoneIcon size={20} /></IconDot><span>Call your bank’s hotline and read out case code <b className="font-medium">{c.code}</b>.</span></li>
        <li className="flex items-center gap-4 border-t border-line px-5 py-5"><IconDot size={40}><ShieldIcon size={20} /></IconDot><span>Report it to the police. <Link href="/after#police" className="font-medium text-primary-ink underline underline-offset-2">How to report</Link></span></li>
        <li className="flex items-center gap-4 border-t border-line px-5 py-5"><IconDot size={40}><ImageIcon size={20} /></IconDot><span>Keep messages and transaction screenshots. Add them to the case below.</span></li>
      </ul>
      {session && (
        <section aria-labelledby="self" className={`${card} mt-4 p-5`}>
          <h2 id="self" className="font-medium">Record what you did yourself</h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">Your own notes go on the timeline, even if the bank does not reply on Kip. They do not notify anyone and do not change the case status.</p>
          <div className="mt-4"><SelfRecord sb={session.sb} caseId={c.id} onSaved={load} /></div>
        </section>
      )}
      <div className="mt-5 flex gap-3 rounded-2xl bg-caution-soft px-5 py-4 text-sm leading-relaxed text-caution-ink">
        <span className="mt-0.5"><ShieldIcon /></span>
        <p>No one from Kip or your bank will ask for your password or OTP, or tell you to send more money to &ldquo;get your money back&rdquo;.</p>
      </div>

      <SectionTitle>Timeline</SectionTitle>
      <p className="mt-1 px-1 text-sm text-ink-muted">Everything that has happened to the case, in order. The demo sends no email or SMS: updates only appear on this page.</p>
      <ol className={`${card} mt-3 px-5 py-5`}>
        {events.map((e, i) => (
          <li key={e.id} className="relative pb-5 pl-7 last:pb-0">
            {i < events.length - 1 && <span aria-hidden="true" className="absolute left-[5px] top-4 h-full w-0.5 rounded-full bg-container-high" />}
            <span aria-hidden="true" className={`absolute left-0 top-1.5 size-3 rounded-full ${i === events.length - 1 ? "bg-primary ring-4 ring-primary-soft" : "bg-primary-ink"}`} />
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${e.actor_kind === "bank_staff" ? "bg-primary-soft text-primary-ink" : e.actor_kind === "customer" ? "bg-caution-soft text-caution-ink" : "bg-container-high text-ink-body"}`}>{e.actor_kind === "bank_staff" ? bankName : e.actor_kind === "customer" ? "You" : "Kip"}</span>
              <span>{formatDateTime(e.created_at)}</span>
              <span className="text-xs">· {e.transition_id ? "Status change" : e.event === "message.posted" ? "Message" : e.event === "customer.self_record" ? "Your own record" : "Record"}{e.actor_kind === "bank_staff" && e.manual_record ? ", entered by staff" : ""}</span>
            </p>
            <p className="mt-0.5 font-medium">{e.customer_text ?? EVENT_LABELS[e.event] ?? e.event}</p>
          </li>
        ))}
      </ol>

      <Link href={`/case/${c.id}/summary`} className={`${card} mt-4 flex items-center gap-4 px-5 py-4 transition-colors hover:bg-container`}>
        <IconDot size={40}><DocIcon size={20} /></IconDot>
        <span className="flex-1"><span className="block font-medium">Download case summary</span><span className="block text-sm text-ink-muted">Transactions, what you reported, evidence and timeline. Save as PDF or print.</span></span>
        <span aria-hidden="true" className="text-primary-ink">›</span>
      </Link>

      {c.state !== "closed" && c.state !== "declined_by_bank" && (
        <>
          <SectionTitle>Evidence</SectionTitle>
          <div className={`${card} mt-3 px-5 pb-5 pt-2`}><EvidenceUpload caseId={c.id} canDelete={c.state === "submitted_to_kip"} /></div>
          <section aria-labelledby="thread">
            <h2 id="thread" className="mt-10 flex items-center gap-3 px-1 text-lg font-medium"><IconDot size={36} tone="neutral"><ChatIcon size={18} /></IconDot>Messages with the bank</h2>
            <p className="mt-2 px-1 text-sm text-ink-muted">Send corrections, extra details or questions to the bank here. Never send passwords, OTPs or full card numbers.</p>
            <div className={`${card} mt-3 px-5 pb-5 pt-2`}><MessageThread caseId={c.id} viewer="customer" canPost accepted={!!accepted} itemLabel={itemLabel} refreshKey={threadKey} /></div>
          </section>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => setPanel(panel === "withdraw" ? "none" : "withdraw")}>{c.state === "submitted_to_kip" ? "Withdraw case" : "Ask to withdraw"}</Button>
          </div>
          {panel === "withdraw" && (
            <div className="mt-4">
              <label htmlFor="t" className="text-sm font-medium">Reason (optional)</label>
              <textarea id="t" rows={3} className={`${inputCls()} mt-2 py-3`} value={text} onChange={(e) => setText(e.target.value)} />
              {msg && <Note tone="danger">{msg}</Note>}
              <Button className="mt-3 w-full" disabled={busy} onClick={() => act("withdraw")}>
                {c.state === "submitted_to_kip" ? "Withdraw case" : "Send withdrawal request"}
              </Button>
            </div>
          )}
        </>
      )}
      {(c.state === "closed" || c.state === "declined_by_bank") && (
        <section aria-labelledby="thread">
          <h2 id="thread" className="mt-10 flex items-center gap-3 px-1 text-lg font-medium"><IconDot size={36} tone="neutral"><ChatIcon size={18} /></IconDot>Messages with the bank</h2>
          <MessageThread caseId={c.id} viewer="customer" canPost={false} accepted={!!accepted} itemLabel={itemLabel} />
        </section>
      )}
      {c.state !== "draft" && (
        <section aria-labelledby="rec" className={`${card} mt-8 p-5`}>
          <h2 id="rec" className="flex items-center gap-3 text-lg font-medium"><IconDot size={36} tone="neutral"><KeyIcon size={18} /></IconDot>Open this case on another device</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-body">The demo keeps your case in this browser. Create a recovery code to open it in another browser or device. Each code works once.</p>
          {recovery ? (
            <div className="mt-3 rounded-xl bg-container px-4 py-4">
              <p className="text-sm text-ink-muted">Case code <b className="text-ink">{c.code}</b>, recovery code:</p>
              <p className="mt-1 select-all font-mono text-2xl font-medium tracking-wider">{recovery}</p>
              <button type="button" className="mt-2 min-h-11 text-sm font-medium text-primary-ink" onClick={() => navigator.clipboard?.writeText(`${c.code} ${recovery}`)}>Copy</button>
              <p className="mt-2 text-sm text-ink-body">Write it down now; Kip will not show this code again. Do not give it to anyone, even someone who says they work for a bank. Reopen the case on the <Link href="/reopen" className="font-medium text-primary-ink underline">Reopen a case</Link> page.</p>
            </div>
          ) : (
            <Button variant="secondary" className="mt-3" onClick={makeRecovery}>Create recovery code</Button>
          )}
          {recoveryErr && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{recoveryErr}</p>}
        </section>
      )}
      <p className="mt-10 text-center text-sm"><Link href="/staff" className="font-medium text-primary-ink underline">Switch to the Bank A (simulated) staff view</Link></p>
    </main>
  );
}
