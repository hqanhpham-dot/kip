"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Back, Button, Chip, Field, Note, Steps, inputCls } from "@/components/ui";
import { callRefOk } from "@/domain/call-ref";
import { findOtpLike } from "@/domain/sensitive-input";
import { TRANSITIONS } from "@/domain/case-state";
import { labels } from "@/lib/case-types";
import { useLang } from "@/components/lang-provider";
import { type T, tFor } from "@/lib/i18n";
import { formatVnd, groupAccount } from "@/lib/format";
import { getDemoSession } from "@/lib/demo-session";
import { CALLED_KEY, clearDraft, emptyDraft, emptyTx, loadDraft, parseAmount, sampleDraft, saveDraft, type DraftForm, type TxForm } from "./draft";

/** Giờ hiện tại, gọi trong hàm xử lý sự kiện (không gọi lúc render). */
const nowMs = () => Date.now();

type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** Câu khách thấy ở bước T1 khi dùng giao diện tiếng Việt (bản tiếng Anh: TRANSITIONS.T1.customerText). */
const T1_TEXT_VI = "Vụ việc của bạn đã được gửi lên Kip. Ngân hàng chưa xác nhận.";
const PLACEHOLDER = { txs: [], indicators: [], description: "", email: "", updatedAt: 0 } as unknown as DraftForm;
type Errors = Record<string, string>;

/** Bước 1: số tiền, lúc nào, tài khoản của bạn. */
function validateTx(t: TxForm, i: number, tr: T): Errors {
  const e: Errors = {};
  if (parseAmount(t.amount) <= 0) e[`amount${i}`] = tr("Enter the amount you sent.", "Nhập số tiền bạn đã chuyển.");
  if (!t.date) e[`date${i}`] = tr("Choose the transfer date.", "Chọn ngày chuyển tiền.");
  if (!t.timeUnknown && !/^\d{2}:\d{2}$/.test(t.time)) e[`time${i}`] = tr("Enter the time, or choose \u201cI don’t remember the exact time\u201d.", "Nhập giờ chuyển, hoặc chọn “Tôi không nhớ giờ chính xác”.");
  if (!t.senderUnknown && !/^\d{4}$/.test(t.senderLast4)) e[`last4${i}`] = tr("Enter the last 4 digits of your account, or choose \u201cI don’t remember\u201d.", "Nhập 4 số cuối tài khoản của bạn, hoặc chọn “Tôi không nhớ”.");
  return e;
}

/** Bước 2: tài khoản nhận tiền. */
function validateRecv(t: TxForm, i: number, tr: T): Errors {
  const e: Errors = {};
  if (!t.receivingAccount.unknown) {
    const v = t.receivingAccount.value.replace(/\s/g, "");
    if (/[oO]/.test(v)) e[`acc${i}`] = tr("Account numbers contain digits only. You may have typed the letter O instead of 0.", "Số tài khoản chỉ gồm chữ số. Có thể bạn đã gõ chữ O thay vì số 0.");
    else if (!/^\d{6,19}$/.test(v)) e[`acc${i}`] = tr("Account numbers have 6 to 19 digits only.", "Số tài khoản chỉ có từ 6 đến 19 chữ số.");
  } else if (!t.hasReceipt) {
    e[`acc${i}`] = tr("The bank needs at least the receiving account number or a receipt photo. Your draft is still saved.", "Ngân hàng cần ít nhất số tài khoản nhận tiền hoặc ảnh biên lai. Bản nháp của bạn vẫn được lưu.");
  }
  if (!t.receivingBank.unknown && t.receivingBank.value.trim().length < 2) e[`bank${i}`] = tr("Enter the receiving bank, or choose \u201cI don’t know\u201d.", "Nhập ngân hàng nhận tiền, hoặc chọn “Tôi không biết”.");
  return e;
}

