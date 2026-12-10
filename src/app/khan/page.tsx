"use client";
import { useEffect, useState } from "react";
import { ButtonLink, SectionTitle, card } from "@/components/ui";
import { CheckIcon, IconDot, PhoneIcon, ShieldIcon } from "@/components/icons";

const EVIDENCE = [
  "Ảnh chụp màn hình giao dịch trong app ngân hàng (có số tiền, giờ, tài khoản nhận)",
  "Tin nhắn, cuộc trò chuyện với kẻ lừa đảo (Zalo, Messenger, SMS)",
  "Số điện thoại, tên tài khoản mạng xã hội của kẻ lừa đảo",
  "Đường link, trang web hoặc ứng dụng họ bảo bạn mở",
  "Biên lai hoặc email xác nhận chuyển tiền",
];
const EV_KEY = "kip.khan.evidence";

const STEPS = [
  { n: 1, title: "Liên hệ ngân hàng", tag: "Làm ngay", body: "Gọi tổng đài chính thức của ngân hàng bạn đã dùng để chuyển tiền. Nói rõ: bạn vừa chuyển tiền cho kẻ lừa đảo, số tiền, lúc nào, tới tài khoản nào." },
  { n: 2, title: "Lưu bằng chứng", body: "Chụp màn hình giao dịch, tin nhắn, số điện thoại, đường link. Đừng xoá cuộc trò chuyện với kẻ lừa đảo." },
  { n: 3, title: "Khai báo trên Kịp", body: "Ghi lại vụ việc theo đúng các mục ngân hàng cần, để bạn không phải kể lại nhiều lần." },
];

