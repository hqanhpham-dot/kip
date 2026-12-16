import { HOTLINES, HOTLINES_CHECKED_ON } from "@/lib/hotlines";

/**
 * Tổng đài chính thức (lời khuyên thật, không phải dữ liệu demo).
 * Luôn kèm lời nhắc đối chiếu với số trong app hoặc mặt sau thẻ.
 */
export function HotlineList({ compact = false }: { compact?: boolean }) {
  return (
    <div>
      <ul className={`grid gap-x-6 ${compact ? "sm:grid-cols-2 lg:grid-cols-1" : ""}`}>
        {HOTLINES.map((h) => (
          <li key={h.bank} className="flex min-h-12 items-center justify-between gap-3 border-b border-line py-2 text-[15px]">
            <span className="min-w-0">
              <span className="font-medium">{h.bank}</span>
              {h.note && <span className="block text-xs text-ink-muted">{h.note}</span>}
            </span>
            <a href={`tel:${h.tel}`} className="flex-none font-medium tabular-nums text-primary-ink underline-offset-2 hover:underline">{h.display}</a>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm leading-relaxed text-ink-muted">
        Taken from each bank&rsquo;s official website on {HOTLINES_CHECKED_ON}. Numbers can change: check against the Support page in your banking app or the back of your card. Your bank is not listed? Use the number in your banking app.
      </p>
      {!compact && (
        <details className="mt-2 text-sm text-ink-muted">
          <summary className="min-h-11 cursor-pointer py-2 font-medium text-primary-ink">Sources</summary>
          <ul className="space-y-1 pb-2">
            {HOTLINES.map((h) => <li key={h.bank}><a href={h.source} className="underline underline-offset-2" rel="noopener noreferrer">{h.bank}: official contact page</a></li>)}
          </ul>
        </details>
      )}
      <p className="mt-2 text-sm font-medium text-danger-ink">Never call a number a stranger sent you, even in a message that uses the bank&rsquo;s name.</p>
    </div>
  );
}
