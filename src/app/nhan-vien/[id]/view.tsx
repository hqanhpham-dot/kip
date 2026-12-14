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
  T2: "Tiếp nhận hồ sơ", T4: "Yêu cầu khách bổ sung", T3: "Từ chối tiếp nhận", T5: "Xác nhận đã đủ phần bổ sung",
  T6: "Ghi nhận bước gửi yêu cầu hỗ trợ", T7: "Ghi nhận phản hồi từ ngân hàng nhận tiền", T8: "Đóng hồ sơ với kết quả", T9: "Đóng sớm",
};
const DECLINE_REASONS: Record<string, string> = {
  not_customer: "Người khai không phải khách hàng của ngân hàng", out_of_scope: "Không thuộc phạm vi theo quy định của ngân hàng", other: "Khác",
};
const CLOSE_EARLY: Record<string, string> = {
  duplicate: "Trùng với hồ sơ khác", customer_withdrew: "Khách rút yêu cầu", not_eligible: "Không đủ điều kiện theo quy định ngân hàng sau khi xem xét",
};
// Lý do đóng sớm (T9) gắn sẵn với mã kết quả.
const CLOSE_EARLY_OUTCOME: Record<string, string> = { duplicate: "duplicate", customer_withdrew: "withdrawn", not_eligible: "out_of_scope" };
// Kết quả khi đóng bình thường (T8).
const CLOSE_OUTCOMES = ["refunded_full", "refunded_partial", "not_refunded", "referred_police"] as const;
const vnDate = (d: string) => d.split("-").reverse().join("/");
// Yêu cầu bổ sung: mỗi dòng một mục, khách trả lời từng mục.
const itemList = (s: string | undefined) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 20);
const RECORD_ONLY: { event: string; label: string }[] = [
  { event: "owner.verified", label: "Đã xác minh chủ tài khoản" },
  { event: "police_doc.received", label: "Đã nhận giấy tờ công an" },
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
      <ErrorBox>Không tìm thấy hồ sơ này trong ngân hàng mô phỏng của bạn. Có thể đường link sai, hoặc hồ sơ thuộc phiên demo khác.</ErrorBox>
      <Link href="/nhan-vien" className="mt-4 inline-block text-sm font-medium text-primary-ink">← Về danh sách hồ sơ</Link>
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
      case "T3": return !f.reason ? "Chọn lý do từ chối." : (f.explain ?? "").trim().length < 5 ? "Viết câu giải thích cho khách." : null;
      case "T4": return itemList(f.items).length === 0 ? "Ghi rõ khách cần bổ sung gì." : !f.due ? "Chọn hạn bổ sung do ngân hàng đặt." : null;
      case "T6": return !f.day_t ? "Chọn ngày gửi yêu cầu (ngày T)." : !(f.bank ?? "").trim() ? "Ghi ngân hàng nhận tiền." : null;
      case "T7": return (f.text ?? "").trim().length < 5 ? "Viết câu khách sẽ đọc." : null;
      case "T8": return !f.outcome ? "Chọn kết quả." : refundOutcome && !(Number(f.refunded) > 0) ? "Ghi số tiền ngân hàng ghi nhận đã hoàn." : (f.text ?? "").trim().length < 5 ? "Viết câu khách sẽ đọc." : null;
      case "T9": return !f.reason ? "Chọn lý do đóng sớm." : (f.text ?? "").trim().length < 5 ? "Viết câu giải thích cho khách." : null;
      case "T2": return needsOwner ? "Hồ sơ khai hộ: ghi nhận đã liên hệ chủ tài khoản trước." : null;
      default: return null;
    }
  }

  async function submit() {
    if (!session || !c || !dialog) return;
    const r = required();
    if (r) { setDlgErr(r); return; }
    if (banned.length) { setDlgErr(`Câu có cụm từ không được dùng: “${banned[0].match}”. ${banned[0].why}`); return; }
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
      setDlgErr(m.includes("banned_phrase") ? "Câu có cụm từ không được dùng." : m.includes("outcome_required") ? "Chọn kết quả." : m.includes("refunded_amount_required") ? "Ghi số tiền đã hoàn." : m.includes("due_date_required") ? "Chọn hạn bổ sung." : `Chưa lưu được: ${m}`);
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
    if (prio.p !== "normal" && prio.reason.trim().length < 5) { setSideErr("Ghi lý do ưu tiên (ít nhất 5 ký tự)."); return; }
    if (await side("set_case_priority", { p_case: c.id, p_priority: prio.p, p_reason: prio.reason }, "Chưa lưu được mức ưu tiên")) setPrio(null);
  }

  async function saveEscalation() {
    if (!esc || !c) return;
    if (esc.text.trim().length < 5) { setSideErr(esc.mode === "raise" ? "Ghi lý do cần trưởng nhóm xem (ít nhất 5 ký tự)." : "Ghi trưởng nhóm đã quyết định gì (ít nhất 5 ký tự)."); return; }
    const ok = esc.mode === "raise"
      ? await side("escalate_case", { p_case: c.id, p_reason: esc.text }, "Chưa báo được trưởng nhóm")
      : await side("resolve_escalation", { p_case: c.id, p_note: esc.text }, "Chưa ghi nhận được");
    if (ok) setEsc(null);
  }

  async function addNote() {
    if (!session || !c || !note.trim()) return;
    setSideErr(null);
    const { error: e } = await session.sb.from("case_notes").insert({ case_id: c.id, body: note.trim() });
    if (e) { setSideErr(`Chưa lưu được ghi chú: ${e.message}`); return; }
    setNote(""); await load();
  }

  async function record(event: string) {
    if (!session) return;
    await session.sb.rpc("record_case_event", { p_case: id, p_event: event, p_as: "staff" });
    await load();
  }

  return (
    <StaffShell>
      <Link href="/nhan-vien" className="text-sm font-medium text-primary-ink">← Danh sách hồ sơ</Link>
      <nav aria-label="Các phần của hồ sơ" className="sticky top-0 z-10 -mx-4 mt-2 flex gap-1 overflow-x-auto border-b border-line bg-[#f6f8f8] px-4 lg:-mx-8 lg:px-8">
        {[["tong-quan", "1. Tổng quan"], ["doi-chieu", "2. Đối chiếu"], ["chung-cu", "3. Chứng cứ"], ["xu-ly", "4. Xử lý"]].map(([h, l]) => (
          <a key={h} href={`#${h}`} className="flex min-h-11 items-center whitespace-nowrap px-2 text-sm font-medium text-ink-body hover:text-primary-ink">{l}</a>
        ))}
      </nav>
      <div className="mt-3 grid gap-8 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {/* 1. Tổng quan: ai, bao nhiêu, đang ở đâu, việc tiếp theo */}
          <section id="tong-quan" className="scroll-mt-14">
            <p className="text-sm text-ink-muted">{c.code} {c.is_sample ? "· hồ sơ mẫu" : "· hồ sơ bạn vừa khai"}</p>
            <h1 className="mt-1 text-xl font-semibold leading-snug">
              {c.contact_name ?? "Khách"} chuyển {formatVnd(total)} sau khi bị lừa ({SCAM_TYPES[c.scam_type ?? "other"]?.toLowerCase()}).
            </h1>
            <div className="mt-4 rounded-[6px] bg-primary-soft px-4 py-3 ring-1 ring-line">
              <p className="text-xs font-semibold uppercase tracking-wide text-primary-ink">Việc tiếp theo</p>
              <p className="mt-0.5 font-semibold">{next}</p>
              {next !== "—" && <a href="#xu-ly" className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline underline-offset-2">Đến phần Xử lý</a>}
            </div>
            <CaseMilestones compact state={c.state} events={events} bankName="Ngân hàng A" />
            {ask && ask.kind !== "message" && (
              <div role="note" className="mt-4 rounded-[6px] bg-caution-soft px-4 py-3 text-sm text-caution-ink ring-1 ring-line">
                <p className="font-semibold">{ask.kind === "withdraw" ? "Khách yêu cầu rút hồ sơ" : "Khách gửi đính chính"} lúc {formatDateTime(ask.event.created_at)}</p>
                {typeof ask.event.payload?.note === "string" && ask.event.payload.note && <p className="mt-1">“{ask.event.payload.note as string}”</p>}
                {ask.kind === "withdraw" && (allowed.includes("T9")
                  ? <p className="mt-1">Nếu ngân hàng đồng ý, đóng sớm với lý do “Khách rút yêu cầu”. Nếu chưa thể, nhắn khách lý do ở phần trao đổi.</p>
                  : <p className="mt-1">Hồ sơ đang chờ khách bổ sung: xác nhận phần bổ sung trước, rồi đóng sớm với lý do “Khách rút yêu cầu”, hoặc nhắn khách lý do chưa thể rút.</p>)}
                {ask.kind === "withdraw" && allowed.includes("T9") && (
                  <Button variant="secondary" className="mt-2" onClick={() => openDialog("T9", { reason: "customer_withdrew" })}>Đóng sớm theo yêu cầu của khách…</Button>
                )}
              </div>
            )}
            <p className="mt-3 text-sm">Khách gọi tổng đài: <b>{c.bank_called === "yes" ? "Đã gọi" : c.bank_called === "no" ? "Chưa gọi khi khai" : "Không khai"}</b>{c.bank_called === "yes" && c.bank_call_ref ? <> · mã tiếp nhận cuộc gọi <b className="tabular-nums">{c.bank_call_ref}</b></> : null}</p>
            {c.filed_by === "on_behalf" && (
              <p className="mt-3 text-sm"><Badge tone="neutral">Khai hộ</Badge> Chủ tài khoản: <b>{c.owner_name}</b> ({RELATIONS[c.owner_relation ?? "other"]} khai hộ). {c.owner_contacted ? "Đã liên hệ chủ tài khoản." : "Cần liên hệ chủ tài khoản trước khi tiếp nhận."}</p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-line py-3 text-sm">
              {infoRequestCount(events) > 0 && <span>Đã hỏi thêm: <b className="tabular-nums">{infoRequestCount(events)} lần</b></span>}
              <span>Người xử lý: <b>{c.assigned_to ? (mine ? "Bạn" : members.find((m) => m.user_id === c.assigned_to)?.display_name ?? "Nhân viên khác") : "Chưa ai nhận"}</b></span>
              {me && me.role !== "staff" && members.length > 1 && (
                <>
                  <label htmlFor="assign-to" className="sr-only">Giao cho</label>
                  <select id="assign-to" value={c.assigned_to ?? ""} onChange={(e) => side("assign_case", { p_case: c.id, p_user: e.target.value || null }, "Chưa giao được hồ sơ")}
                    className="min-h-11 rounded-[6px] bg-surface px-2 ring-1 ring-line-strong">
                    <option value="">Chưa ai nhận</option>
                    {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.display_name}{m.user_id === session?.userId ? " (bạn)" : ""}</option>)}
                  </select>
                </>
              )}
              {c.state !== "draft" && (mine
                ? <Button variant="secondary" onClick={() => side("assign_case", { p_case: c.id, p_user: null }, "Chưa trả được hồ sơ")}>Trả hồ sơ</Button>
                : <Button variant="secondary" onClick={() => side("assign_case", { p_case: c.id, p_user: session?.userId }, "Chưa nhận được hồ sơ")}>Nhận hồ sơ</Button>)}
              <span className="ml-auto">Ưu tiên: <Badge tone={c.priority === "normal" ? "neutral" : c.priority === "urgent" ? "danger" : "lookup"}>{PRIORITY_LABEL[c.priority]}</Badge></span>
              {!prio && <Button variant="secondary" onClick={() => setPrio({ p: c.priority, reason: prioReason ?? "" })}>Đổi mức ưu tiên</Button>}
            </div>
            {c.priority !== "normal" && prioReason && !prio && <p className="mt-2 text-sm text-ink-muted">Lý do ưu tiên (khách không thấy): {prioReason}</p>}
            {prio && (
              <div className="mt-3 rounded-[6px] bg-sunk px-4 py-3">
                <label className="block text-sm font-semibold" htmlFor="prio">Mức ưu tiên</label>
                <select id="prio" className={`${inputCls()} mt-2`} value={prio.p} onChange={(e) => setPrio({ ...prio, p: e.target.value as Priority })}>
                  {(Object.keys(PRIORITY_LABEL) as Priority[]).map((k) => <option key={k} value={k}>{PRIORITY_LABEL[k]}</option>)}
                </select>
                {prio.p !== "normal" && (
                  <>
                    <label className="mt-3 block text-sm font-semibold" htmlFor="prio-reason">Vì sao (bắt buộc, chỉ nhân viên thấy)</label>
                    <input id="prio-reason" maxLength={300} className={`${inputCls()} mt-2`} value={prio.reason} onChange={(e) => setPrio({ ...prio, reason: e.target.value })} placeholder="ví dụ: khách chuyển chưa đến 1 giờ trước" />
                  </>
                )}
                <div className="mt-3 flex gap-2"><Button onClick={savePriority}>Lưu</Button><Button variant="secondary" onClick={() => setPrio(null)}>Huỷ</Button></div>
              </div>
            )}
            {escOpen && (
              <div role="note" className="mt-3 rounded-[6px] bg-danger-soft px-4 py-3 text-sm text-danger-ink ring-1 ring-line">
                <p className="font-semibold">Đã báo trưởng nhóm lúc {formatDateTime(escOpen.event.created_at)}</p>
                <p className="mt-1">Lý do (khách không thấy): {escOpen.reason}</p>
                {isLead
                  ? !esc && <Button variant="secondary" className="mt-2" onClick={() => setEsc({ mode: "resolve", text: "" })}>Ghi nhận đã xử lý…</Button>
                  : <p className="mt-1">Chờ trưởng nhóm xem. Bạn vẫn xử lý hồ sơ như bình thường.</p>}
              </div>
            )}
            {lastResolved?.event === "case.escalation_resolved" && typeof lastResolved.payload?.note === "string" && (
              <p className="mt-2 text-sm text-ink-muted">Trưởng nhóm đã xử lý lúc {formatDateTime(lastResolved.created_at)}: {lastResolved.payload.note as string}</p>
            )}
            {!escOpen && canEscalate && !esc && (
              <Button variant="secondary" className="mt-3" onClick={() => setEsc({ mode: "raise", text: "" })}>Báo trưởng nhóm…</Button>
            )}
            {esc && (
              <div className="mt-3 rounded-[6px] bg-sunk px-4 py-3">
                <label className="block text-sm font-semibold" htmlFor="esc-text">{esc.mode === "raise" ? "Vì sao cần trưởng nhóm xem (bắt buộc, chỉ nhân viên thấy)" : "Trưởng nhóm đã quyết định gì (chỉ nhân viên thấy)"}</label>
                <input id="esc-text" maxLength={300} className={`${inputCls()} mt-2`} value={esc.text} onChange={(e) => setEsc({ ...esc, text: e.target.value })}
                  placeholder={esc.mode === "raise" ? "ví dụ: khách khiếu nại lần hai, cần quyết định có gọi lại không" : "ví dụ: đã gọi lại khách, giữ ưu tiên cao"} />
                <div className="mt-3 flex gap-2"><Button onClick={saveEscalation}>{esc.mode === "raise" ? "Báo trưởng nhóm" : "Lưu"}</Button><Button variant="secondary" onClick={() => setEsc(null)}>Huỷ</Button></div>
              </div>
            )}
            {sideErr && <p role="alert" className="mt-2 text-sm font-medium text-danger-ink">{sideErr}</p>}
            {c.outcome_code && (
              <p className="mt-3 text-sm">Kết quả đã ghi nhận: <b>{OUTCOMES[c.outcome_code] ?? c.outcome_code}</b>{c.outcome_refunded_vnd ? ` · ${formatVnd(Number(c.outcome_refunded_vnd))}` : ""}</p>
            )}
            <p className="mt-3 text-sm leading-relaxed text-ink-body">{c.description}</p>
          </section>

          {/* 2. Đối chiếu: trường Mẫu 01, dấu hiệu khách khai, hồ sơ liên quan */}
          <div id="doi-chieu" className="mt-10 scroll-mt-14">
          <h2 className="border-b border-line pb-2 text-lg font-semibold">2. Đối chiếu</h2>
          <section className="mt-4">
            <h3 className="flex items-center gap-2 font-semibold">Thông tin giao dịch (trường Mẫu 01) <Badge tone={comp.status === "complete" ? "ok" : comp.status === "bank_lookup" ? "lookup" : "missing"}>{COMPLETENESS_LABEL[comp.status]}</Badge></h3>
            {txs.map((t, i) => {
              const st = Object.fromEntries(form01ForRow(t).map((x) => [x.field, x.status]));
              const tag = (s: string) => <Badge tone={s === "complete" ? "ok" : s === "bank_lookup" ? "lookup" : "missing"}>{COMPLETENESS_LABEL[s as keyof typeof COMPLETENESS_LABEL]}</Badge>;
              const rows: [string, string, string][] = [
                ["Ngày giờ", `${t.tx_date.split("-").reverse().join("/")} ${t.time_kind === "exact" ? t.time_from.slice(0, 5) : "· khách không nhớ giờ"}`, "complete"],
                ["Số tiền", formatVnd(Number(t.amount_vnd)), "complete"],
                ["Chuyển bằng", CHANNELS[t.channel ?? "bank_transfer"] ?? "Khác", "complete"],
                ["Tài khoản chuyển", t.sender_account_last4 ? `•••• ${t.sender_account_last4} (tra số đầy đủ trong hồ sơ khách)` : "Khách không nhớ, tra trong hồ sơ khách", "bank_lookup"],
                ["Tài khoản nhận", t.receiving_account ? groupAccount(t.receiving_account) : t.has_receipt_image ? "Chưa biết · có ảnh biên lai" : "Chưa biết", st.receiving_account],
                ["Ngân hàng nhận", t.receiving_bank ?? "Chưa biết", st.receiving_bank],
                ["Mã giao dịch", t.trace_code ?? "Chưa biết", st.trace_code],
              ];
              return (
                <table key={t.id} className="mt-3 w-full text-left text-sm">
                  {txs.length > 1 && <caption className="pb-1 text-left text-xs text-ink-muted">Giao dịch {i + 1}</caption>}
                  <tbody>{rows.map(([k, v, s]) => (
                    <tr key={k} className="border-b border-line"><th className="w-24 py-2 pr-2 align-top font-medium text-ink-muted sm:w-40 sm:pr-3">{k}</th><td className="break-words py-2 pr-2 align-top tabular-nums sm:pr-3">{v}</td><td className="py-2 align-top sm:w-[200px]">{tag(s)}</td></tr>
                  ))}</tbody>
                </table>
              );
            })}
          </section>

          {/* Dấu hiệu khách khai */}
          <section className="mt-8">
            <h3 className="font-semibold">Kẻ lừa đảo liên hệ qua</h3>
            <p className="mt-1 text-xs text-ink-muted">Do khách tự khai, chưa được xác minh. Không dùng để kết luận một người hay tài khoản là lừa đảo.</p>
            {inds.length === 0 ? <p className="mt-2 text-sm text-ink-muted">Khách không khai.</p> : (
              <table className="mt-2 w-full text-left text-sm"><tbody>{inds.map((x) => (
                <tr key={x.id} className="border-b border-line"><th className="w-40 py-2 pr-3 font-medium text-ink-muted">{INDICATOR_KINDS[x.kind]?.label ?? "Khác"}</th><td className="break-all py-2">{x.value_display}</td></tr>
              ))}</tbody></table>
            )}
          </section>

          {/* Hồ sơ có thể liên quan */}
          <section className="mt-8">
            <h3 className="font-semibold">Hồ sơ có thể liên quan trong ngân hàng này</h3>
            <RelatedCases caseId={c.id} />
          </section>
          </div>

          {/* 3. Chứng cứ */}
          <section id="chung-cu" className="mt-10 scroll-mt-14">
            <h2 className="border-b border-line pb-2 text-lg font-semibold">3. Chứng cứ</h2>
            <p className="mt-2 text-xs text-ink-muted">Tệp khách tải lên. Đánh dấu đã xem để khách biết ngân hàng đã nhận.</p>
            <EvidenceReview caseId={c.id} />
          </section>

          {/* 4. Xử lý: ba loại thao tác tách bạch */}
          <div id="xu-ly" className="mt-10 scroll-mt-14">
            <h2 className="border-b border-line pb-2 text-lg font-semibold">4. Xử lý</h2>
            <p className="mt-2 text-sm text-ink-body">Ba loại thao tác, khách thấy khác nhau. Việc nội bộ (nhận hồ sơ, ưu tiên, báo trưởng nhóm, ghi chú) khách không thấy.</p>
            <section aria-labelledby="xl-a" className="mt-4 rounded-[6px] bg-sunk px-4 py-4">
              <h3 id="xl-a" className="font-semibold">Cập nhật trạng thái</h3>
              <p className="mt-1 text-xs text-ink-muted">Chuyển hồ sơ sang bước khác. Khách thấy trạng thái mới và câu bạn duyệt trong dòng thời gian.</p>
            {allowed.length === 0 ? <p className="mt-1 text-sm text-ink-muted">Không còn bước nào. Hồ sơ đã kết thúc.</p> : (
              <div className="mt-2 flex flex-wrap gap-2">
                {allowed.map((t) => (
                  <Button key={t} variant={t === "T3" ? "secondary" : allowed[0] === t ? "primary" : "secondary"} className={t === "T3" ? "text-danger-ink" : ""}
                    onClick={() => openDialog(t)}>{ACTION_LABEL[t]}…</Button>
                ))}
              </div>
            )}
            </section>
            <section aria-labelledby="xl-b" className="mt-3 rounded-[6px] bg-sunk px-4 py-4">
              <h3 id="xl-b" className="font-semibold">Ghi nhận sự kiện</h3>
              <p className="mt-1 text-xs text-ink-muted">Không đổi trạng thái. Khách thấy một dòng ghi nhận trong dòng thời gian.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {needsOwner && <Button variant="secondary" onClick={() => record("owner.contacted")}>Đã liên hệ chủ tài khoản</Button>}
              {RECORD_ONLY.map((r) => <Button key={r.event} variant="secondary" disabled={!["accepted_by_bank", "interbank_request_recorded", "response_recorded", "info_requested", "submitted_to_kip"].includes(c.state)} onClick={() => record(r.event)}>{r.label}</Button>)}
            </div>
            </section>
            <section aria-labelledby="xl-c" className="mt-3 rounded-[6px] bg-surface px-4 py-4 ring-1 ring-line">
              <h3 id="xl-c" className="font-semibold">Nhắn khách</h3>
              <p className="mt-1 text-xs text-ink-muted">Tin nhắn trong hồ sơ. Bản demo không gửi email hay SMS: khách đọc khi mở trang hồ sơ.</p>
            <MessageThread caseId={c.id} viewer="staff" canPost={!["closed", "declined_by_bank"].includes(c.state)}
              accepted={c.state !== "submitted_to_kip"} onPosted={load}
              itemLabel={(reqId, i) => {
                const p = events.find((e) => e.id === reqId)?.payload;
                return Array.isArray(p?.item_list) ? (p.item_list as string[])[i] : typeof p?.items === "string" ? p.items : undefined;
              }} />
            </section>
          <section className="mt-6">
            <h3 className="font-semibold">Nhật ký hồ sơ</h3>
            <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-ink-muted"><tr className="border-b border-line"><th className="py-2 pr-3">Lúc</th><th className="py-2 pr-3">Sự kiện</th><th className="py-2 pr-3">Ai</th><th className="py-2">Loại</th></tr></thead>
              <tbody>{events.map((e) => (
                <tr key={e.id} className="border-b border-line align-top">
                  <td className="whitespace-nowrap py-2 pr-3 tabular-nums">{formatDateTime(e.created_at)}</td>
                  <td className="py-2 pr-3">{e.event === "message.posted" ? (e.payload?.author_kind === "customer" ? "Khách nhắn tin" : "Nhân viên nhắn khách") : (EVENT_LABELS[e.event] ?? e.event)}{e.customer_text && <div className="text-xs text-ink-muted">Khách đọc: {e.customer_text}</div>}</td>
                  <td className="py-2 pr-3">{e.actor_kind === "bank_staff" ? "Nhân viên" : e.actor_kind === "customer" ? "Khách" : "Hệ thống"}</td>
                  <td className="py-2">{e.transition_id ? <Badge tone="neutral">Trạng thái {e.transition_id}</Badge> : e.event === "message.posted" ? <Badge tone="ok">Tin nhắn</Badge> : e.visible_to_customer ? <Badge tone="lookup">Ghi nhận</Badge> : <Badge tone="neutral">Nội bộ</Badge>}{e.manual_record && <div className="mt-1 text-xs text-ink-muted">ghi nhận thủ công</div>}</td>
                </tr>
              ))}</tbody>
            </table>
            </div>
            <p className="mt-2 text-xs text-ink-muted">Nhật ký không sửa, không xoá được. Trạng thái: hồ sơ sang bước mới. Ghi nhận: khách thấy một dòng, trạng thái không đổi. Tin nhắn: trao đổi trong hồ sơ. Nội bộ: khách không thấy.</p>
          </section>

          </div>
        </div>

        <aside className="space-y-5 xl:sticky xl:top-4 xl:self-start">
          <div className="rounded-[6px] bg-surface px-4 py-3 ring-1 ring-line">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Khách đang thấy</p>
            <p className="mt-1 text-sm">{lastCustomerText ?? "—"}</p>
          </div>
          <div className="rounded-[6px] bg-surface px-4 py-3 ring-1 ring-line">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Mốc tham khảo</p>
            {milestones.length === 0 ? <p className="mt-1 text-sm text-ink-muted">Hiện sau khi ghi nhận bước gửi yêu cầu hỗ trợ (ngày T).</p> : (
              <ul className="mt-1 space-y-2 text-sm">{milestones.map((m) => <li key={m.ruleKey}><b className="tabular-nums">{m.date.split("-").reverse().join("/")}</b> · {m.label}<div className="text-xs text-ink-muted">{m.caveat}. Chưa tính ngày nghỉ lễ.</div></li>)}</ul>
            )}
          </div>
          <div className="rounded-[6px] bg-caution-soft px-4 py-3 ring-1 ring-line">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Ghi chú nội bộ</p>
            <p className="text-xs text-ink-muted">Khách không thấy phần này. Ghi chú không sửa, không xoá được.</p>
            <ul className="mt-2 space-y-2 text-sm">{notes.map((n) => (
              <li key={n.id}><span className="text-xs text-ink-muted tabular-nums">{formatDateTime(n.created_at)}{session && n.author_user_id === session.userId ? " · bạn" : ""}</span><div className="whitespace-pre-wrap">{n.body}</div></li>
            ))}</ul>
            <label htmlFor="note" className="sr-only">Thêm ghi chú nội bộ</label>
            <textarea id="note" rows={2} maxLength={2000} className={`${inputCls()} mt-2 py-2`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Thêm ghi chú…" />
            <Button variant="secondary" className="mt-2" disabled={!note.trim()} onClick={addNote}>Lưu ghi chú</Button>
          </div>
          <a href="#xu-ly" className="block text-sm font-medium text-primary-ink">Đến phần xử lý ↓</a>
        </aside>
      </div>

      {dialog && (
        <div className="fixed inset-0 z-20 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="dlg-title">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[6px] bg-surface p-5">
            <h2 id="dlg-title" className="text-lg font-semibold">{ACTION_LABEL[dialog]} · {c.code}</h2>
            {dialog === "T3" && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="reason">Lý do (bắt buộc)</label>
                <select id="reason" className={`${inputCls()} mt-2`} value={f.reason ?? ""} onChange={(e) => setF({ ...f, reason: e.target.value })}>
                  <option value="">Chọn lý do</option>{Object.entries(DECLINE_REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <label className="mt-4 block text-sm font-semibold" htmlFor="explain">Giải thích cho khách và việc khách có thể làm</label>
                <textarea id="explain" rows={3} className={`${inputCls()} mt-2 py-2`} value={f.explain ?? ""} onChange={(e) => setF({ ...f, explain: e.target.value })} />
              </>
            )}
            {dialog === "T4" && (
              <>
                {infoRequestCount(events) > 0 && (
                  <p role="note" className="mt-4 rounded-[6px] bg-caution-soft px-3 py-2 text-sm text-caution-ink">
                    Khách đã được hỏi thêm {infoRequestCount(events)} lần. Hãy gộp mọi mục còn thiếu vào lần này để khách không phải quay lại nhiều lần.
                  </p>
                )}
                {history.length > 0 && (
                  <div className="mt-4">
                    <p className="text-sm font-semibold">Đã hỏi trước đây</p>
                    <ul className="mt-1 max-h-40 space-y-1 overflow-auto text-sm">
                      {history.flatMap((h, k) => h.items.map((it, i) => (
                        <li key={`${h.eventId}-${i}`} className="flex flex-wrap gap-x-2">
                          <span className="text-ink-muted tabular-nums">Lần {k + 1}:</span><span>{it.label}</span>
                          <span className={it.none ? "font-medium text-caution-ink" : "text-ink-muted"}>→ {it.answer ? (it.none ? "khách không có" : `“${it.answer.slice(0, 60)}”`) : "chưa trả lời"}</span>
                        </li>
                      )))}
                    </ul>
                    <p className="mt-1 text-xs text-ink-muted">Đừng hỏi lại mục khách đã nói không có, trừ khi có lý do mới.</p>
                  </div>
                )}
                <label className="mt-4 block text-sm font-semibold" htmlFor="items">Khách cần bổ sung</label>
                <p className="mt-1 text-xs text-ink-muted">Mỗi dòng một mục. Khách sẽ trả lời và đính kèm theo từng mục.</p>
                {suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-ink-muted">Gợi ý từ trường Mẫu 01 còn thiếu:</span>
                    {suggestions.map((x) => (
                      <button key={x} type="button" className="min-h-9 rounded-full bg-surface px-3 font-medium text-primary-ink ring-1 ring-line-strong"
                        onClick={() => setF({ ...f, items: [...itemList(f.items), x].join("\n") })}>+ {x}</button>
                    ))}
                  </div>
                )}
                <textarea id="items" rows={3} className={`${inputCls()} mt-2 py-2`} value={f.items ?? ""} onChange={(e) => setF({ ...f, items: e.target.value })} placeholder={"ví dụ:\nẢnh biên lai giao dịch\nẢnh đoạn chat với người nhận tiền"} />
                <label className="mt-4 block text-sm font-semibold" htmlFor="due">Hạn do ngân hàng đặt</label>
                <input id="due" type="date" className={`${inputCls()} mt-2`} value={f.due ?? ""} onChange={(e) => setF({ ...f, due: e.target.value })} />
              </>
            )}
            {dialog === "T6" && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="dayt">Ngày gửi yêu cầu (ngày T)</label>
                <input id="dayt" type="date" className={`${inputCls()} mt-2`} value={f.day_t ?? ""} onChange={(e) => setF({ ...f, day_t: e.target.value })} />
                <label className="mt-4 block text-sm font-semibold" htmlFor="rbank">Ngân hàng nhận tiền</label>
                <input id="rbank" className={`${inputCls()} mt-2`} value={f.bank ?? ""} onChange={(e) => setF({ ...f, bank: e.target.value })} />
                <p className="mt-2 text-xs text-ink-muted">Kênh: mô phỏng. Kịp không gửi gì đi; đây là ghi nhận thủ công.</p>
              </>
            )}
            {dialog === "T9" && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="reason9">Lý do (bắt buộc)</label>
                <select id="reason9" className={`${inputCls()} mt-2`} value={f.reason ?? ""} onChange={(e) => setF({ ...f, reason: e.target.value })}>
                  <option value="">Chọn lý do</option>{Object.entries(CLOSE_EARLY).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </>
            )}
            {dialog === "T8" && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="outcome">Kết quả (bắt buộc)</label>
                <select id="outcome" className={`${inputCls()} mt-2`} value={f.outcome ?? ""} onChange={(e) => setF({ ...f, outcome: e.target.value })}>
                  <option value="">Chọn kết quả</option>{CLOSE_OUTCOMES.map((k) => <option key={k} value={k}>{OUTCOMES[k]}</option>)}
                </select>
                {refundOutcome && (
                  <>
                    <label className="mt-4 block text-sm font-semibold" htmlFor="refunded">Số tiền đã hoàn (VND), theo chứng từ của ngân hàng</label>
                    <input id="refunded" inputMode="numeric" className={`${inputCls()} mt-2 tabular-nums`} value={f.refunded ?? ""} onChange={(e) => setF({ ...f, refunded: e.target.value.replace(/\D/g, "") })} />
                  </>
                )}
              </>
            )}
            {(dialog === "T7" || dialog === "T8" || dialog === "T9") && (
              <>
                <label className="mt-4 block text-sm font-semibold" htmlFor="text">Câu khách sẽ đọc</label>
                <textarea id="text" rows={3} className={`${inputCls()} mt-2 py-2`} value={f.text ?? ""} onChange={(e) => setF({ ...f, text: e.target.value })} />
              </>
            )}
            <div className="mt-5 rounded-[6px] bg-sunk px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Khách sẽ thấy trong trang hồ sơ</p>
              <p className="mt-1 text-sm">{preview || "—"}</p>
              <p className="mt-1 text-xs text-ink-muted">Đây là cập nhật trạng thái kèm một dòng trong dòng thời gian của khách. Bản demo không gửi email hay SMS.</p>
              {banned.length > 0 && <p className="mt-2 text-sm font-medium text-danger-ink">Có cụm từ không được dùng: &ldquo;{banned[0].match}&rdquo;</p>}
            </div>
            {dlgErr && <p role="alert" className="mt-3 text-sm font-medium text-danger-ink">{dlgErr}</p>}
            <p className="mt-3 text-xs text-ink-muted">Thao tác này được ghi vào nhật ký với tên bạn và thời điểm, không sửa được.</p>
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDialog(null)}>Quay lại</Button>
              <Button variant={dialog === "T3" ? "danger" : "primary"} disabled={busy} onClick={submit}>{busy ? "Đang lưu…" : ACTION_LABEL[dialog]}</Button>
            </div>
          </div>
        </div>
      )}
    </StaffShell>
  );
}
