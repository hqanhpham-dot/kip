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
import { labels, type CaseRow, type EventRow } from "@/lib/case-types";
import { eventText } from "@/lib/case-summary";
import { useLang } from "@/components/lang-provider";
import { bankName as localBank, tFor } from "@/lib/i18n";
import { formatDateTime, formatVnd } from "@/lib/format";
import { TRANSITIONS } from "@/domain/case-state";
import { nextStepFor } from "@/domain/next-step";
import { NONE_ANSWER, NONE_ANSWER_VI, pendingCustomerAsk } from "@/lib/staff";

export function View() {
  const lang = useLang();
  const t = tFor(lang);
  const L = labels(lang);
  const NONE = lang === "vi" ? NONE_ANSWER_VI : NONE_ANSWER;
  const { id } = useParams<{ id: string }>();
  const isNew = useSearchParams().get("moi") === "1";
  const { session, error } = useDemoSession();
  // Ngày hôm nay theo giờ Việt Nam, lấy một lần khi mở trang (so với hạn bổ sung YYYY-MM-DD).
  const [todayVn] = useState(() => new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10));
  const [c, setC] = useState<CaseRow | null>(null);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [bankRaw, setBankName] = useState("Bank A (simulated)");
  const bankName = localBank(bankRaw, lang);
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
    if (e || !data || data.customer_user_id !== session.userId) { setLoadErr(t("This case was not found in your browser. If you created a recovery code, reopen the case at /reopen.", "Không tìm thấy vụ việc này trên trình duyệt của bạn. Nếu đã tạo mã mở lại, hãy mở lại vụ việc ở trang /reopen.")); return; }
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
    if (e || !data) { setRecoveryErr(t("Could not create a code. Try again later.", "Chưa tạo được mã. Hãy thử lại sau.")); return; }
    setRecovery(data as string);
    await load();
  }

  async function answerItems() {
    if (!session || !c || !infoReq) return;
    const missing = reqItems.findIndex((_, i) => !(answers[i]?.text.trim() || answers[i]?.file));
    if (missing >= 0) { setAnsErr(t(`Item ${missing + 1} has no answer or file. If you don't have it, write "${NONE}".`, `Mục ${missing + 1} chưa có câu trả lời hay tệp. Nếu không có, hãy ghi “${NONE}”.`)); return; }
    if (reqItems.some((_, i) => hasCardNumber(answers[i]?.text ?? ""))) { setAnsErr(messageError("card_number", lang)); return; }
    setBusy(true); setAnsErr(null);
    try {
      for (let i = 0; i < reqItems.length; i++) {
        const a = answers[i];
        const { data, error: e } = await session.sb.rpc("post_case_message", {
          p_case: c.id, p_body: a.text.trim() || t("Attached a file.", "Đã đính kèm tệp."), p_as: "customer", p_request: infoReq.id, p_item: i,
        });
        if (e) { setAnsErr(messageError(e.message, lang)); return; }
        if (a.file) {
          const fe = await uploadEvidence(c.id, a.file, a.kind, data as number, lang);
          if (fe) { setAnsErr(t(`Item ${i + 1}: ${fe}`, `Mục ${i + 1}: ${fe}`)); return; }
        }
      }
      const { error: e } = await session.sb.rpc("record_case_event", {
        p_case: c.id, p_event: "case.info_submitted", p_as: "customer", p_customer_text: t("You sent the additional information.", "Bạn đã gửi thông tin bổ sung."), p_payload: { request_event_id: infoReq.id },
      });
      if (e) { setAnsErr(t("Could not send. Try again later.", "Chưa gửi được. Hãy thử lại sau.")); return; }
      setAnswers({}); setThreadKey((k) => k + 1); await load();
    } finally { setBusy(false); }
  }

  async function act(kind: "withdraw") {
    if (!session || !c) return;
    setBusy(true); setMsg(null);
    try {
      if (kind === "withdraw" && c.state === "submitted_to_kip") {
        const { error: e } = await session.sb.rpc("transition_case", { p_case: c.id, p_transition: "T10", p_as: "customer", p_customer_text: t(TRANSITIONS.T10.customerText, "Bạn đã rút vụ việc."), p_payload: { reason: text || null } });
        if (e) throw e;
      } else {
        const { error: e } = await session.sb.rpc("record_case_event", {
          p_case: c.id, p_event: "case.withdraw_requested", p_as: "customer",
          p_customer_text: t("You asked to withdraw the case. The bank will review it.", "Bạn đã đề nghị rút vụ việc. Ngân hàng sẽ xem xét."), p_payload: { note: text },
        });
        if (e) throw e;
      }
      setPanel("none"); setText(""); await load();
    } catch (e) {
      setMsg((e as { message?: string }).message?.includes("banned_phrase") ? t("This text uses a phrase that is not allowed. Please rewrite it.", "Nội dung có cụm từ không được phép. Hãy viết lại.") : t("Could not send. Try again later.", "Chưa gửi được. Hãy thử lại sau."));
    } finally { setBusy(false); }
  }

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 pb-20 pt-6">
      {isNew && c.state === "submitted_to_kip" && (
        <div className="fade-in mb-5 rounded-2xl bg-primary-soft px-5 py-4 text-primary-ink">
          <p className="font-medium">{t(`${TRANSITIONS.T1.customerText.split(". ")[0]}.`, "Vụ việc của bạn đã được gửi lên Kip.")}</p>
          <p className="mt-1 text-sm">{t("The bank has not confirmed it yet. Sending to Kip did not notify your bank or the police, so call them yourself if you have not.", "Ngân hàng chưa xác nhận. Gửi lên Kip không có nghĩa là ngân hàng hay công an đã được báo, nên hãy tự gọi cho họ nếu bạn chưa gọi.")}</p>
        </div>
      )}
      <p className="px-1"><span className="inline-flex rounded-full bg-container px-3 py-1 text-sm text-ink-muted">{t("Case", "Vụ việc")} <span className="ml-1 font-medium text-ink tabular-nums">{c.code}</span></span></p>
      <h1 className="mt-3 px-1 text-[26px] font-medium leading-[1.25] tracking-tight text-balance">{c.state === "info_requested" ? (infoAnswered ? t("Information sent, waiting for the bank to review", "Đã gửi thông tin, chờ ngân hàng xem") : t("The bank needs more from you", "Ngân hàng cần bạn bổ sung thông tin")) : c.state === "closed" ? t("Case closed", "Vụ việc đã đóng") : c.state === "declined_by_bank" ? t(`${bankName} did not accept the case`, `${bankName} không tiếp nhận vụ việc`) : processing ? t(`${bankName} is handling your case`, `${bankName} đang xử lý vụ việc của bạn`) : accepted ? t(`${bankName} accepted your case`, `${bankName} đã tiếp nhận vụ việc của bạn`) : t("Sent to Kip, waiting for the bank to accept", "Đã gửi lên Kip, chờ ngân hàng tiếp nhận")}</h1>
      <section aria-labelledby="moc" className={`${card} mt-5 p-5`}>
        <h2 id="moc" className="text-sm font-medium text-ink-muted">{t("Recorded milestones", "Các mốc đã ghi nhận")}</h2>
        <div className="mt-3"><CaseMilestones state={c.state} events={events} bankName={bankName} /></div>
        <p className="mt-3 text-xs leading-relaxed text-ink-muted">{t("Times come from the case log. A milestone without a time has not been recorded yet; it does not mean it is late. Steps after acceptance have no common deadline across banks.", "Thời gian lấy từ nhật ký vụ việc. Mốc chưa có giờ là chưa được ghi nhận, không có nghĩa là bị trễ. Các bước sau khi tiếp nhận không có thời hạn chung giữa các ngân hàng.")}</p>
      </section>
      {(() => {
        const dueIso = typeof infoReq?.payload?.due === "string" ? (infoReq.payload.due as string) : null;
        const declineReason = [...events].reverse().find((e) => e.event === "case.declined")?.payload?.reason as string | undefined;
        const n = nextStepFor(c.state, {
          bankName, infoAnswered, declineReason,
          withdrawPending: pendingCustomerAsk(events)?.kind === "withdraw",
          infoOverdue: !!dueIso && dueIso < todayVn,
        }, lang);
        const tone = n.who === "customer" ? "bg-caution-soft text-caution-ink" : "bg-primary-soft text-primary-ink";
        return (
          <section aria-labelledby="next" className={`mt-4 rounded-2xl px-5 py-4 ${n.who === "none" ? "bg-container" : tone}`}>
            <p className="text-xs font-medium uppercase tracking-wide opacity-80">{n.who === "customer" ? t("Your turn", "Đến lượt bạn") : n.who === "bank" ? t("Next step", "Bước tiếp theo") : t("Now", "Hiện tại")}</p>
            <h2 id="next" className="mt-1 font-medium text-ink">{n.title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-ink-body">{n.body}</p>
          </section>
        );
      })()}

      {infoReq && !infoAnswered && (
        <section aria-labelledby="todo" className="mt-4 rounded-2xl bg-caution-soft p-5">
          <h2 id="todo" className="text-lg font-medium">{t("Your to-do", "Việc bạn cần làm")}</h2>
          <p className="mt-1 text-[15px] leading-relaxed">{infoReq.customer_text}</p>
          {due && <p className="mt-1 text-sm text-ink-body">{t("Deadline set by the bank:", "Hạn ngân hàng đặt:")} {due}</p>}
          <p className="mt-1 text-sm text-ink-body">{t(`For anything you don’t have, press “${NONE}”. Sending what you have is better than waiting to have it all.`, `Mục nào không có, bấm “${NONE}”. Gửi những gì bạn đang có sẽ tốt hơn là chờ có đủ mới gửi.`)}</p>
          <ol className="mt-4 space-y-5">
            {reqItems.map((it, i) => {
              const a = answers[i] ?? { text: "", file: null, kind: "other" };
              const set = (p: Partial<typeof a>) => setAnswers({ ...answers, [i]: { ...a, ...p } });
              return (
                <li key={i}>
                  <label htmlFor={`ans-${i}`} className="block font-medium"><span className="tabular-nums">{i + 1}.</span> {it}</label>
                  <textarea id={`ans-${i}`} rows={2} maxLength={2000} className={`${inputCls()} mt-2 py-2`} value={a.text} onChange={(e) => set({ text: e.target.value })} />
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button type="button" aria-pressed={a.text === NONE} onClick={() => set({ text: a.text === NONE ? "" : NONE })}
                      className={`inline-flex min-h-11 items-center rounded-full px-4 text-sm font-medium ring-1 ${a.text === NONE ? "bg-primary-ink text-white ring-primary-ink" : "bg-surface text-primary-ink ring-line-strong"}`}>{NONE}</button>
                    <label htmlFor={`ansk-${i}`} className="sr-only">{t(`File type for item ${i + 1}`, `Loại tệp cho mục ${i + 1}`)}</label>
                    <select id={`ansk-${i}`} value={a.kind} onChange={(e) => set({ kind: e.target.value })} className="min-h-11 rounded-full bg-surface px-4 text-sm ring-1 ring-line-strong">
                      {Object.entries(L.EVIDENCE_KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    <label className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-surface px-4 text-sm font-medium text-primary-ink">
                      {a.file ? a.file.name : t("+ Attach file", "+ Đính kèm tệp")}
                      <input type="file" accept="image/jpeg,image/png,application/pdf" className="sr-only" onChange={(e) => set({ file: e.target.files?.[0] ?? null })} />
                    </label>
                  </div>
                </li>
              );
            })}
          </ol>
          {ansErr && <p role="alert" className="mt-3 text-sm font-medium text-danger-ink">{ansErr}</p>}
          <Button className="mt-4 w-full" disabled={busy} onClick={answerItems}>{busy ? t("Sending…", "Đang gửi…") : t("Send answers", "Gửi câu trả lời")}</Button>
        </section>
      )}
      {infoAnswered && <Note tone="info">{t("You have sent your answers. The next step is the bank’s.", "Bạn đã gửi câu trả lời. Bước tiếp theo là của ngân hàng.")}</Note>}
      {c.state === "closed" && c.outcome_code && (
        <div className={`${card} mt-4 px-5 py-4`}>
          <p className="text-sm text-ink-muted">{t("Outcome recorded by the bank", "Kết quả ngân hàng ghi nhận")}</p>
          <p className="mt-1 text-lg font-medium">{L.OUTCOMES[c.outcome_code] ?? c.outcome_code}{c.outcome_refunded_vnd ? `: ${formatVnd(Number(c.outcome_refunded_vnd), lang)}` : ""}</p>
        </div>
      )}

      <SectionTitle>{t("What you can do", "Bạn có thể làm gì")}</SectionTitle>
      <ul className={`${card} mt-3 overflow-hidden text-[15px]`}>
        <li className="flex items-center gap-4 px-5 py-5"><IconDot size={40}><PhoneIcon size={20} /></IconDot><span>{t("Call your bank’s hotline and read out case code", "Gọi tổng đài ngân hàng và đọc mã vụ việc")} <b className="font-medium">{c.code}</b>.</span></li>
        <li className="flex items-center gap-4 border-t border-line px-5 py-5"><IconDot size={40}><ShieldIcon size={20} /></IconDot><span>{t("Report it to the police.", "Báo công an.")} <Link href="/after#police" className="font-medium text-primary-ink underline underline-offset-2">{t("How to report", "Cách báo")}</Link></span></li>
        <li className="flex items-center gap-4 border-t border-line px-5 py-5"><IconDot size={40}><ImageIcon size={20} /></IconDot><span>{t("Keep messages and transaction screenshots. Add them to the case below.", "Giữ lại tin nhắn và ảnh chụp giao dịch. Thêm vào vụ việc ở bên dưới.")}</span></li>
      </ul>
      {session && (
        <section aria-labelledby="self" className={`${card} mt-4 p-5`}>
          <h2 id="self" className="font-medium">{t("Record what you did yourself", "Ghi lại việc bạn đã tự làm")}</h2>
          <p className="mt-1 text-sm leading-relaxed text-ink-muted">{t("Your own notes go on the timeline, even if the bank does not reply on Kip. They do not notify anyone and do not change the case status.", "Ghi chú của bạn sẽ hiện trên dòng thời gian, kể cả khi ngân hàng chưa trả lời trên Kip. Ghi chú không báo cho ai và không đổi trạng thái vụ việc.")}</p>
          <div className="mt-4"><SelfRecord sb={session.sb} caseId={c.id} onSaved={load} /></div>
        </section>
      )}
      <div className="mt-5 flex gap-3 rounded-2xl bg-caution-soft px-5 py-4 text-sm leading-relaxed text-caution-ink">
        <span className="mt-0.5"><ShieldIcon /></span>
        <p>{t("No one from Kip or your bank will ask for your password or OTP, or tell you to send more money to “get your money back”.", "Kip và ngân hàng của bạn sẽ không bao giờ hỏi mật khẩu, mã OTP, hay bảo bạn chuyển thêm tiền để “lấy lại tiền”.")}</p>
      </div>

      <SectionTitle>{t("Timeline", "Dòng thời gian")}</SectionTitle>
      <p className="mt-1 px-1 text-sm text-ink-muted">{t("Everything that has happened to the case, in order. The demo sends no email or SMS: updates only appear on this page.", "Mọi việc đã xảy ra với vụ việc, theo thứ tự. Bản demo không gửi email hay SMS: cập nhật chỉ hiện trên trang này.")}</p>
      <ol className={`${card} mt-3 px-5 py-5`}>
        {events.map((e, i) => (
          <li key={e.id} className="relative pb-5 pl-7 last:pb-0">
            {i < events.length - 1 && <span aria-hidden="true" className="absolute left-[5px] top-4 h-full w-0.5 rounded-full bg-container-high" />}
            <span aria-hidden="true" className={`absolute left-0 top-1.5 size-3 rounded-full ${i === events.length - 1 ? "bg-primary ring-4 ring-primary-soft" : "bg-primary-ink"}`} />
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-muted">
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${e.actor_kind === "bank_staff" ? "bg-primary-soft text-primary-ink" : e.actor_kind === "customer" ? "bg-caution-soft text-caution-ink" : "bg-container-high text-ink-body"}`}>{e.actor_kind === "bank_staff" ? bankName : e.actor_kind === "customer" ? t("You", "Bạn") : "Kip"}</span>
              <span>{formatDateTime(e.created_at, lang)}</span>
              <span className="text-xs">· {e.transition_id ? t("Status change", "Đổi trạng thái") : e.event === "message.posted" ? t("Message", "Tin nhắn") : e.event === "customer.self_record" ? t("Your own record", "Bạn tự ghi") : t("Record", "Ghi nhận")}{e.actor_kind === "bank_staff" && e.manual_record ? t(", entered by staff", ", do nhân viên nhập") : ""}</span>
            </p>
            <p className="mt-0.5 font-medium">{eventText(e, lang)}</p>
          </li>
        ))}
      </ol>

      <Link href={`/case/${c.id}/summary`} className={`${card} mt-4 flex items-center gap-4 px-5 py-4 transition-colors hover:bg-container`}>
        <IconDot size={40}><DocIcon size={20} /></IconDot>
        <span className="flex-1"><span className="block font-medium">{t("Download case summary", "Tải bản tóm tắt vụ việc")}</span><span className="block text-sm text-ink-muted">{t("Transactions, what you reported, evidence and timeline. Save as PDF or print.", "Giao dịch, những gì bạn đã khai, bằng chứng và dòng thời gian. Lưu thành PDF hoặc in ra.")}</span></span>
        <span aria-hidden="true" className="text-primary-ink">›</span>
      </Link>

      {c.state !== "closed" && c.state !== "declined_by_bank" && (
        <>
          <SectionTitle>{t("Evidence", "Bằng chứng")}</SectionTitle>
          <div className={`${card} mt-3 px-5 pb-5 pt-2`}><EvidenceUpload caseId={c.id} canDelete={c.state === "submitted_to_kip"} /></div>
          <section aria-labelledby="thread">
            <h2 id="thread" className="mt-10 flex items-center gap-3 px-1 text-lg font-medium"><IconDot size={36} tone="neutral"><ChatIcon size={18} /></IconDot>{t("Messages with the bank", "Tin nhắn với ngân hàng")}</h2>
            <p className="mt-2 px-1 text-sm text-ink-muted">{t("Send corrections, extra details or questions to the bank here. Never send passwords, OTPs or full card numbers.", "Gửi đính chính, thông tin thêm hoặc câu hỏi cho ngân hàng ở đây. Không bao giờ gửi mật khẩu, mã OTP hay số thẻ đầy đủ.")}</p>
            <div className={`${card} mt-3 px-5 pb-5 pt-2`}><MessageThread caseId={c.id} viewer="customer" canPost accepted={!!accepted} itemLabel={itemLabel} refreshKey={threadKey} /></div>
          </section>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button variant="secondary" onClick={() => setPanel(panel === "withdraw" ? "none" : "withdraw")}>{c.state === "submitted_to_kip" ? t("Withdraw case", "Rút vụ việc") : t("Ask to withdraw", "Đề nghị rút vụ việc")}</Button>
          </div>
          {panel === "withdraw" && (
            <div className="mt-4">
              <label htmlFor="t" className="text-sm font-medium">{t("Reason (optional)", "Lý do (không bắt buộc)")}</label>
              <textarea id="t" rows={3} className={`${inputCls()} mt-2 py-3`} value={text} onChange={(e) => setText(e.target.value)} />
              {msg && <Note tone="danger">{msg}</Note>}
              <Button className="mt-3 w-full" disabled={busy} onClick={() => act("withdraw")}>
                {c.state === "submitted_to_kip" ? t("Withdraw case", "Rút vụ việc") : t("Send withdrawal request", "Gửi đề nghị rút vụ việc")}
              </Button>
            </div>
          )}
        </>
      )}
      {(c.state === "closed" || c.state === "declined_by_bank") && (
        <section aria-labelledby="thread">
          <h2 id="thread" className="mt-10 flex items-center gap-3 px-1 text-lg font-medium"><IconDot size={36} tone="neutral"><ChatIcon size={18} /></IconDot>{t("Messages with the bank", "Tin nhắn với ngân hàng")}</h2>
          <MessageThread caseId={c.id} viewer="customer" canPost={false} accepted={!!accepted} itemLabel={itemLabel} />
        </section>
      )}
      {c.state !== "draft" && (
        <section aria-labelledby="rec" className={`${card} mt-8 p-5`}>
          <h2 id="rec" className="flex items-center gap-3 text-lg font-medium"><IconDot size={36} tone="neutral"><KeyIcon size={18} /></IconDot>{t("Open this case on another device", "Mở vụ việc này trên máy khác")}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-body">{t("The demo keeps your case in this browser. Create a recovery code to open it in another browser or device. Each code works once.", "Bản demo giữ vụ việc trong trình duyệt này. Tạo mã mở lại để mở trên trình duyệt hoặc máy khác. Mỗi mã chỉ dùng được một lần.")}</p>
          {recovery ? (
            <div className="mt-3 rounded-xl bg-container px-4 py-4">
              <p className="text-sm text-ink-muted">{t("Case code", "Mã vụ việc")} <b className="text-ink">{c.code}</b>, {t("recovery code:", "mã mở lại:")}</p>
              <p className="mt-1 select-all font-mono text-2xl font-medium tracking-wider">{recovery}</p>
              <button type="button" className="mt-2 min-h-11 text-sm font-medium text-primary-ink" onClick={() => navigator.clipboard?.writeText(`${c.code} ${recovery}`)}>{t("Copy", "Sao chép")}</button>
              <p className="mt-2 text-sm text-ink-body">{t("Write it down now; Kip will not show this code again. Do not give it to anyone, even someone who says they work for a bank. Reopen the case on the", "Hãy ghi lại ngay, Kip sẽ không hiện lại mã này. Đừng đưa mã cho ai, kể cả người tự nhận là nhân viên ngân hàng. Mở lại vụ việc ở trang")} <Link href="/reopen" className="font-medium text-primary-ink underline">{t("Reopen a case", "Mở lại vụ việc")}</Link>{t(" page.", ".")}</p>
            </div>
          ) : (
            <Button variant="secondary" className="mt-3" onClick={makeRecovery}>{t("Create recovery code", "Tạo mã mở lại")}</Button>
          )}
          {recoveryErr && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{recoveryErr}</p>}
        </section>
      )}
      <p className="mt-10 text-center text-sm"><Link href="/staff" className="font-medium text-primary-ink underline">{t("Switch to the Bank A (simulated) staff view", "Chuyển sang màn hình nhân viên Ngân hàng A (mô phỏng)")}</Link></p>
    </main>
  );
}
