"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Back, Button, Chip, Field, Note, Steps, inputCls } from "@/components/ui";
import { callRefOk } from "@/domain/call-ref";
import { findOtpLike } from "@/domain/sensitive-input";
import { TRANSITIONS } from "@/domain/case-state";
import { CHANNELS, INDICATOR_KINDS, SCAM_TYPES, RELATIONS } from "@/lib/case-types";
import { formatVnd, groupAccount } from "@/lib/format";
import { getDemoSession } from "@/lib/demo-session";
import { CALLED_KEY, clearDraft, emptyDraft, emptyTx, loadDraft, parseAmount, sampleDraft, saveDraft, type DraftForm, type TxForm } from "./draft";

type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7;
const PLACEHOLDER = { txs: [], indicators: [], description: "", email: "", updatedAt: 0 } as unknown as DraftForm;
type Errors = Record<string, string>;

/** Bước 1: số tiền, lúc nào, tài khoản của bạn. */
function validateTx(t: TxForm, i: number): Errors {
  const e: Errors = {};
  if (parseAmount(t.amount) <= 0) e[`amount${i}`] = "Enter the amount you sent.";
  if (!t.date) e[`date${i}`] = "Choose the transfer date.";
  if (!t.timeUnknown && !/^\d{2}:\d{2}$/.test(t.time)) e[`time${i}`] = "Enter the time, or choose \u201cI don’t remember the exact time\u201d.";
  if (!t.senderUnknown && !/^\d{4}$/.test(t.senderLast4)) e[`last4${i}`] = "Enter the last 4 digits of your account, or choose \u201cI don’t remember\u201d.";
  return e;
}

/** Bước 2: tài khoản nhận tiền. */
function validateRecv(t: TxForm, i: number): Errors {
  const e: Errors = {};
  if (!t.receivingAccount.unknown) {
    const v = t.receivingAccount.value.replace(/\s/g, "");
    if (/[oO]/.test(v)) e[`acc${i}`] = "Account numbers contain digits only. You may have typed the letter O instead of 0.";
    else if (!/^\d{6,19}$/.test(v)) e[`acc${i}`] = "Account numbers have 6 to 19 digits only.";
  } else if (!t.hasReceipt) {
    e[`acc${i}`] = "The bank needs at least the receiving account number or a receipt photo. Your draft is still saved.";
  }
  if (!t.receivingBank.unknown && t.receivingBank.value.trim().length < 2) e[`bank${i}`] = "Enter the receiving bank, or choose \u201cI don’t know\u201d.";
  return e;
}