export default function KhaiBao() {
  const router = useRouter();
  const lang = useLang();
  const t = tFor(lang);
  const L = labels(lang);
  const tr = t;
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
      setDraft(sampleDraft(lang)); setIsSample(true);
    } else {
      const fresh = emptyDraft();
      try { if (localStorage.getItem(CALLED_KEY)) fresh.bankCalled = "yes"; } catch { /* bỏ qua */ }
      setDraft(existing ?? fresh);
    }
  }, [lang]);
  useEffect(() => { if (loaded) saveDraft(d); }, [d, loaded]);

  const up = (patch: Partial<DraftForm>) => setD((x) => ({ ...x, ...patch }));
  const upTx = (i: number, patch: Partial<TxForm>) => setD((x) => ({ ...x, txs: x.txs.map((t, j) => (j === i ? { ...t, ...patch } : t)) }));
  const otpHits = useMemo(() => findOtpLike(d.description), [d.description]);
  const go = (s: Step) => { setErrors({}); setServerError(null); setStep(s); window.scrollTo(0, 0); };

  function next1() {
    const e = Object.assign({}, ...d.txs.map((x, i) => validateTx(x, i, t)));
    setErrors(e);
    if (Object.keys(e).length === 0) go(2);
  }
  function nextRecv() {
    const e = Object.assign({}, ...d.txs.map((x, i) => validateRecv(x, i, t)));
    setErrors(e);
    if (Object.keys(e).length === 0) go(3);
  }
  function next2() {
    const e: Errors = {};
    if (!d.scamType) e.scam = t("Choose the closest type. If you're not sure, choose “Other”.", "Chọn kiểu gần nhất. Nếu không chắc, chọn “Khác”.");
    if (d.description.trim().length < 10) e.desc = t("Briefly say what happened (at least 10 characters).", "Kể ngắn gọn chuyện đã xảy ra (ít nhất 10 ký tự).");
    setErrors(e);
    if (Object.keys(e).length === 0) go(4);
  }
  function nextWho() {
    const e: Errors = {};
    if (d.filedBy === "on_behalf") {
      if (d.ownerName.trim().length < 2) e.owner = t("Enter the account holder's name.", "Nhập tên chủ tài khoản.");
      if (!d.relation) e.relation = t("Choose how you are related to the account holder.", "Chọn quan hệ của bạn với chủ tài khoản.");
    }
    if (d.bankCalled === "yes" && d.callRef.trim() && !callRefOk(d.callRef)) e.callref = t("Use letters, digits, dots and dashes only, up to 40 characters.", "Chỉ dùng chữ, số, dấu chấm và gạch ngang, tối đa 40 ký tự.");
    setErrors(e);
    if (Object.keys(e).length === 0) go(5);
  }

  async function sendCode() {
    const e: Errors = {};
    if (d.contactName.trim().length < 2) e.name = t("Enter a name the bank can call you by.", "Nhập tên để ngân hàng gọi bạn.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email.trim())) e.email = t("That email doesn't look right, e.g. name@example.com.", "Email chưa đúng dạng, ví dụ ten@example.com.");
    if (!d.commitment) e.commit = t("Please confirm the information is correct before sending.", "Hãy xác nhận thông tin là đúng trước khi gửi.");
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
      setCode(""); setCodeState("typing"); setCodeSentAt(nowMs());
      go(7);
    } catch (err) {
      const msg = (err as { message?: string }).message ?? "";
      setServerError(msg.includes("too_many_requests")
        ? t("You have asked for a code more than 5 times in an hour. Please try again later.", "Bạn đã yêu cầu mã quá 5 lần trong một giờ. Hãy thử lại sau.")
        : t("Could not save the case. Check your connection and try again. Your draft is still on this device.", "Chưa lưu được vụ việc. Kiểm tra kết nối rồi thử lại. Bản nháp vẫn nằm trên máy này."));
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
        p_customer_text: lang === "vi" ? T1_TEXT_VI : TRANSITIONS.T1.customerText, p_payload: {}, p_submit_key: d.submitKey,
      });
      if (tErr) throw tErr;
      const id = d.caseId;
      clearDraft();
      router.push(`/case/${id}?moi=1`);
    } catch {
      setServerError(t("Could not send. Your case has not been sent to Kip. Please try again.", "Chưa gửi được. Vụ việc của bạn chưa được gửi lên Kip. Hãy thử lại."));
    } finally { setBusy(false); }
  }

  async function resend() {
    setBusy(true);
    try {
      const { sb } = await getDemoSession();
      const { error } = await sb.rpc("request_email_code", { p_email: d.email.trim() });
      if (error) throw error;
      setCode(""); setCodeState("typing"); setCodeSentAt(nowMs());
    } catch (err) {
      setServerError(((err as { message?: string }).message ?? "").includes("too_many_requests")
        ? t("You have asked for a code more than 5 times in an hour. Please try again later.", "Bạn đã yêu cầu mã quá 5 lần trong một giờ. Hãy thử lại sau.") : t("Could not resend the code. Try again later.", "Chưa gửi lại được mã. Hãy thử lại sau."));
    } finally { setBusy(false); }
  }

  if (!loaded) return <main className="mx-auto min-h-[100svh] w-full max-w-md flex-1 px-5 pt-6" aria-busy="true"><div className="h-6 w-40 animate-pulse rounded bg-sunk" /><div className="mt-6 h-8 w-64 animate-pulse rounded bg-sunk" /><div className="mt-6 h-12 animate-pulse rounded bg-sunk" /><div className="mt-4 h-12 animate-pulse rounded bg-sunk" /></main>;

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 pb-16 pt-4">
      {step === 1 && (
        <section aria-labelledby="h1">
          <Back href="/urgent">{t("Urgent steps", "Việc cần làm ngay")}</Back>
          <div className="mt-2"><Steps at={1} total={6} /></div>
          <h1 id="h1" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">{t("How did you send the money?", "Bạn đã chuyển tiền như thế nào?")}</h1>
          <p className="mt-2 text-ink-body">{t("Open the transaction history in your banking app to copy the details. If you don’t know something, choose “I don’t know”.", "Mở lịch sử giao dịch trong ứng dụng ngân hàng để chép thông tin. Mục nào không biết, chọn “Tôi không biết”.")}</p>
          {isSample
            ? <Note tone="info">{t("Sample data is filled in, and all of it is fake. Click through each step and change anything you like.", "Dữ liệu mẫu đã điền sẵn, tất cả đều là giả. Bấm qua từng bước và sửa tùy ý.")}</Note>
            : <Note>{t("This is a demo. Do not enter your real information. Demo data is deleted after 30 days without use.", "Đây là bản demo. Đừng nhập thông tin thật của bạn. Dữ liệu demo tự xóa sau 30 ngày không dùng.")} <Link href="/report?sample=1" onClick={() => { setDraft(sampleDraft(lang)); setIsSample(true); }} className="font-medium underline">{t("Use sample data", "Dùng dữ liệu mẫu")}</Link></Note>}

          {d.txs.map((t, i) => (
            <fieldset key={i} className={`min-w-0 ${i > 0 ? "mt-8 border-t border-line pt-4" : ""}`}>
              {d.txs.length > 1 && (
                <legend className="flex w-full items-center justify-between pt-2 font-medium">
                  {tr("Transaction", "Giao dịch")} {i + 1}
                  <button type="button" className="text-sm font-medium text-danger-ink" onClick={() => up({ txs: d.txs.filter((_, j) => j !== i) })}>{tr("Remove this transaction", "Bỏ giao dịch này")}</button>
                </legend>
              )}
              <Field id={`amount${i}`} label={tr("Amount", "Số tiền")} hint={tr("The bank uses the amount and time to find the right transaction.", "Ngân hàng dựa vào số tiền và thời gian để tìm đúng giao dịch.")} error={errors[`amount${i}`]}>
                <div className="relative">
                  <input id={`amount${i}`} inputMode="numeric" autoComplete="off" className={`${inputCls(errors[`amount${i}`] ? "error" : "default")} pr-10 text-lg font-semibold`}
                    value={t.amount ? new Intl.NumberFormat(lang === "vi" ? "vi-VN" : "en-US").format(parseAmount(t.amount)) : ""} placeholder={tr("12,500,000", "12.500.000")}
                    onChange={(e) => upTx(i, { amount: e.target.value.replace(/\D/g, "") })} aria-invalid={!!errors[`amount${i}`]} />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-muted">{tr("VND", "đ")}</span>
                </div>
              </Field>
              <Field id={`channel${i}`} label={tr("Paid by", "Hình thức chuyển")}>
                <div className="flex flex-wrap gap-2" role="group" aria-label={tr("Payment method", "Hình thức chuyển")}>
                  {Object.entries(L.CHANNELS).map(([k, v]) => <Chip key={k} on={t.channel === k} onClick={() => upTx(i, { channel: k })}>{v}</Chip>)}
                </div>
              </Field>
              <Field id={`date${i}`} label={tr("When", "Thời gian")} hint={tr("An approximate time is fine. If you don't remember, press the button below.", "Nhớ gần đúng cũng được. Nếu không nhớ, bấm nút bên dưới.")} error={errors[`date${i}`] ?? errors[`time${i}`]}>
                <div className="flex gap-2">
                  <input id={`date${i}`} type="date" className={`${inputCls()} min-w-0`} value={t.date} onChange={(e) => upTx(i, { date: e.target.value })} />
                  <input aria-label={tr("Time", "Giờ")} type="time" disabled={t.timeUnknown} className={`${inputCls(errors[`time${i}`] ? "error" : "default")} max-w-32`} value={t.time} onChange={(e) => upTx(i, { time: e.target.value })} />
                </div>
                <div className="mt-2"><Chip on={t.timeUnknown} onClick={() => upTx(i, { timeUnknown: !t.timeUnknown, time: "" })}>{tr("I don’t remember the exact time", "Tôi không nhớ giờ chính xác")}</Chip></div>
              </Field>
              <Field id={`last4${i}`} label={tr("Last 4 digits of your account", "4 số cuối tài khoản của bạn")} hint={tr("Helps your bank find the account you paid from. Check your banking app or card. If you don't remember, the bank can still look it up.", "Giúp ngân hàng tìm tài khoản bạn đã dùng để chuyển. Xem trong ứng dụng ngân hàng hoặc trên thẻ. Nếu không nhớ, ngân hàng vẫn tra được.")} error={errors[`last4${i}`]}>
                <input id={`last4${i}`} inputMode="numeric" maxLength={4} disabled={t.senderUnknown} className={`${inputCls(errors[`last4${i}`] ? "error" : "default")} max-w-32 tracking-widest`}
                  value={t.senderLast4} onChange={(e) => upTx(i, { senderLast4: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
                <div className="mt-2"><Chip on={!!t.senderUnknown} onClick={() => upTx(i, { senderUnknown: !t.senderUnknown, senderLast4: "" })}>{tr("I don’t remember", "Tôi không nhớ")}</Chip></div>
              </Field>
              <button type="button" className="mt-5 min-h-11 text-sm font-medium text-primary-ink" aria-expanded={!!showMore[i]}
                onClick={() => setShowMore((s) => ({ ...s, [i]: !s[i] }))}>{showMore[i] ? tr("− Hide extra details", "− Ẩn thông tin thêm") : tr("+ Add more details if you have them", "+ Thêm thông tin nếu bạn có")}</button>
              {showMore[i] && (
                <>
                  <Field id={`trace${i}`} label={tr("Transaction reference", "Mã giao dịch")} hint={tr("The bank can look this up. You can still send without it.", "Ngân hàng tra được mã này. Không có vẫn gửi được.")}>
                    <input id={`trace${i}`} disabled={t.traceCode.unknown} className={inputCls()} value={t.traceCode.value}
                      onChange={(e) => upTx(i, { traceCode: { value: e.target.value, unknown: false } })} />
                    <div className="mt-2"><Chip on={t.traceCode.unknown} onClick={() => upTx(i, { traceCode: { value: "", unknown: !t.traceCode.unknown } })}>{tr("I don’t know", "Tôi không biết")}</Chip></div>
                  </Field>
                  <Field id={`note${i}`} label={tr("Transfer note", "Nội dung chuyển khoản")}>
                    <input id={`note${i}`} maxLength={210} className={inputCls()} value={t.transferNote} onChange={(e) => upTx(i, { transferNote: e.target.value })} />
                  </Field>
                </>
              )}
            </fieldset>
          ))}

          {d.txs.length < 10 && (
            <button type="button" className="mt-4 min-h-11 text-sm font-medium text-primary-ink" onClick={() => up({ txs: [...d.txs, emptyTx()] })}>{t("+ Add another transaction", "+ Thêm giao dịch khác")}</button>
          )}
          <Button className="mt-6 w-full" onClick={next1}>{t("Next: where the money went", "Tiếp: tiền đã chuyển đến đâu")}</Button>
          <p className="mt-4 text-center text-sm text-ink-muted">{t("Your draft is saved on this device for 24 hours, without your name or email.", "Bản nháp được lưu trên máy này trong 24 giờ, không kèm tên hay email.")} <button type="button" className={"inline-flex min-h-11 items-center font-medium text-primary-ink underline"} onClick={() => { clearDraft(); setD(emptyDraft()); }}>{t("Delete draft", "Xóa bản nháp")}</button></p>
        </section>
      )}

      {step === 2 && (
        <section aria-labelledby="h2r">
          <button type="button" onClick={() => go(1)} className="min-h-11 text-sm font-medium text-primary-ink">{t("← Transactions", "← Giao dịch")}</button>
          <div className="mt-2"><Steps at={2} total={6} /></div>
          <h1 id="h2r" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">{t("Where did the money go?", "Tiền đã chuyển đến đâu?")}</h1>
          <p className="mt-2 text-ink-body">{t("This is the most important information for the bank. If you have a receipt photo, you can mark the receiving account as “I don’t know”.", "Đây là thông tin quan trọng nhất với ngân hàng. Nếu có ảnh biên lai, bạn có thể chọn “Tôi không biết” ở mục tài khoản nhận.")}</p>
          {d.txs.map((t, i) => (
            <fieldset key={i} className={`min-w-0 ${i > 0 ? "mt-8 border-t border-line pt-4" : ""}`}>
              {d.txs.length > 1 && <legend className="pt-2 font-medium">{tr("Transaction", "Giao dịch")} {i + 1} · {formatVnd(parseAmount(t.amount), lang)}</legend>}
              {i > 0 && (
                <div className="mt-3">
                  <Chip on={t.receivingAccount.value === d.txs[0].receivingAccount.value && t.receivingBank.value === d.txs[0].receivingBank.value && !!d.txs[0].receivingAccount.value}
                    onClick={() => upTx(i, { receivingAccount: { ...d.txs[0].receivingAccount }, receivingBank: { ...d.txs[0].receivingBank }, hasReceipt: d.txs[0].hasReceipt })}>
                    {tr("Same recipient as transaction 1", "Cùng người nhận với giao dịch 1")}
                  </Chip>
                </div>
              )}
              <Field id={`acc${i}`} label={tr("To account", "Tài khoản nhận tiền")} hint={tr("Your bank needs this number to send a support request to the receiving bank.", "Ngân hàng của bạn cần số này để gửi đề nghị hỗ trợ sang ngân hàng nhận tiền.")} error={errors[`acc${i}`]}>
                <input id={`acc${i}`} inputMode="numeric" autoComplete="off" disabled={t.receivingAccount.unknown}
                  className={`${inputCls(errors[`acc${i}`] && !t.receivingAccount.unknown ? "error" : "default")} tabular-nums tracking-wide`}
                  value={t.receivingAccount.value} placeholder={tr("Receiving account number", "Số tài khoản nhận tiền")}
                  onChange={(e) => upTx(i, { receivingAccount: { value: e.target.value.replace(/[^\doO\s]/g, ""), unknown: false } })} />
                <div className="mt-2 flex flex-wrap gap-2">
                  <Chip on={t.receivingAccount.unknown} onClick={() => upTx(i, { receivingAccount: { value: "", unknown: !t.receivingAccount.unknown } })}>{tr("I don’t know", "Tôi không biết")}</Chip>
                  {t.receivingAccount.unknown && <Chip on={t.hasReceipt} onClick={() => upTx(i, { hasReceipt: !t.hasReceipt })}>{tr("I have a receipt photo", "Tôi có ảnh biên lai")}</Chip>}
                </div>
              </Field>
              <Field id={`bank${i}`} label={tr("Receiving bank", "Ngân hàng nhận tiền")} hint={tr("Usually shown in your transaction history, next to the recipient's name.", "Thường ghi trong lịch sử giao dịch, cạnh tên người nhận.")} error={errors[`bank${i}`]}>
                <input id={`bank${i}`} disabled={t.receivingBank.unknown} className={inputCls(errors[`bank${i}`] ? "error" : "default")}
                  value={t.receivingBank.value} placeholder={tr("For example: Bank B (simulated)", "Ví dụ: Ngân hàng B (mô phỏng)")}
                  onChange={(e) => upTx(i, { receivingBank: { value: e.target.value, unknown: false } })} />
                <div className="mt-2"><Chip on={t.receivingBank.unknown} onClick={() => upTx(i, { receivingBank: { value: "", unknown: !t.receivingBank.unknown } })}>{tr("I don’t know", "Tôi không biết")}</Chip></div>
              </Field>
            </fieldset>
          ))}
          <Button className="mt-8 w-full" onClick={nextRecv}>{t("Next: what happened", "Tiếp: chuyện đã xảy ra")}</Button>
        </section>
      )}

      {step === 3 && (
        <section aria-labelledby="h2">
          <button type="button" onClick={() => go(2)} className="min-h-11 text-sm font-medium text-primary-ink">{t("← Receiving account", "← Tài khoản nhận")}</button>
          <div className="mt-2"><Steps at={3} total={6} /></div>
          <h1 id="h2" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">{t("What happened?", "Chuyện gì đã xảy ra?")}</h1>
          <Field id="scam" label={t("Closest to", "Gần nhất với")} hint={t("Helps staff understand the case quickly. If you're not sure, choose “Other”.", "Giúp nhân viên hiểu nhanh vụ việc. Nếu không chắc, chọn “Khác”.")} error={errors.scam}>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("Scam type", "Kiểu lừa đảo")}>
              {Object.entries(L.SCAM_TYPES).map(([k, v]) => <Chip key={k} on={d.scamType === k} onClick={() => up({ scamType: k })}>{v}</Chip>)}
            </div>
          </Field>
          <Field id="desc" label={t("In a few words", "Kể ngắn gọn")} hint={t("Who contacted you, how, and what they said to make you pay. Telling it here means staff won't have to ask again and again.", "Ai liên lạc với bạn, qua đâu, và họ nói gì để bạn chuyển tiền. Kể ở đây thì nhân viên không phải hỏi đi hỏi lại.")} error={errors.desc}>
            <textarea id="desc" rows={5} maxLength={4000} className={`${inputCls(errors.desc ? "error" : "default")} py-3`} value={d.description}
              onChange={(e) => up({ description: e.target.value })} />
          </Field>
          {otpHits.length > 0 && (
            <Note tone="danger">
              {t("It looks like you typed a code", "Có vẻ bạn đã gõ một mã")} ({otpHits.map((h) => h.value).join(", ")}). {t("Kip never needs your password, PIN or OTP.", "Kip không bao giờ cần mật khẩu, mã PIN hay mã OTP của bạn.")}{" "}
              <button type="button" className="font-semibold underline" onClick={() => up({ description: otpHits.reduce((s, h) => s.replace(h.value, t("[removed]", "[đã xóa]")), d.description) })}>{t("Remove this code", "Xóa mã này")}</button>
            </Note>
          )}
          <Field id="ind" label={t("How did the scammer contact you?", "Người lừa đảo liên lạc với bạn qua đâu?")} hint={t("Optional. The bank uses this to match other cases. Skip it if you don't remember.", "Không bắt buộc. Ngân hàng dùng thông tin này để đối chiếu với các vụ việc khác. Không nhớ thì bỏ qua.")}>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("Scammer's contact channel", "Kênh người lừa đảo đã dùng")}>
              {Object.entries(L.INDICATOR_KINDS).map(([k, v]) => {
                const on = d.indicators.some((x) => x.kind === k);
                return <Chip key={k} on={on} onClick={() => up({ indicators: on ? d.indicators.filter((x) => x.kind !== k) : [...d.indicators, { kind: k, value: "" }] })}>{v.label}</Chip>;
              })}
            </div>
            {d.indicators.map((x, j) => (
              <div key={j} className="mt-3">
                <label htmlFor={`ind${j}`} className="text-sm font-medium">{L.INDICATOR_KINDS[x.kind]?.label}</label>
                <div className="mt-1 flex gap-2">
                  <input id={`ind${j}`} maxLength={200} autoComplete="off" className={inputCls()} placeholder={L.INDICATOR_KINDS[x.kind]?.placeholder}
                    value={x.value} onChange={(e) => up({ indicators: d.indicators.map((y, k) => (k === j ? { ...y, value: e.target.value } : y)) })} />
                  <button type="button" aria-label={t("Remove this line", "Xóa dòng này")} className="min-h-11 min-w-11 rounded-md text-ink-muted ring-1 ring-line"
                    onClick={() => up({ indicators: d.indicators.filter((_, k) => k !== j) })}>×</button>
                </div>
              </div>
            ))}
            {d.indicators.some((x) => x.kind === "url") && (
              <Note tone="danger">{t("Do not open this link again. Copy the text only; don’t click it.", "Đừng mở lại đường link này. Chỉ chép chữ, đừng bấm vào.")}</Note>
            )}
            {d.indicators.length > 0 && d.indicators.length < 10 && (
              <button type="button" className="mt-2 min-h-11 text-sm font-medium text-primary-ink"
                onClick={() => up({ indicators: [...d.indicators, { kind: d.indicators[d.indicators.length - 1].kind, value: "" }] })}>{t("+ Add another line", "+ Thêm dòng khác")}</button>
            )}
          </Field>
          <Button className="mt-8 w-full" onClick={next2}>{t("Next: you and your bank", "Tiếp: bạn và ngân hàng")}</Button>
        </section>
      )}

      {step === 4 && (
        <section aria-labelledby="h2b">
          <button type="button" onClick={() => go(3)} className="min-h-11 text-sm font-medium text-primary-ink">{t("← What happened", "← Chuyện đã xảy ra")}</button>
          <div className="mt-2"><Steps at={4} total={6} /></div>
          <h1 id="h2b" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">{t("You and your bank", "Bạn và ngân hàng")}</h1>
          <p className="mt-2 text-ink-body">{t("Three short questions so staff know who you have already told.", "Ba câu hỏi ngắn để nhân viên biết bạn đã báo cho ai.")}</p>
          <Field id="filed" label={t("Who are you reporting for?", "Bạn khai cho ai?")} hint={t("If you report for someone else, the bank will need to contact the account holder.", "Nếu khai hộ người khác, ngân hàng sẽ cần liên hệ chủ tài khoản.")}>
            <div className="flex flex-wrap gap-2">
              <Chip on={d.filedBy === "self"} onClick={() => up({ filedBy: "self" })}>{t("For myself", "Cho chính tôi")}</Chip>
              <Chip on={d.filedBy === "on_behalf"} onClick={() => up({ filedBy: "on_behalf" })}>{t("For a family member", "Cho người thân")}</Chip>
            </div>
          </Field>
          {d.filedBy === "on_behalf" && (
            <>
              <Field id="owner" label={t("Account holder's name", "Tên chủ tài khoản")} error={errors.owner}>
                <input id="owner" className={inputCls(errors.owner ? "error" : "default")} value={d.ownerName} onChange={(e) => up({ ownerName: e.target.value })} />
              </Field>
              <Field id="relation" label={t("How are you related to the account holder?", "Bạn là gì của chủ tài khoản?")} error={errors.relation}>
                <div className="flex flex-wrap gap-2">{Object.entries(L.RELATIONS).map(([k, v]) => <Chip key={k} on={d.relation === k} onClick={() => up({ relation: k })}>{v}</Chip>)}</div>
              </Field>
              <Note tone="info">{t("The bank will need to contact the account holder before accepting the case.", "Ngân hàng sẽ cần liên hệ chủ tài khoản trước khi tiếp nhận vụ việc.")}</Note>
            </>
          )}
          <Field id="called" label={t("Have you called your bank's hotline?", "Bạn đã gọi tổng đài ngân hàng chưa?")} hint={t("Kip does not replace the call. Your bank needs to know as soon as possible.", "Kip không thay được cuộc gọi. Ngân hàng cần biết càng sớm càng tốt.")}>
            <div className="flex flex-wrap gap-2">
              {([["yes", t("Yes", "Rồi")], ["no", t("Not yet", "Chưa")]] as const).map(([k, v]) => <Chip key={k} on={d.bankCalled === k} onClick={() => up({ bankCalled: k })}>{v}</Chip>)}
            </div>
          </Field>
          {d.bankCalled === "yes" && (
            <Field id="callref" label={t("Call reference (if the hotline gave one)", "Mã tham chiếu cuộc gọi (nếu tổng đài đưa)")} hint={t("Optional. Letters and digits only. Never enter an OTP or password.", "Không bắt buộc. Chỉ gồm chữ và số. Không bao giờ nhập mã OTP hay mật khẩu.")} error={errors.callref}>
              <input id="callref" maxLength={40} autoComplete="off" className={inputCls(errors.callref ? "error" : "default")} value={d.callRef} onChange={(e) => up({ callRef: e.target.value })} />
            </Field>
          )}
          {d.bankCalled === "no" && (
            <Note tone="danger">{t("Call your bank now, before or while you fill this in.", "Hãy gọi ngân hàng ngay, trước hoặc trong lúc điền.")} <Link href="/urgent" className="font-medium underline">{t("Official bank hotlines", "Tổng đài chính thức của ngân hàng")}</Link></Note>
          )}
          <Field id="police" label={t("Have you reported it to the police?", "Bạn đã báo công an chưa?")} hint={t("The bank may ask about this. You can send the case either way.", "Ngân hàng có thể hỏi việc này. Báo hay chưa bạn đều gửi được.")}>
            <div className="flex flex-wrap gap-2">
              {([["yes", t("Yes", "Rồi")], ["no", t("Not yet", "Chưa")], ["unknown", t("Not sure", "Không chắc")]] as const).map(([k, v]) => <Chip key={k} on={d.reportedToPolice === k} onClick={() => up({ reportedToPolice: k })}>{v}</Chip>)}
            </div>
          </Field>
          <Button className="mt-8 w-full" onClick={nextWho}>{t("Review your information", "Xem lại thông tin")}</Button>
        </section>
      )}

      {step === 5 && (
        <section aria-labelledby="h3">
          <button type="button" onClick={() => go(4)} className="min-h-11 text-sm font-medium text-primary-ink">{t("← You and your bank", "← Bạn và ngân hàng")}</button>
          <div className="mt-2"><Steps at={5} total={6} /></div>
          <h1 id="h3" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">{t("You have enough to call", "Bạn đã đủ thông tin để gọi")}</h1>
          <p className="mt-2 text-ink-body">{t("Read this card when you call your bank’s hotline.", "Đọc thẻ này khi gọi tổng đài ngân hàng.")}</p>
          <div className="relative mt-5 rounded-2xl bg-surface px-5 py-5 ring-1 ring-line">
            {d.txs.map((t, i) => (
              <dl key={i} className={`text-[15px] ${i > 0 ? "mt-4 border-t border-dashed border-line-strong pt-4" : ""}`}>
                {[
                  [tr("Amount", "Số tiền"), formatVnd(parseAmount(t.amount), lang)],
                  [tr("Paid by", "Hình thức"), L.CHANNELS[t.channel] ?? L.CHANNELS.other],
                  [tr("When", "Thời gian"), `${t.timeUnknown ? tr("time not remembered", "không nhớ giờ") : t.time}, ${t.date.split("-").reverse().join("/")}`],
                  [tr("To account", "Tài khoản nhận"), t.receivingAccount.unknown ? (t.hasReceipt ? tr("Unknown, receipt photo attached", "Chưa biết, có ảnh biên lai") : tr("Unknown", "Chưa biết")) : groupAccount(t.receivingAccount.value.replace(/\s/g, ""))],
                  [tr("Receiving bank", "Ngân hàng nhận"), t.receivingBank.unknown ? tr("Unknown, the bank can look it up", "Chưa biết, ngân hàng tra được") : t.receivingBank.value],
                  [tr("Transaction reference", "Mã giao dịch"), t.traceCode.unknown || !t.traceCode.value ? tr("Unknown, the bank can look it up", "Chưa biết, ngân hàng tra được") : t.traceCode.value],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-dashed border-line py-2 last:border-0">
                    <dt className="text-ink-muted">{k}</dt><dd className="text-right font-semibold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            ))}
            <p className="mt-3 border-t border-dashed border-line-strong pt-3 text-sm text-ink-body">{L.SCAM_TYPES[d.scamType]}: {d.description}</p>
            {d.indicators.some((x) => x.value.trim().length >= 2) && (
              <p className="mt-2 text-sm text-ink-body">{t("The scammer contacted you via:", "Người lừa đảo liên lạc qua:")} {d.indicators.filter((x) => x.value.trim().length >= 2).map((x) => `${L.INDICATOR_KINDS[x.kind]?.label} ${x.value.trim()}`).join("; ")}</p>
            )}
          </div>
          <p className="mt-4 text-sm text-ink-muted">{t("This card is not sent anywhere until you press send.", "Thẻ này chưa được gửi đi đâu cho đến khi bạn bấm gửi.")}</p>
          <Note tone="info">{t("Sending to Kip does not notify your bank or the police. In this demo, only you can see the case, in both roles.", "Gửi lên Kip không có nghĩa là ngân hàng hay công an đã được báo. Trong bản demo này, chỉ bạn xem được vụ việc, ở cả hai vai.")} <Link href="/about#privacy" className="font-medium underline">{t("What is stored and for how long", "Kip lưu gì và lưu bao lâu")}</Link></Note>
          <Button className="mt-6 w-full" onClick={() => go(6)}>{t("Send to Kip for the bank to review", "Gửi lên Kip để ngân hàng xem xét")}</Button>
          <Link href="/urgent" className="mt-3 flex min-h-12 items-center justify-center text-sm font-medium text-primary-ink">{t("Just use this card, don’t send yet", "Chỉ dùng thẻ này, chưa gửi")}</Link>
        </section>
      )}

      {step === 6 && (
        <section aria-labelledby="h4">
          <button type="button" onClick={() => go(5)} className="min-h-11 text-sm font-medium text-primary-ink">{t("← Summary card", "← Thẻ tóm tắt")}</button>
          <div className="mt-2"><Steps at={6} total={6} /></div>
          <h1 id="h4" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">{t("Verify your email, then send", "Xác minh email rồi gửi")}</h1>
          <SendSteps at={1} />
          <Field id="name" label={t("Your name", "Tên của bạn")} hint={t("So staff know what to call you when they get in touch.", "Để nhân viên biết gọi bạn thế nào khi liên hệ.")} error={errors.name}>
            <input id="name" autoComplete="name" className={inputCls(errors.name ? "error" : "default")} value={d.contactName} onChange={(e) => up({ contactName: e.target.value })} />
          </Field>
          <Field id="email" label="Email" error={errors.email}>
            <input id="email" type="email" autoComplete="email" className={inputCls(errors.email ? "error" : d.email && !errors.email ? "ok" : "default")}
              value={d.email} onChange={(e) => up({ email: e.target.value })} />
          </Field>
          <div className="mt-5 rounded-2xl bg-surface px-5 py-5 ring-1 ring-line text-sm leading-relaxed text-ink-body">
            <p className="font-medium text-ink">{t("This email is only used to", "Email này chỉ dùng để")}</p>
            <ul className="mt-1 list-disc pl-5"><li>{t("send a 6-digit code confirming you can use this email before the case is sent", "gửi mã 6 số, xác nhận bạn dùng được email này trước khi gửi vụ việc")}</li><li>{t("give the bank a way to contact you", "giúp ngân hàng liên hệ với bạn")}</li></ul>
            <p className="mt-2">{t("The demo does not send update emails. To view the case on another device, create a recovery code on the case page after sending.", "Bản demo không gửi email cập nhật. Muốn xem vụ việc trên máy khác, hãy tạo mã mở lại ở trang vụ việc sau khi gửi.")}</p>
            <p className="mt-2">{t("This does not verify your identity or account ownership; your bank does that. The demo sends no real email: the code is in the", "Việc này không xác minh danh tính hay quyền sở hữu tài khoản; ngân hàng của bạn sẽ làm việc đó. Bản demo không gửi email thật: mã nằm trong")} <Link href="/inbox" target="_blank" className="font-medium text-primary-ink underline">{t("simulated inbox", "hộp thư mô phỏng")}</Link>.</p>
          </div>
          <Field id="shared" label={t("Are you using someone else's device?", "Bạn có đang dùng máy của người khác không?")}>
            <div className="flex gap-2">
              <Chip on={d.sharedDevice === "no"} onClick={() => up({ sharedDevice: "no" })}>{t("My own device", "Máy của tôi")}</Chip>
              <Chip on={d.sharedDevice === "yes"} onClick={() => up({ sharedDevice: "yes" })}>{t("Shared device", "Máy dùng chung")}</Chip>
            </div>
          </Field>
          {d.sharedDevice === "yes" && <Note tone="info">{t("On a shared device, Kip saves no draft and has deleted the old one. If you reload the page, you will need to enter everything again.", "Trên máy dùng chung, Kip không lưu nháp và đã xóa bản nháp cũ. Nếu tải lại trang, bạn sẽ phải nhập lại từ đầu.")}</Note>}
          <label className="mt-6 flex items-start gap-3 text-[15px] leading-relaxed">
            <input type="checkbox" className="mt-1 size-5 accent-[var(--primary-ink)]" checked={d.commitment} onChange={(e) => up({ commitment: e.target.checked })} />
            <span>{t("I confirm this information is correct to the best of my knowledge.", "Tôi xác nhận thông tin trên là đúng theo những gì tôi biết.")}</span>
          </label>
          {errors.commit && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{errors.commit}</p>}
          {serverError && <Note tone="danger">{serverError}</Note>}
          <Button className="mt-6 w-full" onClick={sendCode} disabled={busy}>{busy ? t("Sending code…", "Đang gửi mã…") : t("Send code to my email", "Gửi mã vào email của tôi")}</Button>
        </section>
      )}

      {step === 7 && (
        <section aria-labelledby="h5">
          <button type="button" onClick={() => go(6)} className="min-h-11 text-sm font-medium text-primary-ink">{t("← Change email", "← Đổi email")}</button>
          <div className="mt-2"><Steps at={6} total={6} /></div>
          <h1 id="h5" className="mt-4 text-[26px] font-medium leading-[1.25] tracking-tight">{t("Enter the 6-digit code", "Nhập mã 6 số")}</h1>
          <SendSteps at={2} sentAt={codeSentAt} />
          <p className="mt-4 text-ink-body">{t("The code was sent to", "Mã đã được gửi tới")} <b>{d.email}</b>. {t("In the demo, open the", "Trong bản demo, mở")} <Link href="/inbox" target="_blank" className="font-medium text-primary-ink underline">{t("simulated inbox", "hộp thư mô phỏng")}</Link> {t("to see it.", "để xem mã.")}</p>
          <label htmlFor="code" className="sr-only">{t("6-digit code", "Mã 6 số")}</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setCodeState("typing"); }}
            className={`${inputCls(codeState === "typing" ? "default" : "error")} mt-5 text-center text-3xl font-semibold tracking-[0.5em]`} aria-invalid={codeState !== "typing"} />
          {codeState === "wrong" && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{t("That code is not right. Check the latest email. Your case has not been sent.", "Mã chưa đúng. Hãy xem email mới nhất. Vụ việc của bạn chưa được gửi.")}</p>}
          {codeState === "expired" && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{t("The code expired after 10 minutes. Press “Resend code”. Your case has not been sent.", "Mã đã hết hạn sau 10 phút. Bấm “Gửi lại mã”. Vụ việc của bạn chưa được gửi.")}</p>}
          {codeState === "locked" && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{t("Wrong code 5 times. Press “Resend code” to get a new one. Your case has not been sent.", "Nhập sai mã 5 lần. Bấm “Gửi lại mã” để nhận mã mới. Vụ việc của bạn chưa được gửi.")}</p>}
          <Note>{t("Do not read this code to anyone, including people who say they are from a bank or from Kip.", "Đừng đọc mã này cho bất kỳ ai, kể cả người tự nhận là nhân viên ngân hàng hay Kip.")}</Note>
          {serverError && <Note tone="danger">{serverError}</Note>}
          <Button className="mt-6 w-full" onClick={verify} disabled={busy || code.length !== 6}>{busy ? t("Sending case…", "Đang gửi vụ việc…") : t("Verify and send case", "Xác minh và gửi vụ việc")}</Button>
          <button type="button" onClick={resend} disabled={busy} className="mt-3 flex min-h-12 w-full items-center justify-center text-sm font-medium text-primary-ink">{t("Resend code", "Gửi lại mã")}</button>
        </section>
      )}
    </main>
  );
}

const hhmm = (t: number) => new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date(t));

/** Ba việc thật khi gửi hồ sơ, theo đúng thứ tự máy chủ làm. Mốc chỉ đánh dấu xong khi việc đó đã xảy ra. */
function SendSteps({ at, sentAt }: { at: 1 | 2; sentAt?: number | null }) {
  const t = tFor(useLang());
  const rows = [
    { label: t("Kip sends a 6-digit code to your email", "Kip gửi mã 6 số vào email của bạn"), note: at === 2 && sentAt ? t(`Sent at ${hhmm(sentAt)}, valid until ${hhmm(sentAt + 10 * 60_000)}`, `Gửi lúc ${hhmm(sentAt)}, dùng được đến ${hhmm(sentAt + 10 * 60_000)}`) : t("The code is valid for 10 minutes", "Mã dùng được trong 10 phút") },
    { label: t("You enter the code to verify your email", "Bạn nhập mã để xác minh email"), note: t("It only confirms you can use this email; it does not verify your identity", "Việc này chỉ xác nhận bạn dùng được email này, không xác minh danh tính") },
    { label: t("Your case is sent to Kip and the bank can see it", "Vụ việc được gửi lên Kip và ngân hàng xem được"), note: t("Before this step, your case has not been sent anywhere", "Trước bước này, vụ việc chưa được gửi đi đâu") },
  ];
  return (
    <ol aria-label={t("Steps to send your case", "Các bước gửi vụ việc")} className="mt-4 space-y-2 rounded-xl bg-container px-4 py-3">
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
