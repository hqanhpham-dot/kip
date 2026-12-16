"use client";
import { formatDateTime } from "@/lib/format";
import { useLang } from "@/components/lang-provider";
import { tFor } from "@/lib/i18n";
import { caseMilestones } from "@/domain/milestones";
import { MILESTONES, milestonesReached, stageOf, STAGE_LABEL, statusPair, type CaseState } from "@/domain/case-state";

const Ok = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="var(--success-mark)" />
    <path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#090909" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
const Wait = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="var(--ink-faint)" strokeWidth="1.8" strokeDasharray="3 3" /></svg>
);

/** Trạng thái luôn hiện thành hai dòng: Kip và ngân hàng (quyết định Phase 4). */
export function StatusPair({ state, bankName, kipWhen, bankWhen }: { state: CaseState; bankName: string; kipWhen?: string | null; bankWhen?: string | null }) {
  const p = statusPair(state);
  const bankDone = !["draft", "submitted_to_kip"].includes(state);
  return (
    <dl className="mt-6 divide-y divide-line overflow-hidden rounded-xl bg-container">
      <div className="flex items-center gap-3 px-5 py-4">
        {state === "draft" ? <Wait /> : <Ok />}
        <div className="flex-1"><dt className="text-sm text-ink-muted">Kip</dt><dd className="font-medium">{p.kip}</dd></div>
        {kipWhen && <span className="text-sm text-ink-muted">{kipWhen}</span>}
      </div>
      <div className="flex items-center gap-3 px-5 py-4">
        {bankDone ? <Ok /> : <Wait />}
        <div className="flex-1"><dt className="text-sm text-ink-muted">{bankName}</dt><dd className="font-medium">{p.bank}</dd></div>
        {bankWhen && <span className="text-sm text-ink-muted">{bankWhen}</span>}
      </div>
    </dl>
  );
}

/** Ba mốc tách bạch: đã gửi lên Kip → ngân hàng đã tiếp nhận → đang xử lý. Mốc nào chưa có sự kiện thì để trống. */
export function StatusTrack({ state, everAccepted, everProcessing, compact }: { state: CaseState; everAccepted: boolean; everProcessing: boolean; compact?: boolean }) {
  const reached = milestonesReached(state, everAccepted, everProcessing);
  const side = stageOf(state);
  return (
    <div className="mt-1">
      {compact ? (
      <ol className="grid grid-cols-3" aria-label="Case milestones">
        {MILESTONES.map((m, i) => {
          const done = i < reached;
          return (
            <li key={m.stage} aria-current={i === reached - 1 ? "step" : undefined} className="pr-2">
              <div className={`h-1.5 rounded-full ${done ? "bg-primary" : "bg-sunk"}`} />
              <p className={`mt-2 text-sm leading-snug ${done ? "font-medium text-ink" : "text-ink-muted"}`}>{m.label}</p>
            </li>
          );
        })}
      </ol>
      ) : (
      <ol aria-label="Case milestones">
        {MILESTONES.map((m, i) => {
          const done = i < reached;
          const lineDone = i + 1 < reached;
          return (
            <li key={m.stage} aria-current={i === reached - 1 ? "step" : undefined} className="relative flex gap-4 pb-5 last:pb-0">
              {i < MILESTONES.length - 1 && (
                <span aria-hidden="true" className={`absolute left-[15px] top-9 bottom-1 w-[3px] rounded-full ${lineDone ? "bg-primary" : "bg-container-high"}`} />
              )}
              <span className={`relative flex size-8 flex-none items-center justify-center rounded-full text-sm font-medium ${done ? "bg-primary text-on-primary" : "bg-surface text-ink-faint ring-2 ring-container-high"}`}>
                {done ? <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg> : i + 1}
              </span>
              <div className="pt-1">
                <p className={`leading-snug ${done ? "font-medium text-ink" : "text-ink-muted"}`}>{m.label}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-muted">{done ? m.meaning : "Not yet"}</p>
              </div>
            </li>
          );
        })}
      </ol>
      )}
      {(side === "needs_info" || side === "declined" || side === "closed") && (
        <p className="mt-3 text-sm font-medium">Now: {STAGE_LABEL[side]}</p>
      )}
    </div>
  );
}

/** Mốc thật của hồ sơ, mỗi mốc kèm giờ lấy từ nhật ký. Không dùng thanh tiến độ: mốc chưa xảy ra ghi "chưa có". */
export function CaseMilestones({ state, events, bankName, compact }: { state: CaseState; events: { event: string; created_at: string }[]; bankName: string; compact?: boolean }) {
  const lang = useLang();
  const t = tFor(lang);
  const rows = caseMilestones(state, events, bankName, lang);
  return (
    <ol aria-label={t("Case milestones", "Các mốc vụ việc")} className={compact ? "mt-2 grid gap-x-4 gap-y-1 text-sm sm:grid-flow-col sm:grid-rows-3" : "divide-y divide-container"}>
      {rows.map((m) => (
        <li key={m.key} aria-current={m.tone === "waiting" ? "step" : undefined}
          className={`flex items-start gap-3 ${compact ? "py-0.5" : "py-3 first:pt-0 last:pb-0"}`}>
          <span aria-hidden="true" className={`mt-1.5 size-2.5 flex-none rounded-full ${m.tone === "done" ? "bg-primary-ink" : m.tone === "stopped" ? "bg-danger" : m.tone === "waiting" ? "bg-caution ring-4 ring-caution-soft" : "bg-container-high"}`} />
          <span className="min-w-0 flex-1">
            <span className={`block leading-snug ${m.tone === "todo" ? "text-ink-muted" : "font-medium text-ink"}`}>{m.label}</span>
            <span className="block text-sm text-ink-muted tabular-nums">
              {m.at ? formatDateTime(m.at, lang) : m.tone === "waiting" ? (m.who === "customer" ? (compact ? t("Waiting for customer", "Chờ khách") : t("Waiting for you", "Chờ bạn")) : t(`Waiting for ${compact ? "the bank" : bankName}`, `Chờ ${compact ? "ngân hàng" : bankName}`)) : t("Not yet", "Chưa có")}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
