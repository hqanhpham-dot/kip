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
import { labels, PRIORITY_LABEL, type CaseRow, type EventRow, type IndicatorRow, type MessageRow, type NoteRow, type Priority, type TxRow } from "@/lib/case-types";
import { caseCompleteness, COMPLETENESS_LABEL, COMPLETENESS_LABEL_VI, form01ForRow, infoRequestCount, infoRequestHistory, nextAction, openEscalation, pendingCustomerAsk, queueOf, suggestInfoItems } from "@/lib/staff";
import { applyTransition, TRANSITIONS, type TransitionId } from "@/domain/case-state";
import { bannedWhy, findBannedPhrases } from "@/domain/banned-phrases";
import { useLang } from "@/components/lang-provider";
import { bankName, type Lang, type T, tFor } from "@/lib/i18n";
import { referenceMilestones, type DeadlineRule } from "@/domain/business-days";
import { formatDateTime, formatTime, formatVnd, groupAccount } from "@/lib/format";
import { eventText } from "@/lib/case-summary";

const ACTION_LABEL: Partial<Record<TransitionId, string>> = {
  T2: "Accept case", T4: "Ask customer for more", T3: "Decline case", T5: "Confirm info received",
  T6: "Record support request sent", T7: "Record receiving bank's response", T8: "Close with outcome", T9: "Close early",
};
const ACTION_LABEL_VI: Partial<Record<TransitionId, string>> = {
  T2: "Tiếp nhận vụ việc", T4: "Hỏi khách thêm thông tin", T3: "Không tiếp nhận", T5: "Xác nhận đã nhận thông tin",
  T6: "Ghi nhận đã gửi đề nghị hỗ trợ", T7: "Ghi nhận phản hồi của ngân hàng nhận tiền", T8: "Đóng kèm kết quả", T9: "Đóng sớm",
};
const DECLINE_REASONS = (tr: T): Record<string, string> => ({
  not_customer: tr("The reporter is not a customer of this bank", "Người khai không phải khách hàng của ngân hàng này"), out_of_scope: tr("Out of scope under the bank's rules", "Ngoài phạm vi theo quy định của ngân hàng"), other: tr("Other", "Khác"),
});
const CLOSE_EARLY = (tr: T): Record<string, string> => ({
  duplicate: tr("Duplicate of another case", "Trùng với vụ việc khác"), customer_withdrew: tr("Customer withdrew", "Khách rút vụ việc"), not_eligible: tr("Not eligible under the bank's rules after review", "Không đủ điều kiện theo quy định của ngân hàng sau khi xem xét"),
});
// Lý do đóng sớm (T9) gắn sẵn với mã kết quả.
const CLOSE_EARLY_OUTCOME: Record<string, string> = { duplicate: "duplicate", customer_withdrew: "withdrawn", not_eligible: "out_of_scope" };
// Kết quả khi đóng bình thường (T8).
const CLOSE_OUTCOMES = ["refunded_full", "refunded_partial", "not_refunded", "referred_police"] as const;
const vnDate = (d: string) => d.split("-").reverse().join("/");
// Yêu cầu bổ sung: mỗi dòng một mục, khách trả lời từng mục.
const itemList = (s: string | undefined) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 20);
const RECORD_ONLY: { event: string; label: string; vi: string }[] = [
  { event: "owner.verified", label: "Account holder verified", vi: "Đã xác minh chủ tài khoản" },
  { event: "police_doc.received", label: "Police document received", vi: "Đã nhận văn bản của công an" },
];

/** Câu khách đọc theo mẫu, bản tiếng Việt (bản tiếng Anh: TRANSITIONS[...].customerText). */
const CUSTOMER_TEXT_VI: Partial<Record<TransitionId, string>> = {
  T2: "Ngân hàng mô phỏng đã tiếp nhận vụ việc của bạn lúc {time}.",
  T3: "Ngân hàng mô phỏng chưa tiếp nhận vụ việc của bạn. Lý do: {reason}",
  T4: "Ngân hàng mô phỏng cần bạn bổ sung: {items}, trước ngày {due}.",
  T5: "Ngân hàng mô phỏng đã nhận thông tin bổ sung của bạn.",
  T6: "Nhân viên ghi nhận đã gửi đề nghị hỗ trợ ngày {date}.",
};

function defaultText(id: TransitionId, f: Record<string, string>, lang: Lang = "en"): string {
  const now = new Date().toISOString();
  const tpl = (k: TransitionId) => (lang === "vi" ? CUSTOMER_TEXT_VI[k] : undefined) ?? TRANSITIONS[k].customerText;
  switch (id) {
    case "T2": return tpl("T2").replace("{time}", formatTime(now, lang));
    case "T3": return tpl("T3").replace("{reason}", f.explain || "…");
    case "T4": return tpl("T4").replace("{items}", itemList(f.items).join("; ") || "…").replace("{due}", f.due ? vnDate(f.due) : "…");
    case "T5": return tpl("T5");
    case "T6": return tpl("T6").replace("{date}", f.day_t ? f.day_t.split("-").reverse().join("/") : "…");
    default: return f.text ?? "";
  }
}

