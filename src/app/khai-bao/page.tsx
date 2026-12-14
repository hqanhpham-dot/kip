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
  if (parseAmount(t.amount) <= 0) e[`amount${i}`] = "Nhập số tiền đã chuyển.";
  if (!t.date) e[`date${i}`] = "Chọn ngày chuyển tiền.";
  if (!t.timeUnknown && !/^\d{2}:\d{2}$/.test(t.time)) e[`time${i}`] = "Nhập giờ, hoặc chọn \u201cKhông nhớ giờ chính xác\u201d.";
  if (!t.senderUnknown && !/^\d{4}$/.test(t.senderLast4)) e[`last4${i}`] = "Nhập đúng 4 số cuối tài khoản của bạn, hoặc chọn \u201cKhông nhớ\u201d.";
  return e;
}

/** Bước 2: tài khoản nhận tiền. */
function validateRecv(t: TxForm, i: number): Errors {
  const e: Errors = {};
  if (!t.receivingAccount.unknown) {
    const v = t.receivingAccount.value.replace(/\s/g, "");
    if (/[oO]/.test(v)) e[`acc${i}`] = "Số tài khoản chỉ gồm chữ số. Có thể bạn gõ nhầm chữ O thành số 0.";
    else if (!/^\d{6,19}$/.test(v)) e[`acc${i}`] = "Số tài khoản chỉ gồm chữ số, từ 6 đến 19 số.";
  } else if (!t.hasReceipt) {
    e[`acc${i}`] = "Ngân hàng cần ít nhất số tài khoản nhận hoặc ảnh biên lai. Bạn vẫn lưu nháp được.";
  }
  if (!t.receivingBank.unknown && t.receivingBank.value.trim().length < 2) e[`bank${i}`] = "Nhập tên ngân hàng nhận, hoặc chọn \u201cChưa biết\u201d.";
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
    if (new URLSearchParams(window.location.search).get("mau") === "1" && !existing?.caseId) {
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
    if (!d.scamType) e.scam = "Chọn một nhóm gần nhất. Không chắc thì chọn “Khác”.";
    if (d.description.trim().length < 10) e.desc = "Kể ngắn gọn chuyện gì đã xảy ra (ít nhất 10 ký tự).";
    setErrors(e);
    if (Object.keys(e).length === 0) go(4);
  }
  function nextWho() {
    const e: Errors = {};
    if (d.filedBy === "on_behalf") {
      if (d.ownerName.trim().length < 2) e.owner = "Nhập tên chủ tài khoản.";
      if (!d.relation) e.relation = "Chọn quan hệ của bạn với chủ tài khoản.";
    }
    if (d.bankCalled === "yes" && d.callRef.trim() && !callRefOk(d.callRef)) e.callref = "Mã chỉ gồm chữ, số, dấu chấm, gạch, tối đa 40 ký tự.";
    setErrors(e);
    if (Object.keys(e).length === 0) go(5);
  }

  async function sendCode() {
    const e: Errors = {};
    if (d.contactName.trim().length < 2) e.name = "Nhập tên để ngân hàng gọi bạn.";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email.trim())) e.email = "Email chưa đúng dạng, ví dụ ten@example.com.";
    if (!d.commitment) e.commit = "Bạn cần xác nhận thông tin là đúng trước khi gửi.";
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
        ? "Bạn đã xin mã quá 5 lần trong một giờ. Hãy thử lại sau."
        : "Chưa lưu được hồ sơ. Kiểm tra kết nối mạng rồi thử lại. Nháp của bạn vẫn còn trên máy này.");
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
      router.push(`/ho-so/${id}?moi=1`);
    } catch {
      setServerError("Chưa gửi được hồ sơ. Hồ sơ chưa được gửi lên Kịp. Hãy thử lại.");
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
        ? "Bạn đã xin mã quá 5 lần trong một giờ. Hãy thử lại sau." : "Chưa gửi lại được mã. Thử lại sau.");
    } finally { setBusy(false); }
  }

  if (!loaded) return <main className="mx-auto min-h-[100svh] w-full max-w-md flex-1 px-5 pt-6" aria-busy="true"><div className="h-6 w-40 animate-pulse rounded bg-sunk" /><div className="mt-6 h-8 w-64 animate-pulse rounded bg-sunk" /><div className="mt-6 h-12 animate-pulse rounded bg-sunk" /><div className="mt-4 h-12 animate-pulse rounded bg-sunk" /></main>;

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 pb-16 pt-4">
      {step === 1 && (
        <section aria-labelledby="h1">
          <Back href="/khan">Hướng dẫn khẩn</Back>
          <div className="mt-2"><Steps at={1} total={6} /></div>
          <h1 id="h1" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">Bạn đã chuyển tiền thế nào?</h1>
          <p className="mt-2 text-ink-body">Mở lịch sử giao dịch trong app ngân hàng để chép cho đúng. Không nhớ mục nào thì chọn &ldquo;Chưa biết&rdquo;.</p>
          {isSample
            ? <Note tone="info">Đã điền sẵn dữ liệu mẫu, toàn bộ là giả. Bấm qua từng bước để xem, sửa thoải mái.</Note>
            : <Note>Đây là bản demo. Đừng nhập thông tin thật của bạn. Dữ liệu demo tự xoá sau 30 ngày không dùng tới. <Link href="/khai-bao?mau=1" onClick={() => { setDraft(sampleDraft()); setIsSample(true); }} className="font-medium underline">Dùng dữ liệu mẫu</Link></Note>}

          {d.txs.map((t, i) => (
            <fieldset key={i} className={i > 0 ? "mt-8 border-t border-line pt-4" : ""}>
              {d.txs.length > 1 && (
                <legend className="flex w-full items-center justify-between pt-2 font-medium">
                  Giao dịch {i + 1}
                  <button type="button" className="text-sm font-medium text-danger-ink" onClick={() => up({ txs: d.txs.filter((_, j) => j !== i) })}>Bỏ giao dịch này</button>
                </legend>
              )}
              <Field id={`amount${i}`} label="Số tiền" hint="Ngân hàng dùng số tiền và thời điểm để tìm đúng giao dịch." error={errors[`amount${i}`]}>
                <div className="relative">
                  <input id={`amount${i}`} inputMode="numeric" autoComplete="off" className={`${inputCls(errors[`amount${i}`] ? "error" : "default")} pr-10 text-lg font-semibold`}
                    value={t.amount ? new Intl.NumberFormat("vi-VN").format(parseAmount(t.amount)) : ""} placeholder="12.500.000"
                    onChange={(e) => upTx(i, { amount: e.target.value.replace(/\D/g, "") })} aria-invalid={!!errors[`amount${i}`]} />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-muted">đ</span>
                </div>
              </Field>
              <Field id={`channel${i}`} label="Chuyển bằng">
                <div className="flex flex-wrap gap-2" role="group" aria-label="Kênh chuyển tiền">
                  {Object.entries(CHANNELS).map(([k, v]) => <Chip key={k} on={t.channel === k} onClick={() => upTx(i, { channel: k })}>{v}</Chip>)}
                </div>
              </Field>
              <Field id={`date${i}`} label="Lúc nào" hint="Giờ gần đúng cũng được. Không nhớ thì bấm nút bên dưới." error={errors[`date${i}`] ?? errors[`time${i}`]}>
                <div className="flex gap-2">
                  <input id={`date${i}`} type="date" className={inputCls()} value={t.date} onChange={(e) => upTx(i, { date: e.target.value })} />
                  <input aria-label="Giờ" type="time" disabled={t.timeUnknown} className={`${inputCls(errors[`time${i}`] ? "error" : "default")} max-w-32`} value={t.time} onChange={(e) => upTx(i, { time: e.target.value })} />
                </div>
                <div className="mt-2"><Chip on={t.timeUnknown} onClick={() => upTx(i, { timeUnknown: !t.timeUnknown, time: "" })}>Không nhớ giờ chính xác</Chip></div>
              </Field>
              <Field id={`last4${i}`} label="4 số cuối tài khoản của bạn" hint="Giúp ngân hàng của bạn tìm nhanh tài khoản đã chuyển. Xem trong app ngân hàng hoặc trên thẻ. Không nhớ thì ngân hàng vẫn tra được." error={errors[`last4${i}`]}>
                <input id={`last4${i}`} inputMode="numeric" maxLength={4} disabled={t.senderUnknown} className={`${inputCls(errors[`last4${i}`] ? "error" : "default")} max-w-32 tracking-widest`}
                  value={t.senderLast4} onChange={(e) => upTx(i, { senderLast4: e.target.value.replace(/\D/g, "").slice(0, 4) })} />
                <div className="mt-2"><Chip on={!!t.senderUnknown} onClick={() => upTx(i, { senderUnknown: !t.senderUnknown, senderLast4: "" })}>Không nhớ</Chip></div>
              </Field>
              <button type="button" className="mt-5 min-h-11 text-sm font-medium text-primary-ink" aria-expanded={!!showMore[i]}
                onClick={() => setShowMore((s) => ({ ...s, [i]: !s[i] }))}>{showMore[i] ? "− Ẩn chi tiết thêm" : "+ Thêm chi tiết nếu bạn có"}</button>
              {showMore[i] && (
                <>
                  <Field id={`trace${i}`} label="Mã giao dịch" hint="Ngân hàng tra được mã này. Bạn vẫn gửi được nếu chưa biết.">
                    <input id={`trace${i}`} disabled={t.traceCode.unknown} className={inputCls()} value={t.traceCode.value}
                      onChange={(e) => upTx(i, { traceCode: { value: e.target.value, unknown: false } })} />
                    <div className="mt-2"><Chip on={t.traceCode.unknown} onClick={() => upTx(i, { traceCode: { value: "", unknown: !t.traceCode.unknown } })}>Chưa biết</Chip></div>
                  </Field>
                  <Field id={`note${i}`} label="Nội dung chuyển khoản">
                    <input id={`note${i}`} maxLength={210} className={inputCls()} value={t.transferNote} onChange={(e) => upTx(i, { transferNote: e.target.value })} />
                  </Field>
                </>
              )}
            </fieldset>
          ))}

          {d.txs.length < 10 && (
            <button type="button" className="mt-4 min-h-11 text-sm font-medium text-primary-ink" onClick={() => up({ txs: [...d.txs, emptyTx()] })}>+ Thêm giao dịch khác</button>
          )}
          <Button className="mt-6 w-full" onClick={next1}>Tiếp: tiền đã chuyển tới đâu</Button>
          <p className="mt-4 text-center text-sm text-ink-muted">Nháp tự lưu trên máy này 24 giờ, không gồm tên và email. <button type="button" className={"inline-flex min-h-11 items-center font-medium text-primary-ink underline"} onClick={() => { clearDraft(); setD(emptyDraft()); }}>Xoá nháp</button></p>
        </section>
      )}

      {step === 2 && (
        <section aria-labelledby="h2r">
          <button type="button" onClick={() => go(1)} className="min-h-11 text-sm font-medium text-primary-ink">← Giao dịch</button>
          <div className="mt-2"><Steps at={2} total={6} /></div>
          <h1 id="h2r" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">Tiền đã chuyển tới đâu?</h1>
          <p className="mt-2 text-ink-body">Đây là thông tin quan trọng nhất với ngân hàng. Có ảnh biên lai thì tài khoản nhận có thể để &ldquo;Chưa biết&rdquo;.</p>
          {d.txs.map((t, i) => (
            <fieldset key={i} className={i > 0 ? "mt-8 border-t border-line pt-4" : ""}>
              {d.txs.length > 1 && <legend className="pt-2 font-medium">Giao dịch {i + 1} · {formatVnd(parseAmount(t.amount))}</legend>}
              {i > 0 && (
                <div className="mt-3">
                  <Chip on={t.receivingAccount.value === d.txs[0].receivingAccount.value && t.receivingBank.value === d.txs[0].receivingBank.value && !!d.txs[0].receivingAccount.value}
                    onClick={() => upTx(i, { receivingAccount: { ...d.txs[0].receivingAccount }, receivingBank: { ...d.txs[0].receivingBank }, hasReceipt: d.txs[0].hasReceipt })}>
                    Cùng người nhận với giao dịch 1
                  </Chip>
                </div>
              )}
              <Field id={`acc${i}`} label="Tới tài khoản" hint="Ngân hàng của bạn cần số này khi gửi yêu cầu hỗ trợ sang ngân hàng nhận tiền." error={errors[`acc${i}`]}>
                <input id={`acc${i}`} inputMode="numeric" autoComplete="off" disabled={t.receivingAccount.unknown}
                  className={`${inputCls(errors[`acc${i}`] && !t.receivingAccount.unknown ? "error" : "default")} tabular-nums tracking-wide`}
                  value={t.receivingAccount.value} placeholder="Số tài khoản nhận tiền"
                  onChange={(e) => upTx(i, { receivingAccount: { value: e.target.value.replace(/[^\doO\s]/g, ""), unknown: false } })} />
                <div className="mt-2 flex flex-wrap gap-2">
                  <Chip on={t.receivingAccount.unknown} onClick={() => upTx(i, { receivingAccount: { value: "", unknown: !t.receivingAccount.unknown } })}>Chưa biết</Chip>
                  {t.receivingAccount.unknown && <Chip on={t.hasReceipt} onClick={() => upTx(i, { hasReceipt: !t.hasReceipt })}>Tôi có ảnh biên lai</Chip>}
                </div>
              </Field>
              <Field id={`bank${i}`} label="Ngân hàng nhận" hint="Thường hiện trong lịch sử giao dịch, cạnh tên người nhận." error={errors[`bank${i}`]}>
                <input id={`bank${i}`} disabled={t.receivingBank.unknown} className={inputCls(errors[`bank${i}`] ? "error" : "default")}
                  value={t.receivingBank.value} placeholder="Ví dụ: Ngân hàng B (mô phỏng)"
                  onChange={(e) => upTx(i, { receivingBank: { value: e.target.value, unknown: false } })} />
                <div className="mt-2"><Chip on={t.receivingBank.unknown} onClick={() => upTx(i, { receivingBank: { value: "", unknown: !t.receivingBank.unknown } })}>Chưa biết</Chip></div>
              </Field>
            </fieldset>
          ))}
          <Button className="mt-8 w-full" onClick={nextRecv}>Tiếp: chuyện gì đã xảy ra</Button>
        </section>
      )}

      {step === 3 && (
        <section aria-labelledby="h2">
          <button type="button" onClick={() => go(2)} className="min-h-11 text-sm font-medium text-primary-ink">← Tài khoản nhận tiền</button>
          <div className="mt-2"><Steps at={3} total={6} /></div>
          <h1 id="h2" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">Chuyện gì đã xảy ra?</h1>
          <Field id="scam" label="Gần nhất với" hint="Giúp nhân viên hiểu nhanh loại vụ việc. Không chắc thì chọn “Khác”." error={errors.scam}>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Nhóm thủ đoạn">
              {Object.entries(SCAM_TYPES).map(([k, v]) => <Chip key={k} on={d.scamType === k} onClick={() => up({ scamType: k })}>{v}</Chip>)}
            </div>
          </Field>
          <Field id="desc" label="Kể ngắn gọn" hint="Ai liên hệ bạn, qua kênh nào, họ nói gì để bạn chuyển tiền. Kể ở đây để nhân viên không phải hỏi lại nhiều lần." error={errors.desc}>
            <textarea id="desc" rows={5} maxLength={4000} className={`${inputCls(errors.desc ? "error" : "default")} py-3`} value={d.description}
              onChange={(e) => up({ description: e.target.value })} />
          </Field>
          {otpHits.length > 0 && (
            <Note tone="danger">
              Có vẻ bạn đã gõ một mã số ({otpHits.map((h) => h.value).join(", ")}). Kịp không cần mật khẩu, mã PIN hay OTP.{" "}
              <button type="button" className="font-semibold underline" onClick={() => up({ description: otpHits.reduce((s, h) => s.replace(h.value, "[đã xoá]"), d.description) })}>Xoá mã này</button>
            </Note>
          )}
          <Field id="ind" label="Kẻ lừa đảo liên hệ bạn qua đâu?" hint="Không bắt buộc. Ngân hàng dùng để đối chiếu với các hồ sơ khác. Không nhớ thì bỏ qua.">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Kênh kẻ lừa đảo liên hệ">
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
                  <button type="button" aria-label="Bỏ dòng này" className="min-h-11 min-w-11 rounded-md text-ink-muted ring-1 ring-line"
                    onClick={() => up({ indicators: d.indicators.filter((_, k) => k !== j) })}>×</button>
                </div>
              </div>
            ))}
            {d.indicators.some((x) => x.kind === "url") && (
              <Note tone="danger">Đừng mở lại đường link này. Chỉ chép chữ, không bấm vào.</Note>
            )}
            {d.indicators.length > 0 && d.indicators.length < 10 && (
              <button type="button" className="mt-2 min-h-11 text-sm font-medium text-primary-ink"
                onClick={() => up({ indicators: [...d.indicators, { kind: d.indicators[d.indicators.length - 1].kind, value: "" }] })}>+ Thêm một dòng nữa</button>
            )}
          </Field>
          <Button className="mt-8 w-full" onClick={next2}>Tiếp: bạn và ngân hàng</Button>
        </section>
      )}

      {step === 4 && (
        <section aria-labelledby="h2b">
          <button type="button" onClick={() => go(3)} className="min-h-11 text-sm font-medium text-primary-ink">← Chuyện gì đã xảy ra</button>
          <div className="mt-2"><Steps at={4} total={6} /></div>
          <h1 id="h2b" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">Bạn và ngân hàng</h1>
          <p className="mt-2 text-ink-body">Ba câu ngắn để nhân viên biết bạn đã báo những đâu.</p>
          <Field id="filed" label="Bạn khai cho ai?" hint="Nếu khai hộ, ngân hàng sẽ cần liên hệ chủ tài khoản.">
            <div className="flex flex-wrap gap-2">
              <Chip on={d.filedBy === "self"} onClick={() => up({ filedBy: "self" })}>Cho chính tôi</Chip>
              <Chip on={d.filedBy === "on_behalf"} onClick={() => up({ filedBy: "on_behalf" })}>Khai hộ người thân</Chip>
            </div>
          </Field>
          {d.filedBy === "on_behalf" && (
            <>
              <Field id="owner" label="Tên chủ tài khoản" error={errors.owner}>
                <input id="owner" className={inputCls(errors.owner ? "error" : "default")} value={d.ownerName} onChange={(e) => up({ ownerName: e.target.value })} />
              </Field>
              <Field id="relation" label="Bạn là gì của chủ tài khoản?" error={errors.relation}>
                <div className="flex flex-wrap gap-2">{Object.entries(RELATIONS).map(([k, v]) => <Chip key={k} on={d.relation === k} onClick={() => up({ relation: k })}>{v}</Chip>)}</div>
              </Field>
              <Note tone="info">Ngân hàng sẽ cần liên hệ chủ tài khoản trước khi tiếp nhận hồ sơ.</Note>
            </>
          )}
          <Field id="called" label="Bạn đã gọi tổng đài ngân hàng của mình chưa?" hint="Kịp không thay được cuộc gọi. Ngân hàng cần biết càng sớm càng tốt.">
            <div className="flex flex-wrap gap-2">
              {([["yes", "Rồi"], ["no", "Chưa"]] as const).map(([k, v]) => <Chip key={k} on={d.bankCalled === k} onClick={() => up({ bankCalled: k })}>{v}</Chip>)}
            </div>
          </Field>
          {d.bankCalled === "yes" && (
            <Field id="callref" label="Mã tiếp nhận cuộc gọi (nếu tổng đài cho)" hint="Không bắt buộc. Chỉ gồm chữ và số. Đừng ghi mã OTP hay mật khẩu." error={errors.callref}>
              <input id="callref" maxLength={40} autoComplete="off" className={inputCls(errors.callref ? "error" : "default")} value={d.callRef} onChange={(e) => up({ callRef: e.target.value })} />
            </Field>
          )}
          {d.bankCalled === "no" && (
            <Note tone="danger">Hãy gọi ngân hàng ngay, trước hoặc song song với việc khai ở đây. <Link href="/khan" className="font-medium underline">Cách tìm số tổng đài chính thức</Link></Note>
          )}
          <Field id="police" label="Đã trình báo công an chưa?" hint="Ngân hàng có thể hỏi về việc này. Chưa trình báo vẫn gửi được.">
            <div className="flex flex-wrap gap-2">
              {([["yes", "Rồi"], ["no", "Chưa"], ["unknown", "Không chắc"]] as const).map(([k, v]) => <Chip key={k} on={d.reportedToPolice === k} onClick={() => up({ reportedToPolice: k })}>{v}</Chip>)}
            </div>
          </Field>
          <Button className="mt-8 w-full" onClick={nextWho}>Xem lại thông tin</Button>
        </section>
      )}

      {step === 5 && (
        <section aria-labelledby="h3">
          <button type="button" onClick={() => go(4)} className="min-h-11 text-sm font-medium text-primary-ink">← Bạn và ngân hàng</button>
          <div className="mt-2"><Steps at={5} total={6} /></div>
          <h1 id="h3" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">Thông tin đã đủ để gọi</h1>
          <p className="mt-2 text-ink-body">Đọc thẻ này khi gọi tổng đài ngân hàng.</p>
          <div className="relative mt-5 rounded-[28px] bg-container px-5 py-5">
            {d.txs.map((t, i) => (
              <dl key={i} className={`text-[15px] ${i > 0 ? "mt-4 border-t border-dashed border-line-strong pt-4" : ""}`}>
                {[
                  ["Số tiền", formatVnd(parseAmount(t.amount))],
                  ["Chuyển bằng", CHANNELS[t.channel] ?? "Khác"],
                  ["Lúc", `${t.timeUnknown ? "không nhớ giờ" : t.time}, ${t.date.split("-").reverse().join("/")}`],
                  ["Tới tài khoản", t.receivingAccount.unknown ? (t.hasReceipt ? "Chưa biết, có ảnh biên lai" : "Chưa biết") : groupAccount(t.receivingAccount.value.replace(/\s/g, ""))],
                  ["Ngân hàng nhận", t.receivingBank.unknown ? "Chưa biết, ngân hàng tra được" : t.receivingBank.value],
                  ["Mã giao dịch", t.traceCode.unknown || !t.traceCode.value ? "Chưa biết, ngân hàng tra được" : t.traceCode.value],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-4 border-b border-dashed border-line py-2 last:border-0">
                    <dt className="text-ink-muted">{k}</dt><dd className="text-right font-semibold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
            ))}
            <p className="mt-3 border-t border-dashed border-line-strong pt-3 text-sm text-ink-body">{SCAM_TYPES[d.scamType]}: {d.description}</p>
            {d.indicators.some((x) => x.value.trim().length >= 2) && (
              <p className="mt-2 text-sm text-ink-body">Kẻ lừa đảo liên hệ qua: {d.indicators.filter((x) => x.value.trim().length >= 2).map((x) => `${INDICATOR_KINDS[x.kind]?.label} ${x.value.trim()}`).join("; ")}</p>
            )}
          </div>
          <p className="mt-4 text-sm text-ink-muted">Thẻ này chưa được gửi đi đâu cho tới khi bạn bấm gửi.</p>
          <Button className="mt-6 w-full" onClick={() => go(6)}>Gửi lên Kịp cho ngân hàng xem</Button>
          <Link href="/khan" className="mt-3 flex min-h-12 items-center justify-center text-sm font-medium text-primary-ink">Chỉ dùng thẻ này, chưa gửi</Link>
        </section>
      )}

      {step === 6 && (
        <section aria-labelledby="h4">
          <button type="button" onClick={() => go(5)} className="min-h-11 text-sm font-medium text-primary-ink">← Thẻ tóm tắt</button>
          <div className="mt-2"><Steps at={6} total={6} /></div>
          <h1 id="h4" className="mt-5 text-[26px] font-medium leading-[1.25] tracking-tight">Xác minh email rồi gửi hồ sơ</h1>
          <SendSteps at={1} />
          <Field id="name" label="Tên của bạn" hint="Để nhân viên biết gọi bạn thế nào khi liên hệ." error={errors.name}>
            <input id="name" autoComplete="name" className={inputCls(errors.name ? "error" : "default")} value={d.contactName} onChange={(e) => up({ contactName: e.target.value })} />
          </Field>
          <Field id="email" label="Email" error={errors.email}>
            <input id="email" type="email" autoComplete="email" className={inputCls(errors.email ? "error" : d.email && !errors.email ? "ok" : "default")}
              value={d.email} onChange={(e) => up({ email: e.target.value })} />
          </Field>
          <div className="mt-5 rounded-[28px] bg-container px-5 py-5 text-sm leading-relaxed text-ink-body">
            <p className="font-medium text-ink">Email này chỉ dùng để</p>
            <ul className="mt-1 list-disc pl-5"><li>gửi mã 6 số để xác nhận bạn dùng được email này trước khi gửi hồ sơ</li><li>để ngân hàng có cách liên hệ bạn</li></ul>
            <p className="mt-2">Bản demo chưa gửi email cập nhật. Muốn xem hồ sơ trên máy khác, hãy tạo mã khôi phục trong trang hồ sơ sau khi gửi.</p>
            <p className="mt-2">Đây không phải xác minh danh tính hay xác minh chủ tài khoản. Việc đó do ngân hàng của bạn làm. Bản demo không gửi email thật: mã nằm trong <Link href="/hop-thu" target="_blank" className="font-medium text-primary-ink underline">hộp thư mô phỏng</Link>.</p>
          </div>
          <Field id="shared" label="Bạn đang dùng máy của người khác?">
            <div className="flex gap-2">
              <Chip on={d.sharedDevice === "no"} onClick={() => up({ sharedDevice: "no" })}>Máy của tôi</Chip>
              <Chip on={d.sharedDevice === "yes"} onClick={() => up({ sharedDevice: "yes" })}>Máy dùng chung</Chip>
            </div>
          </Field>
          {d.sharedDevice === "yes" && <Note tone="info">Trên máy dùng chung, Kịp không lưu nháp xuống máy và đã xoá nháp cũ. Nếu tải lại trang, bạn sẽ phải nhập lại.</Note>}
          <label className="mt-6 flex items-start gap-3 text-[15px] leading-relaxed">
            <input type="checkbox" className="mt-1 size-5 accent-[var(--primary-ink)]" checked={d.commitment} onChange={(e) => up({ commitment: e.target.checked })} />
            <span>Tôi cam kết thông tin trên là đúng theo hiểu biết của tôi.</span>
          </label>
          {errors.commit && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{errors.commit}</p>}
          {serverError && <Note tone="danger">{serverError}</Note>}
          <Button className="mt-6 w-full" onClick={sendCode} disabled={busy}>{busy ? "Đang gửi mã…" : "Gửi mã tới email"}</Button>
        </section>
      )}

      {step === 7 && (
        <section aria-labelledby="h5">
          <button type="button" onClick={() => go(6)} className="min-h-11 text-sm font-medium text-primary-ink">← Đổi email</button>
          <div className="mt-2"><Steps at={6} total={6} /></div>
          <h1 id="h5" className="mt-4 text-[26px] font-medium leading-[1.25] tracking-tight">Nhập mã 6 số</h1>
          <SendSteps at={2} sentAt={codeSentAt} />
          <p className="mt-4 text-ink-body">Mã đã gửi tới <b>{d.email}</b>. Bản demo: mở <Link href="/hop-thu" target="_blank" className="font-medium text-primary-ink underline">hộp thư mô phỏng</Link> để xem mã.</p>
          <label htmlFor="code" className="sr-only">Mã 6 số</label>
          <input id="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, "").slice(0, 6)); setCodeState("typing"); }}
            className={`${inputCls(codeState === "typing" ? "default" : "error")} mt-5 text-center text-3xl font-semibold tracking-[0.5em]`} aria-invalid={codeState !== "typing"} />
          {codeState === "wrong" && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">Mã chưa đúng. Kiểm tra lại email mới nhất. Hồ sơ chưa được gửi.</p>}
          {codeState === "expired" && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">Mã đã hết hạn sau 10 phút. Bấm &ldquo;Gửi lại mã&rdquo;. Hồ sơ chưa được gửi.</p>}
          {codeState === "locked" && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">Đã nhập sai 5 lần. Bấm &ldquo;Gửi lại mã&rdquo; để nhận mã mới. Hồ sơ chưa được gửi.</p>}
          <Note>Đừng đọc mã này cho bất kỳ ai, kể cả người tự xưng là nhân viên ngân hàng hay Kịp.</Note>
          {serverError && <Note tone="danger">{serverError}</Note>}
          <Button className="mt-6 w-full" onClick={verify} disabled={busy || code.length !== 6}>{busy ? "Đang gửi hồ sơ…" : "Xác minh và gửi hồ sơ"}</Button>
          <button type="button" onClick={resend} disabled={busy} className="mt-3 flex min-h-12 w-full items-center justify-center text-sm font-medium text-primary-ink">Gửi lại mã</button>
        </section>
      )}
    </main>
  );
}

const hhmm = (t: number) => new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" }).format(new Date(t));

/** Ba việc thật khi gửi hồ sơ, theo đúng thứ tự máy chủ làm. Mốc chỉ đánh dấu xong khi việc đó đã xảy ra. */
function SendSteps({ at, sentAt }: { at: 1 | 2; sentAt?: number | null }) {
  const rows = [
    { label: "Kịp gửi mã 6 số tới email của bạn", note: at === 2 && sentAt ? `Đã gửi lúc ${hhmm(sentAt)}, dùng được tới ${hhmm(sentAt + 10 * 60_000)}` : "Mã dùng được trong 10 phút" },
    { label: "Bạn nhập mã để xác minh email", note: "Chỉ xác nhận bạn dùng được email này, không phải xác minh danh tính" },
    { label: "Hồ sơ được gửi lên Kịp, ngân hàng thấy hồ sơ", note: "Trước bước này, hồ sơ chưa được gửi đi đâu" },
  ];
  return (
    <ol aria-label="Các bước gửi hồ sơ" className="mt-4 space-y-2 rounded-[20px] bg-container px-4 py-3">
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
