import { statusPair, type CaseState } from "@/domain/case-state";

const Ok = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="var(--success-mark)" />
    <path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#090909" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
const Wait = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="var(--ink-faint)" strokeWidth="1.8" strokeDasharray="3 3" /></svg>
);

/** Trạng thái luôn hiện thành hai dòng: Kịp và ngân hàng (quyết định Phase 4). */
export function StatusPair({ state, bankName, kipWhen, bankWhen }: { state: CaseState; bankName: string; kipWhen?: string | null; bankWhen?: string | null }) {
  const p = statusPair(state);
  const bankDone = !["draft", "submitted_to_kip"].includes(state);
  return (
    <dl className="mt-5 divide-y divide-line rounded-lg bg-surface ring-1 ring-line">
      <div className="flex items-start gap-3 px-4 py-3">
        {state === "draft" ? <Wait /> : <Ok />}
        <div className="flex-1"><dt className="text-sm text-ink-muted">Kịp</dt><dd className="font-semibold">{p.kip}</dd></div>
        {kipWhen && <span className="text-sm text-ink-muted">{kipWhen}</span>}
      </div>
      <div className="flex items-start gap-3 px-4 py-3">
        {bankDone ? <Ok /> : <Wait />}
        <div className="flex-1"><dt className="text-sm text-ink-muted">{bankName}</dt><dd className="font-semibold">{p.bank}</dd></div>
        {bankWhen && <span className="text-sm text-ink-muted">{bankWhen}</span>}
      </div>
    </dl>
  );
}
