"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useDemoSession } from "@/lib/demo-session";
import { StatusPair, StatusTrack } from "@/components/status-pair";
import { Button, ErrorBox, Loading, Note, inputCls } from "@/components/ui";
import { EvidenceUpload } from "@/components/evidence-upload";
import { EVENT_LABELS, type CaseRow, type EventRow } from "@/lib/case-types";
import { formatDateTime, formatTime } from "@/lib/format";
import { TRANSITIONS } from "@/domain/case-state";

export function View() {
  const { id } = useParams<{ id: string }>();
  const isNew = useSearchParams().get("moi") === "1";
  const { session, error } = useDemoSession();
  const [c, setC] = useState<CaseRow | null>(null);
  const [events, setEvents] = useState<EventRow[]>([]);
  const [bankName, setBankName] = useState("Ngân hàng A (mô phỏng)");
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [panel, setPanel] = useState<"none" | "info" | "withdraw">("none");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!session) return;
    const { sb } = session;
    const { data, error: e } = await sb.from("cases").select("*").eq("id", id).maybeSingle();
    if (e || !data || data.customer_user_id !== session.userId) { setLoadErr("Không tìm thấy hồ sơ này trên trình duyệt của bạn."); return; }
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

  const submitted = events.find((e) => e.event === "case.submitted");
  const accepted = events.find((e) => e.event === "case.accepted");
  const processing = events.some((e) => e.event === "case.interbank_request_recorded");
  const infoReq = c.state === "info_requested" ? [...events].reverse().find((e) => e.event === "case.info_requested") : null;

  async function act(kind: "info" | "withdraw") {
    if (!session || !c) return;
    setBusy(true); setMsg(null);
    try {
      if (kind === "withdraw" && c.state === "submitted_to_kip") {
        const { error: e } = await session.sb.rpc("transition_case", { p_case: c.id, p_transition: "T10", p_as: "customer", p_customer_text: TRANSITIONS.T10.customerText, p_payload: { reason: text || null } });
        if (e) throw e;
      } else {
        const { error: e } = await session.sb.rpc("record_case_event", {
          p_case: c.id, p_event: kind === "info" ? "case.info_submitted" : "case.withdraw_requested", p_as: "customer",
          p_customer_text: kind === "info" ? "Bạn đã gửi phần bổ sung." : "Bạn đã yêu cầu rút hồ sơ. Ngân hàng sẽ xem xét.", p_payload: { note: text },
        });
        if (e) throw e;
      }
      setPanel("none"); setText(""); await load();
    } catch (e) {
      setMsg((e as { message?: string }).message?.includes("banned_phrase") ? "Câu này có cụm từ không được dùng. Hãy viết lại." : "Chưa gửi được. Thử lại sau.");
    } finally { setBusy(false); }
  }

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 pb-16 pt-6">
      {isNew && c.state === "submitted_to_kip" && (
        <div className="mb-5 rounded-lg bg-primary-soft px-4 py-3 text-primary-ink">
          <p className="font-semibold">{TRANSITIONS.T1.customerText.split(". ")[0]}.</p>
          <p className="mt-1 text-sm">Ngân hàng chưa xác nhận tiếp nhận. Việc tiếp theo là của ngân hàng.</p>
        </div>
      )}
      <p className="text-sm text-ink-muted">Hồ sơ <span className="font-semibold text-ink tabular-nums">{c.code}</span></p>
      <h1 className="mt-1 text-2xl font-semibold leading-snug">{c.state === "info_requested" ? "Ngân hàng cần bạn bổ sung" : c.state === "closed" ? "Hồ sơ đã đóng" : c.state === "declined_by_bank" ? "Ngân hàng chưa tiếp nhận hồ sơ" : processing ? "Hồ sơ đang được ngân hàng xử lý" : accepted ? "Ngân hàng đã tiếp nhận hồ sơ" : "Đã gửi lên Kịp, chờ ngân hàng tiếp nhận"}</h1>
      <StatusTrack state={c.state} everAccepted={!!accepted} everProcessing={processing} />
      <StatusPair state={c.state} bankName={bankName} kipWhen={submitted ? formatTime(submitted.created_at) : null} bankWhen={accepted ? formatTime(accepted.created_at) : null} />

      {infoReq && (
        <Note tone="danger"><b>Việc của bạn:</b> {infoReq.customer_text}</Note>
      )}

      <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-ink-muted">Việc bạn có thể làm</h2>
      <ul className="mt-2 divide-y divide-line border-y border-line text-[15px]">
        <li className="py-3">Gọi tổng đài ngân hàng của bạn, đọc mã hồ sơ <b>{c.code}</b>.</li>
        <li className="py-3">Giữ lại tin nhắn, ảnh chụp giao dịch. Thêm vào hồ sơ ở bên dưới.</li>
      </ul>
      <Note>Không ai từ Kịp hay ngân hàng hỏi mật khẩu, OTP, hay bảo bạn chuyển thêm tiền để &ldquo;lấy lại tiền&rdquo;.</Note>

      <h2 className="mt-8 text-sm font-semibold uppercase tracking-wide text-ink-muted">Dòng thời gian</h2>
      <ol className="mt-3 border-l-2 border-line-strong pl-5">
        {events.map((e) => (
          <li key={e.id} className="relative pb-5">
            <span className="absolute -left-[27px] top-1.5 size-3 rounded-full bg-primary ring-4 ring-paper" />
            <p className="text-sm text-ink-muted">{formatDateTime(e.created_at)} · {e.actor_kind === "bank_staff" ? `${bankName}${e.manual_record ? " · ghi nhận thủ công" : ""}` : e.actor_kind === "customer" ? "Bạn" : "Kịp"}</p>
            <p className="mt-0.5 font-medium">{e.customer_text ?? EVENT_LABELS[e.event] ?? e.event}</p>
          </li>
        ))}
      </ol>

      {c.state !== "closed" && c.state !== "declined_by_bank" && (
        <>
          <h2 className="mt-4 text-sm font-semibold uppercase tracking-wide text-ink-muted">Bằng chứng</h2>
          <EvidenceUpload caseId={c.id} />
          <div className="mt-8 flex flex-wrap gap-3 border-t border-line pt-5">
            <Button variant="secondary" onClick={() => setPanel(panel === "info" ? "none" : "info")}>{c.state === "info_requested" ? "Gửi phần bổ sung" : "Đính chính, bổ sung"}</Button>
            <Button variant="secondary" onClick={() => setPanel(panel === "withdraw" ? "none" : "withdraw")}>{c.state === "submitted_to_kip" ? "Rút hồ sơ" : "Yêu cầu rút"}</Button>
          </div>
          {panel !== "none" && (
            <div className="mt-4">
              <label htmlFor="t" className="text-sm font-semibold">{panel === "info" ? "Thông tin bổ sung hoặc đính chính" : "Lý do (không bắt buộc)"}</label>
              <textarea id="t" rows={3} className={`${inputCls()} mt-2 py-3`} value={text} onChange={(e) => setText(e.target.value)} />
              {msg && <Note tone="danger">{msg}</Note>}
              <Button className="mt-3 w-full" disabled={busy || (panel === "info" && text.trim().length < 3)} onClick={() => act(panel)}>
                {panel === "info" ? "Gửi cho ngân hàng" : c.state === "submitted_to_kip" ? "Rút hồ sơ" : "Gửi yêu cầu rút"}
              </Button>
            </div>
          )}
        </>
      )}
      <p className="mt-10 text-center text-sm"><Link href="/nhan-vien" className="font-medium text-primary-ink underline">Chuyển sang vai nhân viên Ngân hàng A (mô phỏng)</Link></p>
    </main>
  );
}