export function View() {
  const lang = useLang();
  const tr = tFor(lang);
  const L = labels(lang);
  const AL = lang === "vi" ? ACTION_LABEL_VI : ACTION_LABEL;
  const CL = lang === "vi" ? COMPLETENESS_LABEL_VI : COMPLETENESS_LABEL;
  const fmt = (iso: string) => formatDateTime(iso, lang);
  const money = (n: number) => formatVnd(n, lang);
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
      <ErrorBox>{tr("This case was not found in your simulated bank. The link may be wrong, or the case belongs to another demo session.", "Không tìm thấy vụ việc này trong ngân hàng mô phỏng của bạn. Có thể đường link bị sai, hoặc vụ việc thuộc phiên demo khác.")}</ErrorBox>
      <Link href="/staff" className="mt-4 inline-block text-sm font-medium text-primary-ink">{tr("← Back to case list", "← Về danh sách vụ việc")}</Link>
    </StaffShell>
  );
  if (!c) return <Loading />;

  const comp = caseCompleteness(txs, lang);
  const total = txs.reduce((s, t) => s + Number(t.amount_vnd), 0);
  const next = nextAction(c, queueOf(c, events), events, lang);
  const lastCustomerText = [...events].reverse().find((e) => e.visible_to_customer && e.customer_text)?.customer_text;
  const interbank = [...events].reverse().find((e) => e.event === "case.interbank_request_recorded");
  const dayT = interbank?.payload?.day_t as string | undefined;
  const milestones = dayT ? referenceMilestones(dayT, rules, []) : [];
  const preview = dialog ? defaultText(dialog, f, lang) : "";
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
  const suggestions = suggestInfoItems(txs, history, lang).filter((x) => !itemList(f.items).includes(x));
  const openDialog = (t: TransitionId, init: Record<string, string> = {}) => { setDialog(t); setF(t === "T6" ? { bank: txs[0]?.receiving_bank ?? "", ...init } : init); setDlgErr(null); };

  function required(): string | null {
    switch (dialog) {
      case "T3": return !f.reason ? tr("Choose a reason for declining.", "Chọn lý do không tiếp nhận.") : (f.explain ?? "").trim().length < 5 ? tr("Write an explanation for the customer.", "Viết lời giải thích cho khách.") : null;
      case "T4": return itemList(f.items).length === 0 ? tr("Say exactly what the customer needs to add.", "Ghi rõ khách cần bổ sung những gì.") : !f.due ? tr("Choose the bank's deadline for the answer.", "Chọn hạn trả lời do ngân hàng đặt.") : null;
      case "T6": return !f.day_t ? tr("Choose the date the request was sent (day T).", "Chọn ngày gửi đề nghị (ngày T).") : !(f.bank ?? "").trim() ? tr("Enter the receiving bank.", "Nhập ngân hàng nhận tiền.") : null;
      case "T7": return (f.text ?? "").trim().length < 5 ? tr("Write the text the customer will read.", "Viết nội dung khách sẽ đọc.") : null;
      case "T8": return !f.outcome ? tr("Choose an outcome.", "Chọn kết quả.") : refundOutcome && !(Number(f.refunded) > 0) ? tr("Enter the amount the bank recorded as refunded.", "Nhập số tiền ngân hàng ghi nhận đã hoàn.") : (f.text ?? "").trim().length < 5 ? tr("Write the text the customer will read.", "Viết nội dung khách sẽ đọc.") : null;
      case "T9": return !f.reason ? tr("Choose a reason for closing early.", "Chọn lý do đóng sớm.") : (f.text ?? "").trim().length < 5 ? tr("Write an explanation for the customer.", "Viết lời giải thích cho khách.") : null;
      case "T2": return needsOwner ? tr("Filed on behalf: record contact with the account holder first.", "Vụ việc khai hộ: hãy ghi nhận đã liên hệ chủ tài khoản trước.") : null;
      default: return null;
    }
  }

  async function submit() {
    if (!session || !c || !dialog) return;
    const r = required();
    if (r) { setDlgErr(r); return; }
    if (banned.length) { setDlgErr(tr(`This phrase is not allowed: “${banned[0].match}”. ${banned[0].why}`, `Không được dùng cụm từ “${banned[0].match}”. ${bannedWhy(banned[0], "vi")}`)); return; }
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
      setDlgErr(m.includes("banned_phrase") ? tr("The text uses a phrase that is not allowed.", "Nội dung có cụm từ không được phép.") : m.includes("outcome_required") ? tr("Choose an outcome.", "Chọn kết quả.") : m.includes("refunded_amount_required") ? tr("Enter the refunded amount.", "Nhập số tiền đã hoàn.") : m.includes("due_date_required") ? tr("Choose a deadline.", "Chọn hạn.") : tr(`Could not save: ${m}`, `Chưa lưu được: ${m}`));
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
    if (prio.p !== "normal" && prio.reason.trim().length < 5) { setSideErr(tr("Give a reason for the priority (at least 5 characters).", "Ghi lý do đặt ưu tiên (ít nhất 5 ký tự).")); return; }
    if (await side("set_case_priority", { p_case: c.id, p_priority: prio.p, p_reason: prio.reason }, tr("Could not save the priority", "Chưa lưu được mức ưu tiên"))) setPrio(null);
  }

  async function saveEscalation() {
    if (!esc || !c) return;
    if (esc.text.trim().length < 5) { setSideErr(esc.mode === "raise" ? tr("Say why the team lead needs to look (at least 5 characters).", "Ghi lý do cần trưởng nhóm xem (ít nhất 5 ký tự).") : tr("Say what the team lead decided (at least 5 characters).", "Ghi trưởng nhóm đã quyết định gì (ít nhất 5 ký tự).")); return; }
    const ok = esc.mode === "raise"
      ? await side("escalate_case", { p_case: c.id, p_reason: esc.text }, tr("Could not escalate to the team lead", "Chưa chuyển được lên trưởng nhóm"))
      : await side("resolve_escalation", { p_case: c.id, p_note: esc.text }, tr("Could not record it", "Chưa ghi nhận được"));
    if (ok) setEsc(null);
  }

  async function addNote() {
    if (!session || !c || !note.trim()) return;
    setSideErr(null);
    const { error: e } = await session.sb.from("case_notes").insert({ case_id: c.id, body: note.trim() });
    if (e) { setSideErr(tr(`Could not save the note: ${e.message}`, `Chưa lưu được ghi chú: ${e.message}`)); return; }
    setNote(""); await load();
  }

  async function record(event: string) {
    if (!session) return;
    await session.sb.rpc("record_case_event", { p_case: id, p_event: event, p_as: "staff" });
    await load();
  }

  return (
    <StaffShell>
      <Link href="/staff" className="text-sm font-medium text-primary-ink">{tr("← Case list", "← Danh sách vụ việc")}</Link>
      <nav aria-label={tr("Case sections", "Các phần của vụ việc")} className="sticky top-0 z-10 -mx-4 mt-2 flex gap-1 overflow-x-auto border-b border-line bg-[#f6f8f8] px-4 lg:-mx-8 lg:px-8">
        {[["overview", tr("1. Overview", "1. Tổng quan")], ["check", tr("2. Check", "2. Đối chiếu")], ["evidence", tr("3. Evidence", "3. Bằng chứng")], ["act", tr("4. Act", "4. Xử lý")]].map(([h, l]) => (
          <a key={h} href={`#${h}`} className="flex min-h-11 items-center whitespace-nowrap border-b-2 border-transparent px-3 text-sm font-medium text-ink-body transition-colors hover:border-line-strong hover:text-primary-ink">{l}</a>
        ))}
      </nav>
      <div className="mt-3 grid gap-8 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {/* 1. Tổng quan: ai, bao nhiêu, đang ở đâu, việc tiếp theo */}
          <section id="overview" className="scroll-mt-14">
            <p className="text-sm text-ink-muted">{c.code} {c.is_sample ? tr("· sample case", "· vụ việc mẫu") : tr("· case you filed", "· vụ việc bạn đã gửi")}</p>
            <h1 className="mt-1 text-xl font-semibold leading-snug">
              {tr(
                `${c.contact_name ?? "Customer"} sent ${money(total)} after being scammed (${L.SCAM_TYPES[c.scam_type ?? "other"]?.toLowerCase()}).`,
                `${c.contact_name ?? "Khách"} đã chuyển ${money(total)} sau khi bị lừa (${L.SCAM_TYPES[c.scam_type ?? "other"]?.toLowerCase()}).`,
              )}
            </h1>
            {c.description && (
              <blockquote className="mt-2 border-l-2 border-line-strong pl-3 text-sm leading-relaxed text-ink-body">
                <span className="sr-only">{tr("In the customer’s words: ", "Lời của khách: ")}</span>“{c.description}”
              </blockquote>
            )}
            <div className="mt-4 rounded-[6px] bg-primary-soft px-4 py-3 ring-1 ring-line">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary-ink">{tr("Next action", "Việc tiếp theo")}</p>
              <p className="mt-0.5 font-semibold">{next}</p>
              {next !== "—" && <a href="#act" className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline underline-offset-2">{tr("Go to Act", "Đến phần Xử lý")}</a>}
            </div>
            <CaseMilestones compact state={c.state} events={events} bankName={bankName("Bank A", lang)} />
            {ask && ask.kind !== "message" && (
              <div role="note" className="mt-4 rounded-[6px] bg-caution-soft px-4 py-3 text-sm text-caution-ink ring-1 ring-line">
                <p className="font-semibold">{ask.kind === "withdraw" ? tr("Customer asked to withdraw", "Khách đề nghị rút vụ việc") : tr("Customer sent a correction", "Khách gửi đính chính")} {tr("at", "lúc")} {fmt(ask.event.created_at)}</p>
                {typeof ask.event.payload?.note === "string" && ask.event.payload.note && <p className="mt-1">“{ask.event.payload.note as string}”</p>}
                {ask.kind === "withdraw" && (allowed.includes("T9")
                  ? <p className="mt-1">{tr("If the bank agrees, close early with the reason “Customer withdrew”. If not, message the customer with the reason.", "Nếu ngân hàng đồng ý, đóng sớm với lý do “Khách rút vụ việc”. Nếu không, nhắn cho khách kèm lý do.")}</p>
                  : <p className="mt-1">{tr("The case is waiting for customer info: confirm the info first, then close early with “Customer withdrew”, or message the customer why it cannot be withdrawn yet.", "Vụ việc đang chờ khách bổ sung: hãy xác nhận đã nhận thông tin trước, rồi đóng sớm với lý do “Khách rút vụ việc”, hoặc nhắn cho khách lý do chưa rút được.")}</p>)}
                {ask.kind === "withdraw" && allowed.includes("T9") && (
                  <Button variant="secondary" className="mt-2" onClick={() => openDialog("T9", { reason: "customer_withdrew" })}>{tr("Close early at customer’s request…", "Đóng sớm theo đề nghị của khách…")}</Button>
                )}
              </div>
            )}
            <p className="mt-3 text-sm">{tr("Customer called hotline:", "Khách đã gọi tổng đài:")} <b>{c.bank_called === "yes" ? tr("Yes", "Rồi") : c.bank_called === "no" ? tr("Not when reporting", "Chưa gọi lúc khai") : tr("Not stated", "Không nêu")}</b>{c.bank_called === "yes" && c.bank_call_ref ? <> · {tr("call reference", "mã tham chiếu cuộc gọi")} <b className="tabular-nums">{c.bank_call_ref}</b></> : null}</p>
            {c.filed_by === "on_behalf" && (
              <p className="mt-3 text-sm"><Badge tone="neutral">{tr("On behalf", "Khai hộ")}</Badge> {tr("Account holder:", "Chủ tài khoản:")} <b>{c.owner_name}</b> ({tr(`filed by their ${L.RELATIONS[c.owner_relation ?? "other"]?.toLowerCase()}`, `người khai: ${L.RELATIONS[c.owner_relation ?? "other"]?.toLowerCase()}`)}). {c.owner_contacted ? tr("Account holder contacted.", "Đã liên hệ chủ tài khoản.") : tr("Contact the account holder before accepting.", "Hãy liên hệ chủ tài khoản trước khi tiếp nhận.")}</p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-line py-3 text-sm">
              {infoRequestCount(events) > 0 && <span>{tr("Info requests:", "Số lần hỏi thêm:")} <b className="tabular-nums">{infoRequestCount(events)}</b></span>}
              <span>{tr("Owner:", "Người phụ trách:")} <b>{c.assigned_to ? (mine ? tr("You", "Bạn") : members.find((m) => m.user_id === c.assigned_to)?.display_name ?? tr("Another staff member", "Nhân viên khác")) : tr("Unassigned", "Chưa ai nhận")}</b></span>
              {me && me.role !== "staff" && members.length > 1 && (
                <>
                  <label htmlFor="assign-to" className="sr-only">{tr("Assign to", "Giao cho")}</label>
                  <select id="assign-to" value={c.assigned_to ?? ""} onChange={(e) => side("assign_case", { p_case: c.id, p_user: e.target.value || null }, tr("Could not assign the case", "Chưa giao được vụ việc"))}
                    className="min-h-11 rounded-[6px] bg-surface px-2 ring-1 ring-line-strong">
                    <option value="">{tr("Unassigned", "Chưa ai nhận")}</option>
                    {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}{m.user_id === session?.userId ? tr(" (you)", " (bạn)") : ""}</option>)}
                  </select>
                </>
              )}
              {c.state !== "draft" && (mine
                ? <Button variant="quiet" onClick={() => side("assign_case", { p_case: c.id, p_user: null }, tr("Could not release the case", "Chưa trả được vụ việc"))}>{tr("Release case", "Trả vụ việc")}</Button>
                : <Button variant="secondary" onClick={() => side("assign_case", { p_case: c.id, p_user: session?.userId }, tr("Could not take the case", "Chưa nhận được vụ việc"))}>{tr("Take case", "Nhận vụ việc")}</Button>)}
              <span className="ml-auto">{tr("Priority:", "Ưu tiên:")} <Badge tone={c.priority === "normal" ? "neutral" : c.priority === "urgent" ? "danger" : "lookup"}>{L.PRIORITY_LABEL[c.priority]}</Badge></span>
              {!prio && <Button variant="quiet" aria-label={tr("Change priority", "Đổi mức ưu tiên")} onClick={() => setPrio({ p: c.priority, reason: prioReason ?? "" })}>{tr("Change", "Đổi")}</Button>}
            </div>
            {c.priority !== "normal" && prioReason && !prio && <p className="mt-2 text-sm text-ink-muted">{tr("Priority reason (hidden from customer):", "Lý do ưu tiên (khách không thấy):")} {prioReason}</p>}
            {prio && (
              <div className="mt-3 rounded-[6px] bg-sunk px-4 py-3">
                <label className="block text-sm font-semibold" htmlFor="prio">{tr("Priority", "Mức ưu tiên")}</label>
                <select id="prio" className={`${inputCls()} mt-2`} value={prio.p} onChange={(e) => setPrio({ ...prio, p: e.target.value as Priority })}>
                  {(Object.keys(PRIORITY_LABEL) as Priority[]).map((k) => <option key={k} value={k}>{L.PRIORITY_LABEL[k]}</option>)}
                </select>
                {prio.p !== "normal" && (
                  <>
                    <label className="mt-3 block text-sm font-semibold" htmlFor="prio-reason">{tr("Why (required, staff only)", "Lý do (bắt buộc, chỉ nhân viên thấy)")}</label>
                    <input id="prio-reason" maxLength={300} className={`${inputCls()} mt-2`} value={prio.reason} onChange={(e) => setPrio({ ...prio, reason: e.target.value })} placeholder={tr("e.g. the transfer was less than 1 hour ago", "ví dụ: giao dịch mới chưa tới 1 giờ")} />
                  </>
                )}
                <div className="mt-3 flex gap-2"><Button onClick={savePriority}>{tr("Save", "Lưu")}</Button><Button variant="secondary" onClick={() => setPrio(null)}>{tr("Cancel", "Hủy")}</Button></div>
              </div>
            )}
            {escOpen && (
              <div role="note" className="mt-3 rounded-[6px] bg-danger-soft px-4 py-3 text-sm text-danger-ink ring-1 ring-line">
                <p className="font-semibold">{tr("Escalated to team lead at", "Đã chuyển trưởng nhóm lúc")} {fmt(escOpen.event.created_at)}</p>
                <p className="mt-1">{tr("Reason (hidden from customer):", "Lý do (khách không thấy):")} {escOpen.reason}</p>
                {isLead
                  ? !esc && <Button variant="secondary" className="mt-2" onClick={() => setEsc({ mode: "resolve", text: "" })}>{tr("Record as resolved…", "Ghi nhận đã xử lý…")}</Button>
                  : <p className="mt-1">{tr("Waiting for the team lead. You can keep handling the case as usual.", "Đang chờ trưởng nhóm. Bạn vẫn xử lý vụ việc như bình thường.")}</p>}
              </div>
            )}
            {lastResolved?.event === "case.escalation_resolved" && typeof lastResolved.payload?.note === "string" && (
              <p className="mt-2 text-sm text-ink-muted">{tr("Team lead resolved at", "Trưởng nhóm đã xử lý lúc")} {fmt(lastResolved.created_at)}: {lastResolved.payload.note as string}</p>
            )}
            {!escOpen && canEscalate && !esc && (
              <Button variant="quiet" className="mt-1 -ml-3" onClick={() => setEsc({ mode: "raise", text: "" })}>{tr("Escalate to team lead…", "Chuyển lên trưởng nhóm…")}</Button>
            )}
            {esc && (
              <div className="mt-3 rounded-[6px] bg-sunk px-4 py-3">
                <label className="block text-sm font-semibold" htmlFor="esc-text">{esc.mode === "raise" ? tr("Why the team lead needs to look (required, staff only)", "Vì sao cần trưởng nhóm xem (bắt buộc, chỉ nhân viên thấy)") : tr("What the team lead decided (staff only)", "Trưởng nhóm đã quyết định gì (chỉ nhân viên thấy)")}</label>
                <input id="esc-text" maxLength={300} className={`${inputCls()} mt-2`} value={esc.text} onChange={(e) => setEsc({ ...esc, text: e.target.value })}
                  placeholder={esc.mode === "raise" ? tr("e.g. second complaint from the customer; decide whether to call back", "ví dụ: khách khiếu nại lần hai; cần quyết định có gọi lại không") : tr("e.g. called the customer back; keep high priority", "ví dụ: đã gọi lại cho khách; giữ mức ưu tiên cao")} />
                <div className="mt-3 flex gap-2"><Button onClick={saveEscalation}>{esc.mode === "raise" ? tr("Escalate", "Chuyển lên") : tr("Save", "Lưu")}</Button><Button variant="secondary" onClick={() => setEsc(null)}>{tr("Cancel", "Hủy")}</Button></div>
              </div>
            )}
            {sideErr && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{sideErr}</p>}
            {c.outcome_code && (
              <p className="mt-3 text-sm">{tr("Recorded outcome:", "Kết quả đã ghi nhận:")} <b>{L.OUTCOMES[c.outcome_code] ?? c.outcome_code}</b>{c.outcome_refunded_vnd ? ` · ${money(Number(c.outcome_refunded_vnd))}` : ""}</p>
            )}
          </section>

          {/* 2. Đối chiếu: trường Mẫu 01, dấu hiệu khách khai, hồ sơ liên quan */}
          <div id="check" className="mt-10 scroll-mt-14">
          <h2 className="border-b border-line pb-2 text-lg font-semibold">{tr("2. Check", "2. Đối chiếu")}</h2>
          <section className="mt-4">
            <h3 className="flex items-center gap-2 font-semibold">{tr("Transaction details (Form 01 fields)", "Chi tiết giao dịch (các mục của Mẫu 01)")} <Badge tone={comp.status === "complete" ? "ok" : comp.status === "bank_lookup" ? "lookup" : "missing"}>{CL[comp.status]}</Badge></h3>
            {txs.map((t, i) => {
              const st = Object.fromEntries(form01ForRow(t, lang).map((x) => [x.field, x.status]));
              const tag = (s: string) => <Badge tone={s === "complete" ? "ok" : s === "bank_lookup" ? "lookup" : "missing"}>{CL[s as keyof typeof CL]}</Badge>;
              const rows: [string, string, string][] = [
                [tr("Date and time", "Ngày giờ"), `${t.tx_date.split("-").reverse().join("/")} ${t.time_kind === "exact" ? t.time_from.slice(0, 5) : tr("· customer doesn't recall the time", "· khách không nhớ giờ")}`, "complete"],
                [tr("Amount", "Số tiền"), money(Number(t.amount_vnd)), "complete"],
                [tr("Paid by", "Hình thức"), L.CHANNELS[t.channel ?? "bank_transfer"] ?? L.CHANNELS.other, "complete"],
                [tr("Sending account", "Tài khoản chuyển"), t.sender_account_last4 ? tr(`•••• ${t.sender_account_last4} (look up the full number in customer records)`, `•••• ${t.sender_account_last4} (tra số đầy đủ trong hồ sơ khách hàng)`) : tr("Customer doesn't recall; look up in customer records", "Khách không nhớ; tra trong hồ sơ khách hàng"), "bank_lookup"],
                [tr("Receiving account", "Tài khoản nhận"), t.receiving_account ? groupAccount(t.receiving_account) : t.has_receipt_image ? tr("Unknown · receipt photo attached", "Chưa biết · có ảnh biên lai") : tr("Unknown", "Chưa biết"), st.receiving_account],
                [tr("Receiving bank", "Ngân hàng nhận"), t.receiving_bank ?? tr("Unknown", "Chưa biết"), st.receiving_bank],
                [tr("Transaction reference", "Mã giao dịch"), t.trace_code ?? tr("Unknown", "Chưa biết"), st.trace_code],
              ];
              return (
                <table key={t.id} className="mt-3 w-full text-left text-sm">
                  {txs.length > 1 && <caption className="pb-1 text-left text-xs text-ink-muted">{tr("Transaction", "Giao dịch")} {i + 1}</caption>}
                  <tbody>{rows.map(([k, v, s]) => (
                    <tr key={k} className="border-b border-line"><th className="w-24 py-2 pr-2 align-top font-medium text-ink-muted sm:w-40 sm:pr-3">{k}</th><td className="break-words py-2 pr-2 align-top tabular-nums sm:pr-3">{v}<div className="mt-1 sm:hidden">{tag(s)}</div></td><td className="hidden py-2 align-top sm:table-cell sm:w-[200px]">{tag(s)}</td></tr>
                  ))}</tbody>
                </table>
              );
            })}
          </section>

          {/* Dấu hiệu khách khai */}
          <section className="mt-8">
            <h3 className="font-semibold">{tr("Scammer’s contact details", "Thông tin liên lạc của người lừa đảo")}</h3>
            <p className="mt-1 text-xs text-ink-muted">{tr("Reported by the customer and not verified. Do not use this to conclude that a person or account is a scammer.", "Do khách khai, chưa được xác minh. Đừng dựa vào đây để kết luận một người hay tài khoản là kẻ lừa đảo.")}</p>
            {inds.length === 0 ? <p className="mt-2 text-sm text-ink-muted">{tr("Not provided by the customer.", "Khách không cung cấp.")}</p> : (
              <table className="mt-2 w-full text-left text-sm"><tbody>{inds.map((x) => (
                <tr key={x.id} className="border-b border-line"><th className="w-40 py-2 pr-3 font-medium text-ink-muted">{L.INDICATOR_KINDS[x.kind]?.label ?? L.INDICATOR_KINDS.other.label}</th><td className="break-all py-2">{x.value_display}</td></tr>
              ))}</tbody></table>
            )}
          </section>

          {/* Hồ sơ có thể liên quan */}
          <section className="mt-8">
            <h3 className="font-semibold">{tr("Possibly related cases in this bank", "Vụ việc có thể liên quan trong ngân hàng này")}</h3>
            <RelatedCases caseId={c.id} />
          </section>
          </div>

          {/* 3. Chứng cứ */}
          <section id="evidence" className="mt-10 scroll-mt-14">
            <h2 className="border-b border-line pb-2 text-lg font-semibold">{tr("3. Evidence", "3. Bằng chứng")}</h2>
            <p className="mt-2 text-xs text-ink-muted">{tr("Files the customer uploaded. Mark them reviewed so the customer knows the bank has them.", "Tệp khách đã tải lên. Đánh dấu đã xem để khách biết ngân hàng đã nhận.")}</p>
            <EvidenceReview caseId={c.id} />
          </section>

          {/* 4. Xử lý: ba loại thao tác tách bạch */}
          <div id="act" className="mt-10 scroll-mt-14">
            <h2 className="border-b border-line pb-2 text-lg font-semibold">{tr("4. Act", "4. Xử lý")}</h2>
            <p className="mt-2 text-sm text-ink-body">{tr("Three kinds of action, each shown differently to the customer. Internal work (taking the case, priority, escalation, notes) is hidden from the customer.", "Có ba loại thao tác, mỗi loại hiện với khách theo một cách. Việc nội bộ (nhận vụ việc, ưu tiên, chuyển lên, ghi chú) khách không thấy.")}</p>
            <section aria-labelledby="xl-a" className="mt-4 rounded-[6px] bg-sunk px-4 py-4">
              <h3 id="xl-a" className="font-semibold">{tr("Update status", "Cập nhật trạng thái")}</h3>
              <p className="mt-1 text-xs text-ink-muted">{tr("Moves the case to another step. The customer sees the new status and the text you approve in their timeline.", "Chuyển vụ việc sang bước khác. Khách thấy trạng thái mới và nội dung bạn duyệt trên dòng thời gian của họ.")}</p>
            {allowed.length === 0 ? <p className="mt-1 text-sm text-ink-muted">{tr("No steps left. The case has ended.", "Không còn bước nào. Vụ việc đã kết thúc.")}</p> : (
              <div className="mt-2 flex flex-wrap gap-2">
                {allowed.map((t) => (
                  <Button key={t} variant={t === "T3" ? "secondary" : allowed[0] === t ? "primary" : "secondary"} className={t === "T3" ? "text-danger-ink" : ""}
                    onClick={() => openDialog(t)}>{AL[t]}…</Button>
                ))}
              </div>
            )}
            </section>
            <section aria-labelledby="xl-b" className="mt-3 rounded-[6px] bg-sunk px-4 py-4">
              <h3 id="xl-b" className="font-semibold">{tr("Record an event", "Ghi nhận sự kiện")}</h3>
              <p className="mt-1 text-xs text-ink-muted">{tr("Does not change the status. The customer sees one line in their timeline.", "Không đổi trạng thái. Khách thấy một dòng trên dòng thời gian.")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {needsOwner && <Button variant="secondary" onClick={() => record("owner.contacted")}>{tr("Account holder contacted", "Đã liên hệ chủ tài khoản")}</Button>}
              {RECORD_ONLY.map((r) => <Button key={r.event} variant="secondary" disabled={!["accepted_by_bank", "interbank_request_recorded", "response_recorded", "info_requested", "submitted_to_kip"].includes(c.state)} onClick={() => record(r.event)}>{tr(r.label, r.vi)}</Button>)}
            </div>
            </section>
            <section aria-labelledby="xl-c" className="mt-3 rounded-[6px] bg-surface px-4 py-4 ring-1 ring-line">
              <h3 id="xl-c" className="font-semibold">{tr("Messages with the customer", "Tin nhắn với khách")}</h3>
              <p className="mt-1 text-xs text-ink-muted">{tr("Messages inside the case. The demo sends no email or SMS: the customer reads them on their case page.", "Tin nhắn trong vụ việc. Bản demo không gửi email hay SMS: khách đọc tin trên trang vụ việc của họ.")}</p>
            <MessageThread caseId={c.id} viewer="staff" canPost={!["closed", "declined_by_bank"].includes(c.state)}
              accepted={c.state !== "submitted_to_kip"} onPosted={load}
              itemLabel={(reqId, i) => {
                const p = events.find((e) => e.id === reqId)?.payload;
                return Array.isArray(p?.item_list) ? (p.item_list as string[])[i] : typeof p?.items === "string" ? p.items : undefined;
              }} />
            </section>
          <section className="mt-6">
            <h3 className="font-semibold">{tr("Case log", "Nhật ký vụ việc")}</h3>
            <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr className="border-b border-line"><th className="py-2 pr-3">{tr("When", "Lúc")}</th><th className="py-2 pr-3">{tr("Event", "Sự kiện")}</th><th className="py-2 pr-3">{tr("Who", "Ai")}</th><th className="py-2">{tr("Type", "Loại")}</th></tr></thead>
              <tbody>{events.map((e) => (
                <tr key={e.id} className="border-b border-line align-top">
                  <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{fmt(e.created_at)}</td>
                  <td className="py-2 pr-3">{e.event === "message.posted" ? (e.payload?.author_kind === "customer" ? tr("Customer sent a message", "Khách gửi tin nhắn") : tr("Staff messaged the customer", "Nhân viên nhắn cho khách")) : (L.EVENT_LABELS[e.event] ?? e.event)}{e.customer_text && <div className="text-xs text-ink-muted">{tr("Customer reads:", "Khách đọc:")} {eventText(e, lang)}</div>}</td>
                  <td className="py-2 pr-3">{e.actor_kind === "bank_staff" ? tr("Staff", "Nhân viên") : e.actor_kind === "customer" ? tr("Customer", "Khách") : tr("System", "Hệ thống")}</td>
                  <td className="py-2">{e.transition_id ? <Badge tone="neutral">{tr("Status", "Trạng thái")} {e.transition_id}</Badge> : e.event === "message.posted" ? <Badge tone="ok">{tr("Message", "Tin nhắn")}</Badge> : e.visible_to_customer ? <Badge tone="lookup">{tr("Record", "Ghi nhận")}</Badge> : <Badge tone="neutral">{tr("Internal", "Nội bộ")}</Badge>}{e.manual_record && <div className="mt-1 text-xs text-ink-muted">{tr("manual record", "ghi nhận thủ công")}</div>}</td>
                </tr>
              ))}</tbody>
            </table>
            </div>
            <p className="mt-2 text-xs text-ink-muted">{tr("The log cannot be edited or deleted. Status: the case moved to a new step. Record: the customer sees one line and the status stays the same. Message: a message in the case. Internal: hidden from the customer.", "Nhật ký không sửa hay xóa được. Trạng thái: vụ việc sang bước mới. Ghi nhận: khách thấy một dòng, trạng thái giữ nguyên. Tin nhắn: tin nhắn trong vụ việc. Nội bộ: khách không thấy.")}</p>
          </section>

          </div>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-4 xl:self-start">
          <div className="rounded-[6px] bg-surface px-4 py-3 ring-1 ring-line">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{tr("Customer currently sees", "Khách đang thấy")}</p>
            <p className="mt-1 text-sm">{lastCustomerText ?? "—"}</p>
          </div>
          <div className="rounded-[6px] bg-surface px-4 py-3 ring-1 ring-line">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{tr("Reference dates", "Mốc tham khảo")}</p>
            {milestones.length === 0 ? <p className="mt-1 text-sm text-ink-muted">{tr("Shown after the support request is recorded (day T).", "Hiện sau khi ghi nhận đã gửi đề nghị hỗ trợ (ngày T).")}</p> : (
              <ul className="mt-1 space-y-2 text-sm">{milestones.map((m) => <li key={m.ruleKey}><b className="tabular-nums">{m.date.split("-").reverse().join("/")}</b> · {m.label}<div className="text-xs text-ink-muted">{m.caveat}. {tr("Public holidays not yet excluded.", "Chưa trừ ngày lễ.")}</div></li>)}</ul>
            )}
          </div>
          <div className="rounded-[6px] bg-caution-soft px-4 py-3 ring-1 ring-line">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{tr("Internal notes", "Ghi chú nội bộ")}</p>
            <p className="text-xs text-ink-muted">{tr("Hidden from the customer. Notes cannot be edited or deleted.", "Khách không thấy. Ghi chú không sửa hay xóa được.")}</p>
            <ul className="mt-2 space-y-2 text-sm">{notes.map((n) => (
              <li key={n.id}><span className="text-xs text-ink-muted tabular-nums">{fmt(n.created_at)}{session && n.author_user_id === session.userId ? tr(" · you", " · bạn") : ""}</span><div className="whitespace-pre-wrap">{n.body}</div></li>
            ))}</ul>
            <label htmlFor="note" className="sr-only">{tr("Add an internal note", "Thêm ghi chú nội bộ")}</label>
            <textarea id="note" rows={2} maxLength={2000} className={`${inputCls()} mt-2 py-2`} value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr("Add a note…", "Thêm ghi chú…")} />
            <Button variant="secondary" className="mt-2" disabled={!note.trim()} onClick={addNote}>{tr("Save note", "Lưu ghi chú")}</Button>
          </div>
        </aside>
      </div>

      {dialog && (
        <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="dlg-title">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[6px] bg-surface p-5">
            <h2 id="dlg-title" className="text-lg font-semibold">{AL[dialog]} · {c.code}</h2>
            {dialog === "T3" && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="reason">{tr("Reason (required)", "Lý do (bắt buộc)")}</label>
                <select id="reason" className={`${inputCls()} mt-2`} value={f.reason ?? ""} onChange={(e) => setF({ ...f, reason: e.target.value })}>
                  <option value="">{tr("Choose a reason", "Chọn lý do")}</option>{Object.entries(DECLINE_REASONS(tr)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <label className="mt-4 block text-sm font-semibold" htmlFor="explain">{tr("Explanation for the customer and what they can do", "Giải thích cho khách và khách có thể làm gì")}</label>
                <textarea id="explain" rows={3} className={`${inputCls()} mt-2 py-2`} value={f.explain ?? ""} onChange={(e) => setF({ ...f, explain: e.target.value })} />
              </>
            )}
            {dialog === "T4" && (
              <>
                {infoRequestCount(events) > 0 && (
                  <p role="note" className="mt-4 rounded-[6px] bg-caution-soft px-3 py-2 text-sm text-caution-ink">
                    {tr(`The customer has been asked for more ${infoRequestCount(events)} time(s). Put every missing item into this request so they don’t have to come back again.`, `Khách đã được hỏi thêm ${infoRequestCount(events)} lần. Hãy gộp mọi mục còn thiếu vào lần hỏi này để khách không phải quay lại nữa.`)}
                  </p>
                )}
                {history.length > 0 && (
                  <div className="mt-4">
                    <p className="text-sm font-semibold">{tr("Asked before", "Đã hỏi trước đó")}</p>
                    <ul className="mt-1 max-h-40 space-y-1 overflow-auto text-sm">
                      {history.flatMap((h, k) => h.items.map((it, i) => (
                        <li key={`${h.eventId}-${i}`} className="flex flex-wrap gap-x-2">
                          <span className="text-ink-muted tabular-nums">{tr("Request", "Lần")} {k + 1}:</span><span>{it.label}</span>
                          <span className={it.none ? "font-medium text-caution-ink" : "text-ink-muted"}>→ {it.answer ? (it.none ? tr("customer doesn't have it", "khách không có") : `“${it.answer.slice(0, 60)}”`) : tr("no answer yet", "chưa trả lời")}</span>
                        </li>
                      )))}
                    </ul>
                    <p className="mt-1 text-xs text-ink-muted">{tr("Don’t ask again for items the customer said they don’t have, unless there is a new reason.", "Đừng hỏi lại mục khách đã nói không có, trừ khi có lý do mới.")}</p>
                  </div>
                )}
                <label className="mt-4 block text-sm font-semibold" htmlFor="items">{tr("What the customer needs to add", "Khách cần bổ sung gì")}</label>
                <p className="mt-1 text-xs text-ink-muted">{tr("One item per line. The customer answers and attaches files item by item.", "Mỗi dòng một mục. Khách trả lời và đính kèm tệp theo từng mục.")}</p>
                {suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-ink-muted">{tr("Suggested from missing Form 01 fields:", "Gợi ý từ các mục Mẫu 01 còn thiếu:")}</span>
                    {suggestions.map((x) => (
                      <button key={x} type="button" className="min-h-9 rounded-full bg-surface px-3 font-medium text-primary-ink ring-1 ring-line-strong"
                        onClick={() => setF({ ...f, items: [...itemList(f.items), x].join("\n") })}>+ {x}</button>
                    ))}
                  </div>
                )}
                <textarea id="items" rows={3} className={`${inputCls()} mt-2 py-2`} value={f.items ?? ""} onChange={(e) => setF({ ...f, items: e.target.value })} placeholder={tr("e.g.\nPhoto of the transfer receipt\nScreenshot of the chat with the recipient", "ví dụ:\nẢnh biên lai chuyển khoản\nẢnh chụp đoạn chat với người nhận")} />
                <label className="mt-4 block text-sm font-semibold" htmlFor="due">{tr("Deadline set by the bank", "Hạn do ngân hàng đặt")}</label>
                <input id="due" type="date" className={`${inputCls()} mt-2`} value={f.due ?? ""} onChange={(e) => setF({ ...f, due: e.target.value })} />
              </>
            )}
            {dialog === "T6" && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="dayt">{tr("Date the request was sent (day T)", "Ngày gửi đề nghị (ngày T)")}</label>
                <input id="dayt" type="date" className={`${inputCls()} mt-2`} value={f.day_t ?? ""} onChange={(e) => setF({ ...f, day_t: e.target.value })} />
                <label className="mt-4 block text-sm font-semibold" htmlFor="rbank">{tr("Receiving bank", "Ngân hàng nhận tiền")}</label>
                <input id="rbank" className={`${inputCls()} mt-2`} value={f.bank ?? ""} onChange={(e) => setF({ ...f, bank: e.target.value })} />
                <p className="mt-2 text-xs text-ink-muted">{tr("Channel: simulated. Kip sends nothing; this is a manual record.", "Kênh: mô phỏng. Kip không gửi gì; đây là ghi nhận thủ công.")}</p>
              </>
            )}
            {dialog === "T9" && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="reason9">{tr("Reason (required)", "Lý do (bắt buộc)")}</label>
                <select id="reason9" className={`${inputCls()} mt-2`} value={f.reason ?? ""} onChange={(e) => setF({ ...f, reason: e.target.value })}>
                  <option value="">{tr("Choose a reason", "Chọn lý do")}</option>{Object.entries(CLOSE_EARLY(tr)).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </>
            )}
            {dialog === "T8" && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="outcome">{tr("Outcome (required)", "Kết quả (bắt buộc)")}</label>
                <select id="outcome" className={`${inputCls()} mt-2`} value={f.outcome ?? ""} onChange={(e) => setF({ ...f, outcome: e.target.value })}>
                  <option value="">{tr("Choose an outcome", "Chọn kết quả")}</option>{CLOSE_OUTCOMES.map((k) => <option key={k} value={k}>{L.OUTCOMES[k]}</option>)}
                </select>
                {refundOutcome && (
                  <>
                    <label className="mt-4 block text-sm font-semibold" htmlFor="refunded">{tr("Amount refunded (VND), per the bank’s records", "Số tiền đã hoàn (đồng), theo ghi nhận của ngân hàng")}</label>
                    <input id="refunded" inputMode="numeric" className={`${inputCls()} mt-2 tabular-nums`} value={f.refunded ?? ""} onChange={(e) => setF({ ...f, refunded: e.target.value.replace(/\D/g, "") })} />
                  </>
                )}
              </>
            )}
            {(dialog === "T7" || dialog === "T8" || dialog === "T9") && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="text">{tr("Text the customer will read", "Nội dung khách sẽ đọc")}</label>
                <textarea id="text" rows={3} className={`${inputCls()} mt-2 py-2`} value={f.text ?? ""} onChange={(e) => setF({ ...f, text: e.target.value })} />
              </>
            )}
            <div className="mt-5 rounded-[6px] bg-sunk px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">{tr("The customer will see this on their case page", "Khách sẽ thấy nội dung này trên trang vụ việc")}</p>
              <p className="mt-1 text-sm">{preview || "—"}</p>
              <p className="mt-1 text-xs text-ink-muted">{tr("This is a status update plus one line in the customer’s timeline. The demo sends no email or SMS.", "Đây là cập nhật trạng thái kèm một dòng trên dòng thời gian của khách. Bản demo không gửi email hay SMS.")}</p>
              {banned.length > 0 && <p className="mt-2 text-sm font-medium text-danger-ink">{tr("This phrase is not allowed:", "Không được dùng cụm từ:")} “{banned[0].match}”</p>}
            </div>
            {dlgErr && <p role="alert" className="mt-3 text-sm font-medium text-danger-ink">{dlgErr}</p>}
            <p className="mt-3 text-xs text-ink-muted">{tr("This action is logged with your name and the time, and cannot be edited.", "Thao tác này được ghi lại kèm tên bạn và thời gian, không sửa được.")}</p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDialog(null)}>{tr("Back", "Quay lại")}</Button>
              <Button variant={dialog === "T3" ? "danger" : "primary"} disabled={busy} onClick={submit}>{busy ? tr("Saving…", "Đang lưu…") : AL[dialog]}</Button>
            </div>
          </div>
        </div>
      )}
    </StaffShell>
  );
}