export default function Khan() {
  const [howOpen, setHowOpen] = useState(false);
  const [checked, setChecked] = useState<boolean[]>(() => EVIDENCE.map(() => false));
  useEffect(() => {
    // Chỉ lưu dấu tích trên máy này, không gửi đi đâu.
    try {
      const v = JSON.parse(localStorage.getItem(EV_KEY) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(v) && v.length === EVIDENCE.length) setChecked(v.map(Boolean));
    } catch { /* bỏ qua */ }
  }, []);
  const toggle = (i: number) => setChecked((c) => {
    const n = c.map((x, j) => (j === i ? !x : x));
    try { localStorage.setItem(EV_KEY, JSON.stringify(n)); } catch { /* bỏ qua */ }
    return n;
  });
  const done = checked.filter(Boolean).length;
  const openHow = () => { setHowOpen(true); document.getElementById("goi")?.scrollIntoView({ behavior: "smooth", block: "start" }); };

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 pb-36 pt-6">
      <p className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-3 py-1 text-sm font-medium text-danger-ink">
        <span className="size-1.5 rounded-full bg-danger" /> Bạn nghĩ mình vừa bị lừa chuyển tiền
      </p>
      <h1 className="mt-4 px-1 text-[30px] font-medium leading-[1.2] tracking-tight text-balance">Gọi ngân hàng của bạn ngay</h1>
      <p className="mt-3 px-1 leading-relaxed text-ink-body">Ngân hàng cần biết càng sớm càng tốt. Kịp không phải ngân hàng hay công an và không phong toả được tài khoản.</p>

      <div id="goi" className={`${card} mt-6 scroll-mt-4 p-5`}>
        <div className="flex items-center gap-4">
          <IconDot size={52}><PhoneIcon size={24} /></IconDot>
          <div>
            <p className="font-medium">Tổng đài ngân hàng của bạn</p>
            <p className="text-sm text-ink-muted">Ngân hàng bạn đã dùng để chuyển tiền</p>
          </div>
        </div>
        <button type="button" onClick={() => setHowOpen((o) => !o)} aria-expanded={howOpen} aria-controls="call-how"
          className="mt-5 flex min-h-14 w-full items-center justify-center gap-2.5 rounded-full bg-primary text-lg font-medium text-on-primary transition active:scale-[0.99]">
          <PhoneIcon /> Gọi tổng đài ngân hàng
        </button>
        {howOpen && (
          <div id="call-how" className="mt-4 rounded-[20px] bg-surface p-4">
            <p className="font-medium">Tìm đúng số của ngân hàng bạn</p>
            <div className="mt-3 flex gap-3 text-sm leading-relaxed text-ink-body">
              <svg width="72" height="46" viewBox="0 0 72 46" aria-hidden="true" className="flex-none">
                <rect x="0.5" y="0.5" width="71" height="45" rx="7" fill="var(--container)" stroke="var(--line)" />
                <rect x="0" y="7" width="72" height="9" fill="var(--ink-body)" />
                <rect x="6" y="24" width="38" height="7" rx="3" fill="var(--caution)" />
              </svg>
              <ol className="list-decimal space-y-1 pl-4">
                <li>Mở app ngân hàng, tìm mục Hỗ trợ hoặc Liên hệ. Nút gọi ở đó gọi đúng tổng đài.</li>
                <li>Hoặc lật mặt sau thẻ: số chính thức in gần dải vàng.</li>
              </ol>
            </div>
            <p className="mt-3 text-sm font-medium text-danger-ink">Đừng gọi số do người lạ gửi, kể cả qua tin nhắn mang tên ngân hàng.</p>
            <p className="mt-2 text-xs text-ink-muted">Bản demo không hiện và không gọi số nào. Khi Kịp nằm trong app của một ngân hàng, nút này sẽ gọi thẳng tổng đài của ngân hàng đó.</p>
          </div>
        )}
      </div>

      <SectionTitle>Ba việc nên làm</SectionTitle>
      <ol className={`${card} mt-3 overflow-hidden`}>
        {STEPS.map((s, i) => (
          <li key={s.n} className={`flex gap-4 px-5 py-5 ${i > 0 ? "border-t border-surface" : ""}`}>
            <IconDot tone={i === 0 ? "danger" : "primary"} size={40}><span className="text-base font-medium tabular-nums">{s.n}</span></IconDot>
            <div className="min-w-0">
              <h3 className="font-medium">{s.title}{s.tag && <span className="ml-2 rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-medium text-danger-ink">{s.tag}</span>}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-body">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <section aria-labelledby="ev">
        <div className="flex items-baseline justify-between">
          <SectionTitle id="ev">Bằng chứng nên lưu</SectionTitle>
          <span className="rounded-full bg-container px-3 py-1 text-sm font-medium tabular-nums text-primary-ink">{done}/{EVIDENCE.length}</span>
        </div>
        <p className="mt-1 px-1 text-sm text-ink-muted">Tích để tự nhớ mình đã lưu gì. Dấu tích chỉ nằm trên máy này.</p>
        <ul className={`${card} mt-3 overflow-hidden`}>
          {EVIDENCE.map((e, i) => (
            <li key={e} className={i > 0 ? "border-t border-surface" : ""}>
              <label className="flex min-h-14 cursor-pointer items-center gap-4 px-5 py-4 text-[15px] leading-snug">
                <input type="checkbox" checked={checked[i]} onChange={() => toggle(i)} className="peer sr-only" />
                <span className={`flex size-6 flex-none items-center justify-center rounded-full ring-2 transition peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-ink ${checked[i] ? "bg-primary-ink text-white ring-primary-ink" : "bg-surface ring-line-strong"}`}>
                  {checked[i] && <CheckIcon size={16} />}
                </span>
                <span className={checked[i] ? "text-ink-muted line-through decoration-ink-faint" : ""}>{e}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8 flex gap-3 rounded-[20px] bg-caution-soft px-5 py-4 text-sm leading-relaxed text-caution-ink">
        <span className="mt-0.5"><ShieldIcon /></span>
        <p>Đừng chuyển thêm tiền cho bất kỳ ai hứa lấy lại tiền giúp bạn, kể cả người tự xưng công an, luật sư hay &ldquo;dịch vụ thu hồi&rdquo;. Kịp và ngân hàng không bao giờ hỏi mật khẩu hay mã OTP.</p>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 bg-surface/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_16px_rgba(9,9,9,0.06)] backdrop-blur">
        <div className="mx-auto flex max-w-md gap-2">
          <button type="button" onClick={openHow} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary font-medium text-on-primary">
            <PhoneIcon size={20} /> Gọi ngân hàng
          </button>
          <ButtonLink href="/khai-bao" variant="secondary" className="min-h-12 flex-1 px-4">Khai báo trên Kịp</ButtonLink>
        </div>
      </div>
    </main>
  );
}
