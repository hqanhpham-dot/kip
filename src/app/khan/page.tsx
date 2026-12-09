"use client";
import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui";

const PhoneIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
  </svg>
);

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
      <p className="text-sm font-medium text-danger-ink">Bạn nghĩ mình vừa bị lừa chuyển tiền</p>
      <h1 className="mt-2 text-[28px] font-semibold leading-tight">Gọi ngân hàng của bạn ngay.</h1>
      <p className="mt-3 leading-relaxed text-ink-body">Ngân hàng cần biết càng sớm càng tốt. Kịp không phải ngân hàng hay công an và không phong toả được tài khoản.</p>

      <div id="goi" className="scroll-mt-4">
        <button type="button" onClick={() => setHowOpen((o) => !o)} aria-expanded={howOpen} aria-controls="call-how"
          className="mt-6 flex min-h-[60px] w-full items-center justify-center gap-3 rounded-lg bg-primary text-lg font-semibold text-on-primary transition active:scale-[0.99]">
          <PhoneIcon /> Gọi tổng đài ngân hàng
        </button>
        {howOpen && (
          <div id="call-how" className="mt-3 rounded-lg bg-surface px-4 py-4 ring-1 ring-line">
            <p className="font-semibold">Tìm đúng số của ngân hàng bạn</p>
            <div className="mt-3 flex gap-3 text-sm leading-relaxed text-ink-body">
              <svg width="72" height="46" viewBox="0 0 72 46" aria-hidden="true" className="flex-none">
                <rect x="0.5" y="0.5" width="71" height="45" rx="5" fill="var(--surface)" stroke="var(--line-strong)" />
                <rect x="0" y="7" width="72" height="9" fill="var(--ink-body)" />
                <rect x="6" y="24" width="38" height="7" rx="1.5" fill="var(--caution)" />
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

      <ol className="mt-8 divide-y divide-line border-y border-line">
        {STEPS.map((s) => (
          <li key={s.n} className="flex gap-4 py-4">
            <span className="text-2xl font-semibold text-primary-ink tabular-nums">{s.n}</span>
            <div>
              <h2 className="font-semibold">{s.title}{s.tag && <span className="ml-2 rounded bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger-ink">{s.tag}</span>}</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-body">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <section aria-labelledby="ev" className="mt-8">
        <div className="flex items-baseline justify-between">
          <h2 id="ev" className="font-semibold">Bằng chứng nên lưu</h2>
          <span className="text-sm tabular-nums text-ink-muted">{done}/{EVIDENCE.length}</span>
        </div>
        <p className="mt-1 text-sm text-ink-muted">Tích để tự nhớ mình đã lưu gì. Dấu tích chỉ nằm trên máy này.</p>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {EVIDENCE.map((e, i) => (
            <li key={e}>
              <label className="flex min-h-12 cursor-pointer items-start gap-3 py-3 text-[15px] leading-snug">
                <input type="checkbox" checked={checked[i]} onChange={() => toggle(i)} className="mt-0.5 size-5 flex-none accent-[var(--primary-ink)]" />
                <span className={checked[i] ? "text-ink-muted line-through decoration-ink-faint" : ""}>{e}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-6 rounded-lg bg-caution-soft px-4 py-3 text-sm leading-relaxed text-caution-ink">
        Đừng chuyển thêm tiền cho bất kỳ ai hứa lấy lại tiền giúp bạn, kể cả người tự xưng công an, luật sư hay &ldquo;dịch vụ thu hồi&rdquo;. Kịp và ngân hàng không bao giờ hỏi mật khẩu hay mã OTP.
      </p>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-paper/95 px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
        <div className="mx-auto flex max-w-md gap-2">
          <button type="button" onClick={openHow} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary font-semibold text-on-primary">
            <PhoneIcon /> Gọi ngân hàng
          </button>
          <ButtonLink href="/khai-bao" variant="secondary" className="min-h-12 flex-1">Khai báo trên Kịp</ButtonLink>
        </div>
      </div>
    </main>
  );
}