export default function KhaiBao() {
  const router = useRouter();
  const [draft, setDraft] = useState<DraftForm | null>(null);
  const loaded = draft !== null;
  const d = draft ?? PLACEHOLDER;
  const setD = setDraft as (v: DraftForm | ((x: DraftForm) => DraftForm)) => void;
  const [step, setStep] = useState<Step>(1);
  const [errors, setErrors] = useState<Errors>({});
  const [showMore, setShowMore] = useState<Record<number, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [codeState, setCodeState] = useState<"typing" | "wrong" | "expired" | "locked">("typing");
  const [isSample, setIsSample] = useState(false);
  // Giờ mã được gửi thật (lấy lúc máy chủ trả về thành công), để ghi rõ hạn 10 phút.
  const [codeSentAt, setCodeSentAt] = useState<number | null>(null);

  useEffect(() => {
    // Đọc nháp đã lưu trên thiết bị sau khi mount (localStorage và giờ hiện tại không có lúc dựng sẵn trang).
    const existing = loadDraft();
    if (new URLSearchParams(window.location.search).get("sample") === "1" && !existing?.caseId) {
      // Kịch bản demo: điền sẵn dữ liệu giả, người xem vẫn tự bấm qua từng bước.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDraft(sampleDraft()); setIsSample(true);
    } else {
      const fresh = emptyDraft();
      try { if (localStorage.getItem(CALLED_KEY)) fresh.bankCalled = "yes"; } catch { /* bỏ qua */ }
      setDraft(existing ?? fresh);
    }
  }, []);
  useEffect(() => { if (loaded) saveDraft(d); }, [d, loaded]);

  const up = (patch: Partial<DraftForm>) => setD((x) => ({ ...x, ...patch }));
  const upTx = (i: number, patch: Partial<TxForm>) => setD((x) => ({ ...x, txs: x.txs.map((t, j) => (j === i ? { ...t, ...patch } : t)) }));
  const otpHits = useMemo(() => findOtpLike(d.description), [d.description]);
  const go = (s: Step) => { setErrors({}); setServerError(null); setStep(s); window.scrollTo(0, 0); };

  function next1() {
    const e = Object.assign({}, ...d.txs.map(validateTx));
    setErrors(e);
    if (Object.keys(e).length === 0) go(2);
  }
  function nextRecv() {
    const e = Object.assign({}, ...d.txs.map(validateRecv));
    setErrors(e);
    if (Object.keys(e).length === 0) go(3);
  }
  function next2() {
    const e: Errors = {};
    if (!d.scamType) e.scam = "Choose the closest type. If you're not sure, choose “Other”.";
    if (d.description.trim().length < 10) e.desc = "Briefly say what happened (at least 10 characters).";
    setErrors(e);
    if (Object.keys(e).length === 0) go(4);
  }
  function nextWho() {
    const e: Errors = {};
    if (d.filedBy === "on_behalf") {
      if (d.ownerName.trim().length < 2) e.owner = "Enter the account holder's name.";
      if (!d.relation) e.relation = "Choose how you are related to the account holder.";
    }
    if (d.bankCalled === "yes" && d.callRef.trim() && !callRefOk(d.callRef)) e.callref = "Use letters, digits, dots and dashes only, up to 40 characters.";
    setErrors(e);
    if (Object.keys(e).length === 0) go(5);
  }

  async function sendCode() {
    const e: Errors = {};
    if (d.contactName.trim().length < 2) e.name = "Enter a name the bank can call you by.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email.trim())) e.email = "That email doesn't look right, e.g. name@example.com.";
    if (!d.commitment) e.commit = "Please confirm the information is correct before sending.";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setServerError(null);
    try {
      const { sb, userId, bankId } = await getDemoSession();
      const caseFields = {
        customer_user_id: userId, bank_id: bankId, filed_by: d.filedBy,
        owner_name: d.filedBy === "on_behalf" ? d.ownerName.trim() : null,
        owner_relation: d.filedBy === "on_behalf" ? d.relation : null,
        scam_type: d.scamType, description: d.description.trim(), reported_to_police: d.reportedToPolice,
        bank_called: d.bankCalled || null, bank_call_ref: d.bankCalled === "yes" && callRefOk(d.callRef) ? d.callRef.trim() : null,
        contact_name: d.contactName.trim(), commitment_accepted: true,
      };
      let caseId = d.caseId;
      if (caseId) {
        const { error } = await sb.from("cases").update(caseFields).eq("id", caseId).eq("state", "draft");
        if (error) throw error;
      } else {
        const { data, error } = await sb.from("cases").insert(caseFields).select("id").single();
        if (error) throw error;
        caseId = data.id as string;
      }
      await sb.from("case_transactions").delete().eq("case_id", caseId);
      const rows = d.txs.map((t) => ({
        case_id: caseId, tx_date: t.date,
        time_kind: t.timeUnknown ? "range" : "exact", time_from: t.timeUnknown ? "00:00" : t.time, time_to: t.timeUnknown ? "23:59" : null,
        amount_vnd: parseAmount(t.amount), sender_account_last4: t.senderUnknown ? null : t.senderLast4,
        receiving_account: t.receivingAccount.unknown ? null : t.receivingAccount.value.replace(/\s/g, ""),
        receiving_bank: t.receivingBank.unknown ? null : t.receivingBank.value.trim(),
        trace_code: t.traceCode.unknown || !t.traceCode.value.trim() ? null : t.traceCode.value.trim(),
        transfer_note: t.transferNote.trim() || null, has_receipt_image: t.hasReceipt, channel: t.channel,
      }));
      const { error: txErr } = await sb.from("case_transactions").insert(rows);
      if (txErr) throw txErr;
      await sb.from("case_indicators").delete().eq("case_id", caseId);
      const inds = d.indicators.filter((x) => x.value.trim().length >= 2).map((x) => ({ case_id: caseId, kind: x.kind, value_display: x.value.trim().slice(0, 200) }));
      if (inds.length) {
        const { error: indErr } = await sb.from("case_indicators").insert(inds);
        if (indErr) throw indErr;
      }
      const { error: codeErr } = await sb.rpc("request_email_code", { p_email: d.email.trim() });
      if (codeErr) throw codeErr;
      up({ caseId, submitKey: d.submitKey ?? crypto.randomUUID() });
      setCode(""); setCodeState("typing"); setCodeSentAt(Date.now());
      go(7);
    } catch (err) {
      const msg = (err as { message?: string }).message ?? "";
      setServerError(msg.includes("too_many_requests")
        ? "You have asked for a code more than 5 times in an hour. Please try again later."
        : "Could not save the case. Check your connection and try again. Your draft is still on this device.");
    } finally { setBusy(false); }
  }

  async function verify() {
    if (!/^\d{6}$/.test(code) || !d.caseId) { setCodeState("wrong"); return; }
    setBusy(true); setServerError(null);
    try {
      const { sb } = await getDemoSession();
      const { data, error } = await sb.rpc("verify_email_code", { p_code: code });
      if (error) throw error;
      if (data !== "ok") { setCodeState(data === "expired" ? "expired" : data === "locked" ? "locked" : "wrong"); return; }
      const { error: tErr } = await sb.rpc("transition_case", {
        p_case: d.caseId, p_transition: "T1", p_as: "customer",
        p_customer_text: TRANSITIONS.T1.customerText, p_payload: {}, p_submit_key: d.submitKey,
      });
      if (tErr) throw tErr;
      const id = d.caseId;
      clearDraft();
      router.push(`/case/${id}?moi=1`);
    } catch {
      setServerError("Could not send. Your case has not been sent to Kip. Please try again.");
    } finally { setBusy(false); }
  }

  async function resend() {
    setBusy(true);
    try {
      const { sb } = await getDemoSession();
      const { error } = await sb.rpc("request_email_code", { p_email: d.email.trim() });
      if (error) throw error;
      setCode(""); setCodeState("typing"); setCodeSentAt(Date.now());
    } catch (err) {
      setServerError(((err as { message?: string }).message ?? "").includes("too_many_requests")
        ? "You have asked for a code more than 5 times in an hour. Please try again later." : "Could not resend the code. Try again later.");
    } finally { setBusy(false); }
  }

  if (!loaded) return <main className="mx-auto min-h-[100svh] w-full max-w-md flex-1 px-5 pt-6" aria-busy="true"><div className="h-6 w-40 animate-pulse rounded bg-sunk" /><div className="mt-6 h-8 w-64 animate-pulse rounded bg-sunk" /><div className="mt-6 h-12 animate-pulse rounded bg-sunk" /><div className="mt-4 h-12 animate-pulse rounded bg-sunk" /></main>;

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 pb-16 pt-4">
      {step === 1 && (
        <section aria-labelledby="h1">
          <Back href="/urgent">Urgent steps</Back>
          <div className="mt-2"><Steps at={1} total={6} /></div>
          <h1 id="h1" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">How did you send the money?</h1>
          <p className="mt-2 text-ink-body">Open the transaction history in your banking app to copy the details. If you don’t know something, choose &ldquo;I don’t know&rdquo;.</p>
          {isSample
            ? <Note tone="info">Sample data is filled in, and all of it is fake. Click through each step and change anything you like.</Note>
            : <Note>This is a demo. Do not enter your real information. Demo data is deleted after 30 days without use. <Link href="/report?sample=1" onClick={() => { setDraft(sampleDraft()); setIsSample(true); }} className="font-medium underline">Use sample data</Link></Note>}

          {d.txs.map((t, i) => (
            <fieldset key={i} className={`min-w-0 ${i > 0 ? "mt-8 border-t border-line pt-4" : ""}`}>
              {d.txs.length > 1 && (
                <legend className="flex w-full items-center justify-between pt-2 font-medium">
                  Transaction {i + 1}
                  <button type="button" className="text-sm font-medium text-danger-ink" onClick={() => up({ txs: d.txs.filter((_, j) => j !== i) })}>Remove this transaction</button>
                </legend>
              )}
              <Field id={`amount${i}`} label="Amount" hint="The bank uses the amount and time to find the right transaction." error={errors[`amount${i}`]}>
                <div className="relative">
                  <input id={`amount${i}`} inputMode="numeric" autoComplete="off" className={`${inputCls(errors[`amount${i}`] ? "error" : "default")} pr-10 text-lg font-semibold`}
                    value={t.amount ? new Intl.NumberFormat("en-US").format(parseAmount(t.amount)) : ""} placeholder="12,500,000"
                    onChange={(e) => upTx(i, { amount: e.target.value.replace(/\D/g, "") })} aria-invalid={!!errors[`amount${i}`]} />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-muted">VND</span>
                </div>
              </Field>
              <Field id={`channel${i}`} label="Paid by">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Payment method">
                  {Object.entries(CHANNELS).map(([k, v]) => <Chip key={k} on={t.channel === k} onClick={() => upTx(i, { channel: k })}>{v}</Chip>)}
                </div>
              </Field>
              <Field id={`date${i}`} label="When" hint="An approximate time is fine. If you don't remember, press the button below." error={errors[`date${i}`] ?? errors[`time${i}`]}>
                <div className="flex gap-2">
                  <input id={`date${i}`} type="date" className={`${inputCls()} min-w-0`} value={t.date} onChange={(e) => upTx(i, { date: e.target.value })} />
                  <input aria-label="Time" type="time" disabled={t.timeUnknown} className={`${inputCls(errors[`time${i}`] ? "error" : "default")} max-w-32`} value={t.time} onChange={(e) => upTx(i, { time: e.target.value })} />
                </div>
                <div className="mt-2"><Chip on={t.timeUnknown} onClick={() => upTx(i, { timeUnknown: !t.timeUnknown, time: "" })}>I don’t remember the exact time</Chip></div>
              </Field>
              <Field id={`last4${i}`} label="Last 4 digits of your account" hint="Helps your bank find the account you paid from. Check your banking app or card. If you don't remember, the bank can still look it up." error={errors[`last4${i}`]}>
                <input id={`last4${i}`} inputMode="numeric" maxLength={4} disabled={t.senderUnknown} className={`${inputCls(errors[`last4${i}`] ? "error" : "default")} max-w-32 tracking-widest`}
                  value={t.senderLast4} onChange={(e) => upTx(i, { senderLast4: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
                <div className="mt-2"><Chip on={!!t.senderUnknown} onClick={() => upTx(i, { senderUnknown: !t.senderUnknown, senderLast4: "" })}>I don’t remember</Chip></div>
              </Field>
              <button type="button" className="mt-5 min-h-11 text-sm font-medium text-primary-ink" aria-expanded={!!showMore[i]}
                onClick={() => setShowMore((s) => ({ ...s, [i]: !s[i] }))}>{showMore[i] ? "− Hide extra details" : "+ Add more details if you have them"}</button>
              {showMore[i] && (
                <>
                  <Field id={`trace${i}`} label="Transaction reference" hint="The bank can look this up. You can still send without it.">
                    <input id={`trace${i}`} disabled={t.traceCode.unknown} className={inputCls()} value={t.traceCode.value}
                      onChange={(e) => upTx(i, { traceCode: { value: e.target.value, unknown: false } })} />
                    <div className="mt-2"><Chip on={t.traceCode.unknown} onClick={() => upTx(i, { traceCode: { value: "", unknown: !t.traceCode.unknown } })}>I don’t know</Chip></div>
                  </Field>
                  <Field id={`note${i}`} label="Transfer note">
                    <input id={`note${i}`} maxLength={210} className={inputCls()} value={t.transferNote} onChange={(e) => upTx(i, { transferNote: e.target.value })} />
                  </Field>
                </>
              )}
            </fieldset>
          ))}

          {d.txs.length < 10 && (
            <button type="button" className="mt-4 min-h-11 text-sm font-medium text-primary-ink" onClick={() => up({ txs: [...d.txs, emptyTx()] })}>+ Add another transaction</button>
          )}
          <Button className="mt-6 w-full" onClick={next1}>Next: where the money went</Button>
          <p className="mt-4 text-center text-sm text-ink-muted">Your draft is saved on this device for 24 hours, without your name or email. <button type="button" className={"inline-flex min-h-11 items-center font-medium text-primary-ink underline"} onClick={() => { clearDraft(); setD(emptyDraft()); }}>Delete draft</button></p>
        </section>
      )}

      {step === 2 && (
        <section aria-labelledby="h2r">
          <button type="button" onClick={() => go(1)} className="min-h-11 text-sm font-medium text-primary-ink">← Transactions</button>
          <div className="mt-2"><Steps at={2} total={6} /></div>
          <h1 id="h2r" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">Where did the money go?</h1>
          <p className="mt-2 text-ink-body">This is the most important information for the bank. If you have a receipt photo, you can mark the receiving account as &ldquo;I don’t know&rdquo;.</p>
          {d.txs.map((t, i) => (
            <fieldset key={i} className={`min-w-0 ${i > 0 ? "mt-8 border-t border-line pt-4" : ""}`}>
              {d.txs.length > 1 && <legend className="pt-2 font-medium">Transaction {i + 1} · {formatVnd(parseAmount(t.amount))}</legend>}
              {i > 0 && (
                <div className="mt-3">
                  <Chip on={t.receivingAccount.value === d.txs[0].receivingAccount.value && t.receivingBank.value === d.txs[0].receivingBank.value && !!d.txs[0].receivingAccount.value}
                    onClick={() => upTx(i, { receivingAccount: { ...d.txs[0].receivingAccount }, receivingBank: { ...d.txs[0].receivingBank }, hasReceipt: d.txs[0].hasReceipt })}>
                    Same recipient as transaction 1
                  </Chip>
                </div>
              )}
              <Field id={`acc${i}`} label="To account" hint="Your bank needs this number to send a support request to the receiving bank." error={errors[`acc${i}`]}>
                <input id={`acc${i}`} inputMode="numeric" autoComplete="off" disabled={t.receivingAccount.unknown}
                  className={`${inputCls(errors[`acc${i}`] && !t.receivingAccount.unknown ? "error" : "default")} tabular-nums tracking-wide`}
                  value={t.receivingAccount.value} placeholder="Receiving account number"
                  onChange={(e) => upTx(i, { receivingAccount: { value: e.target.value.replace(/[^\doO\s]/g, ""), unknown: false } })} />
                <div className="mt-2 flex flex-wrap gap-2">
                  <Chip on={t.receivingAccount.unknown} onClick={() => upTx(i, { receivingAccount: { value: "", unknown: !t.receivingAccount.unknown } })}>I don’t know</Chip>
                  {t.receivingAccount.unknown && <Chip on={t.hasReceipt} onClick={() => upTx(i, { hasReceipt: !t.hasReceipt })}>I have a receipt photo</Chip>}
                </div>
              </Field>
              <Field id={`bank${i}`} label="Receiving bank" hint="Usually shown in your transaction history, next to the recipient's name." error={errors[`bank${i}`]}>
                <input id={`bank${i}`} disabled={t.receivingBank.unknown} className={inputCls(errors[`bank${i}`] ? "error" : "default")}
                  value={t.receivingBank.value} placeholder="For example: Bank B (simulated)"
                  onChange={(e) => upTx(i, { receivingBank: { value: e.target.value, unknown: false } })} />
                <div className="mt-2"><Chip on={t.receivingBank.unknown} onClick={() => upTx(i, { receivingBank: { value: "", unknown: !t.receivingBank.unknown } })}>I don’t know</Chip></div>
              </Field>
            </fieldset>
          ))}
          <Button className="mt-8 w-full" onClick={nextRecv}>Next: what happened</Button>
        </section>
      )}

      {step === 3 && (
        <section aria-labelledby="h2">
          <button type="button" onClick={() => go(2)} className="min-h-11 text-sm font-medium text-primary-ink">← Receiving account</button>
          <div className="mt-2"><Steps at={3} total={6} /></div>
          <h1 id="h2" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">What happened?</h1>
          <Field id="scam" label="Closest to" hint="Helps staff understand the case quickly. If you're not sure, choose “Other”." error={errors.scam}>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Scam type">
              {Object.entries(SCAM_TYPES).map(([k, v]) => <Chip key={k} on={d.scamType === k} onClick={() => up({ scamType: k })}>{v}</Chip>)}
            </div>
          </Field>
          <Field id="desc" label="In a few words" hint="Who contacted you, how, and what they said to make you pay. Telling it here means staff won't have to ask again and again." error={errors.desc}>
            <textarea id="desc" rows={5} maxLength={4000} className={`${inputCls(errors.desc ? "error" : "default")} py-3`} value={d.description}
              onChange={(e) => up({ description: e.target.value })} />
          </Field>
          {otpHits.length > 0 && (
            <Note tone="danger">
              It looks like you typed a code ({otpHits.map((h) => h.value).join(", ")}). Kip never needs your password, PIN or OTP.{" "}
              <button type="button" className="font-semibold underline" onClick={() => up({ description: otpHits.reduce((s, h) => s.replace(h.value, "[removed]"), d.description) })}>Remove this code</button>
            </Note>
          )}
          <Field id="ind" label="How did the scammer contact you?" hint="Optional. The bank uses this to match other cases. Skip it if you don't remember.">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Scammer's contact channel">
              {Object.entries(INDICATOR_KINDS).map(([k, v]) => {
                const on = d.indicators.some((x) => x.kind === k);
                return <Chip key={k} on={on} onClick={() => up({ indicators: on ? d.indicators.filter((x) => x.kind !== k) : [...d.indicators, { kind: k, value: "" }] })}>{v.label}</Chip>;
              })}
            </div>
            {d.indicators.map((x, j) => (
              <div key={j} className="mt-3">
                <label htmlFor={`ind${j}`} className="text-sm font-medium">{INDICATOR_KINDS[x.kind]?.label}</label>
                <div className="mt-1 flex gap-2">
                  <input id={`ind${j}`} maxLength={200} autoComplete="off" className={inputCls()} placeholder={INDICATOR_KINDS[x.kind]?.placeholder}
                    value={x.value} onChange={(e) => up({ indicators: d.indicators.map((y, k) => (k === j ? { ...y, value: e.target.value } : y)) })} />
                  <button type="button" aria-label="Remove this line" className="min-h-11 min-w-11 rounded-md text-ink-muted ring-1 ring-line"
                    onClick={() => up({ indicators: d.indicators.filter((_, k) => k !== j) })}>×</button>
                </div>
              </div>
            ))}
            {d.indicators.some((x) => x.kind === "url") && (
              <Note tone="danger">Do not open this link again. Copy the text only; don’t click it.</Note>
            )}
            {d.indicators.length > 0 && d.indicators.length < 10 && (
              <button type="button" className="mt-2 min-h-11 text-sm font-medium text-primary-ink"
                onClick={() => up({ indicators: [...d.indicators, { kind: d.indicators[d.indicators.length - 1].kind, value: "" }] })}>+ Add another line</button>
            )}
          </Field>
          <Button className="mt-8 w-full" onClick={next2}>Next: you and your bank</Button>
        </section>
      )}

      {step === 4 && (
        <section aria-labelledby="h2b">
          <button type="button" onClick={() => go(3)} className="min-h-11 text-sm font-medium text-primary-ink">← What happened</button>
          <div className="mt-2"><Steps at={4} total={6} /></div>
          <h1 id="h2b" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">You and your bank</h1>
          <p className="mt-2 text-ink-body">Three short questions so staff know who you have already told.</p>
          <Field id="filed" label="Who are you reporting for?" hint="If you report for someone else, the bank will need to contact the account holder.">
            <div className="flex flex-wrap gap-2">
              <Chip on={d.filedBy === "self"} onClick={() => up({ filedBy: "self" })}>For myself</Chip>
              <Chip on={d.filedBy === "on_behalf"} onClick={() => up({ filedBy: "on_behalf" })}>For a family member</Chip>
            </div>
          </Field>
          {d.filedBy === "on_behalf" && (
            <>
              <Field id="owner" label="Account holder's name" error={errors.owner}>
                <input id="owner" className={inputCls(errors.owner ? "error" : "default")} value={d.ownerName} onChange={(e) => up({ ownerName: e.target.value })} />
              </Field>
              <Field id="relation" label="How are you related to the account holder?" error={errors.relation}>
                <div className="flex flex-wrap gap-2">{Object.entries(RELATIONS).map(([k, v]) => <Chip key={k} on={d.relation === k} onClick={() => up({ relation: k })}>{v}</Chip>)}</div>
              </Field>
              <Note tone="info">The bank will need to contact the account holder before accepting the case.</Note>
            </>
          )}
          <Field id="called" label="Have you called your bank's hotline?" hint="Kip does not replace the call. Your bank needs to know as soon as possible.">
            <div className="flex flex-wrap gap-2">
              {([["yes", "Yes"], ["no", "Not yet"]] as const).map(([k, v]) => <Chip key={k} on={d.bankCalled === k} onClick={() => up({ bankCalled: k })}>{v}</Chip>)}
            </div>
          </Field>
          {d.bankCalled === "yes" && (
            <Field id="callref" label="Call reference (if the hotline gave one)" hint="Optional. Letters and digits only. Never enter an OTP or password." error={errors.callref}>
              <input id="callref" maxLength={40} autoComplete="off" className={inputCls(errors.callref ? "error" : "default")} value={d.callRef} onChange={(e) => up({ callRef: e.target.value })} />
            </Field>
          )}
          {d.bankCalled === "no" && (
            <Note tone="danger">Call your bank now, before or while you fill this in. <Link href="/urgent" className="font-medium underline">Official bank hotlines</Link></Note>
          )}
          <Field id="police" label="Have you reported it to the police?" hint="The bank may ask about this. You can send the case either way.">
            <div className="flex flex-wrap gap-2">
              {([["yes", "Yes"], ["no", "Not yet"], ["unknown", "Not sure"]] as const).map(([k, v]) => <Chip key={k} on={d.reportedToPolice === k} onClick={() => up({ reportedToPolice: k })}>{v}</Chip>)}
            </div>
          </Field>
          <Button className="mt-8 w-full" onClick={nextWho}>Review your information</Button>
        </section>
      )}

      {step === 5 && (
        <section aria-labelledby="h3">
          <button type="button" onClick={() => go(4)} className="min-h-11 text-sm font-medium text-primary-ink">← You and your bank</button>
          <div className="mt-2"><Steps at={5} total={6} /></div>
          <h1 id="h3" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">You have enough to call</h1>
          <p className="mt-2 text-ink-body">Read this card when you call your bank’s hotline.</p>
          <div className="relative mt-5 rounded-2xl bg-surface px-5 py-5 ring-1 ring-line">
            {d.txs.map((t, i) => (
              <dl key={i} className={`text-[15px] ${i > 0 ? "mt-4 border-t border-dashed border-line-strong pt-4" : ""}`}>
                {[
                  ["Amount", formatVnd(parseAmount(t.amount))],
                  ["Paid by", CHANNELS[t.channel] ?? "Other"],
                  ["When", `${t.timeUnknown ? "time not remembered" : t.time}, ${t.date.split("-").reverse().join("/")}`],
                  ["To account", t.receivingAccount.unknown ? (t.hasReceipt ? "Unknown, receipt photo attached" : "Unknown") : groupAccount(t.receivingAccount.value.replace(/\s/g, ""))],
                  ["Receiving bank", t.receivingBank.unknown ? "Unknown, the bank can look it up" : t.receivingBank.value],
                  ["Transaction reference", t.traceCode.unknown || !t.traceCode.value ? "Unknown, the bank can look it up" : t.traceCode.value],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-dashed border-line py-2 last:border-0">
                    <dt className="text-ink-muted">{k}</dt><dd className="text-right font-semibold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            ))}
            <p className="mt-3 border-t border-dashed border-line-strong pt-3 text-sm text-ink-body">{SCAM_TYPES[d.scamType]}: {d.description}</p>
            {d.indicators.some((x) => x.value.trim().length >= 2) && (
              <p className="mt-2 text-sm text-ink-body">The scammer contacted you via: {d.indicators.filter((x) => x.value.trim().length >= 2).map((x) => `${INDICATOR_KINDS[x.kind]?.label} ${x.value.trim()}`).join("; ")}</p>
            )}
          </div>
          <p className="mt-4 text-sm text-ink-muted">This card is not sent anywhere until you press send.</p>
          <Note tone="info">Sending to Kip does not notify your bank or the police. In this demo, only you can see the case, in both roles. <Link href="/about#privacy" className="font-medium underline">What is stored and for how long</Link></Note>
          <Button className="mt-6 w-full" onClick={() => go(6)}>Send to Kip for the bank to review</Button>
          <Link href="/urgent" className="mt-3 flex min-h-12 items-center justify-center text-sm font-medium text-primary-ink">Just use this card, don’t send yet</Link>
        </section>
      )}

      {step === 6 && (
        <section aria-labelledby="h4">
          <button type="button" onClick={() => go(5)} className="min-h-11 text-sm font-medium text-primary-ink">← Summary card</button>
          <div className="mt-2"><Steps at={6} total={6} /></div>
          <h1 id="h4" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">Verify your email, then send</h1>
          <SendSteps at={1} />
          <Field id="name" label="Your name" hint="So staff know what to call you when they get in touch." error={errors.name}>
            <input id="name" autoComplete="name" className={inputCls(errors.name ? "error" : "default")} value={d.contactName} onChange={(e) => up({ contactName: e.target.value })} />
          </Field>
          <Field id="email" label="Email" error={errors.email}>
            <input id="email" type="email" autoComplete="email" className={inputCls(errors.email ? "error" : d.email && !errors.email ? "ok" : "default")}
              value={d.email} onChange={(e) => up({ email: e.target.value })} />
          </Field>
          <div className="mt-5 rounded-2xl bg-surface px-5 py-5 ring-1 ring-line text-sm leading-relaxed text-ink-body">
            <p className="font-medium text-ink">This email is only used to</p>
            <ul className="mt-1 list-disc pl-5"><li>send a 6-digit code confirming you can use this email before the case is sent</li><li>give the bank a way to contact you</li></ul>
            <p className="mt-2">The demo does not send update emails. To view the case on another device, create a recovery code on the case page after sending.</p>
            <p className="mt-2">This does not verify your identity or account ownership; your bank does that. The demo sends no real email: the code is in the <Link href="/inbox" target="_blank" className="font-medium text-primary-ink underline">simulated inbox</Link>.</p>
          </div>
          <Field id="shared" label="Are you using someone else's device?">
            <div className="flex gap-2">
              <Chip on={d.sharedDevice === "no"} onClick={() => up({ sharedDevice: "no" })}>My own device</Chip>
              <Chip on={d.sharedDevice === "yes"} onClick={() => up({ sharedDevice: "yes" })}>Shared device</Chip>
            </div>
          </Field>
          {d.sharedDevice === "yes" && <Note tone="info">On a shared device, Kip saves no draft and has deleted the old one. If you reload the page, you will need to enter everything again.</Note>}
          <label className="mt-6 flex items-start gap-3 text-[15px] leading-relaxed">
            <input type="checkbox" className="mt-1 size-5 accent-[var(--primary-ink)]" checked={d.commitment} onChange={(e) => up({ commitment: e.target.checked })} />
            <span>I confirm this information is correct to the best of my knowledge.</span>
          </label>
          {errors.commit && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{errors.commit}</p>}
          {serverError && <Note tone="danger">{serverError}</Note>}
          <Button className="mt-6 w-full" onClick={sendCode} disabled={busy}>{busy ? "Sending code…" : "Send code to my email"}</Button>
        </section>
      )}

      {step === 7 && (
        <section aria-labelledby="h5">
          <button type="button" onClick={() => go(6)} className="min-h-11 text-sm font-medium text-primary-ink">← Change email</button>
          <div className="mt-2"><Steps at={6} total={6} /></div>
          <h1 id="h5" className="mt-4 text-[26px] font-medium leading-[1.25] tracking-tight">Enter the 6-digit code</h1>
          <SendSteps at={2} sentAt={codeSentAt} />
          <p className="mt-4 text-ink-body">The code was sent to <b>{d.email}</b>. In the demo, open the <Link href="/inbox" target="_blank" className="font-medium text-primary-ink underline">simulated inbox</Link> to see it.</p>
          <label htmlFor="code" className="sr-only">6-digit code</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setCodeState("typing"); }}
            className={`${inputCls(codeState === "typing" ? "default" : "error")} mt-5 text-center text-3xl font-semibold tracking-[0.5em]`} aria-invalid={codeState !== "typing"} />
          {codeState === "wrong" && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">That code is not right. Check the latest email. Your case has not been sent.</p>}
          {codeState === "expired" && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">The code expired after 10 minutes. Press &ldquo;Resend code&rdquo;. Your case has not been sent.</p>}
          {codeState === "locked" && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">Wrong code 5 times. Press &ldquo;Resend code&rdquo; to get a new one. Your case has not been sent.</p>}
          <Note>Do not read this code to anyone, including people who say they are from a bank or from Kip.</Note>
          {serverError && <Note tone="danger">{serverError}</Note>}
          <Button className="mt-6 w-full" onClick={verify} disabled={busy || code.length !== 6}>{busy ? "Sending case…" : "Verify and send case"}</Button>
          <button type="button" onClick={resend} disabled={busy} className="mt-3 flex min-h-12 w-full items-center justify-center text-sm font-medium text-primary-ink">Resend code</button>
        </section>
      )}
    </main>
  );
}

const hhmm = (t: number) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date(t));

/** Ba việc thật khi gửi hồ sơ, theo đúng thứ tự máy chủ làm. Mốc chỉ đánh dấu xong khi việc đó đã xảy ra. */
function SendSteps({ at, sentAt }: { at: 1 | 2; sentAt?: number | null }) {
  const rows = [
    { label: "Kip sends a 6-digit code to your email", note: at === 2 && sentAt ? `Sent at ${hhmm(sentAt)}, valid until ${hhmm(sentAt + 10 * 60_000)}` : "The code is valid for 10 minutes" },
    { label: "You enter the code to verify your email", note: "It only confirms you can use this email; it does not verify your identity" },
    { label: "Your case is sent to Kip and the bank can see it", note: "Before this step, your case has not been sent anywhere" },
  ];
  return (
    <ol aria-label="Steps to send your case" className="mt-4 space-y-2 rounded-xl bg-container px-4 py-3">
      {rows.map((r, i) => {
        const done = i < at - 1;
        const current = i === at - 1;
        return (
          <li key={r.label} aria-current={current ? "step" : undefined} className="flex gap-3">
            <span aria-hidden="true" className={`mt-0.5 flex size-6 flex-none items-center justify-center rounded-full text-xs font-medium ${done ? "bg-primary-ink text-white" : current ? "bg-primary text-on-primary" : "bg-surface text-ink-muted ring-1 ring-line-strong"}`}>{done ? "✓" : i + 1}</span>
            <span className="min-w-0 text-sm"><span className={`block ${current ? "font-medium text-ink" : done ? "text-ink" : "text-ink-muted"}`}>{r.label}</span><span className="block text-ink-muted">{r.note}</span></span>
          </li>
        );
      })}
    </ol>
  );
}
