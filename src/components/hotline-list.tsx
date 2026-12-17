"use client";
import { HOTLINES, HOTLINES_CHECKED_ON, HOTLINES_CHECKED_ON_VI } from "@/lib/hotlines";
import { useT } from "@/components/lang-provider";

/**
 * Tổng đài chính thức (lời khuyên thật, không phải dữ liệu demo).
 * Luôn kèm lời nhắc đối chiếu với số trong app hoặc mặt sau thẻ.
 */
export function HotlineList({ compact = false }: { compact?: boolean }) {
  const t = useT();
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
        {t(
          <>Taken from each bank&rsquo;s official website on {HOTLINES_CHECKED_ON}. Numbers can change: check against the Support page in your banking app or the back of your card. Your bank is not listed? Use the number in your banking app.</>,
          <>Các số dưới đây lấy từ trang chính thức của từng ngân hàng ngày {HOTLINES_CHECKED_ON_VI}. Số có thể thay đổi, nên trước khi gọi hãy đối chiếu với mục Hỗ trợ trong ứng dụng ngân hàng hoặc mặt sau thẻ. Không thấy ngân hàng của bạn? Hãy gọi số ghi trong ứng dụng ngân hàng chính thức.</>,
        )}
      </p>
      {!compact && (
        <details className="mt-2 text-sm text-ink-muted">
          <summary className="min-h-11 cursor-pointer py-2 font-medium text-primary-ink">{t("Sources", "Nguồn")}</summary>
          <ul className="space-y-1 pb-2">
            {HOTLINES.map((h) => <li key={h.bank}><a href={h.source} className="underline underline-offset-2" rel="noopener noreferrer">{h.bank}: {t("official contact page", "trang liên hệ chính thức")}</a></li>)}
          </ul>
        </details>
      )}
      <p className="mt-2 text-sm font-medium text-danger-ink">{t(<>Never call a number a stranger sent you, even in a message that uses the bank&rsquo;s name.</>, <>Đừng gọi vào số điện thoại do người lạ gửi, kể cả khi tin nhắn có tên hoặc logo ngân hàng.</>)}</p>
    </div>
  );
}
