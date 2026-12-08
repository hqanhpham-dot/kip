import { ButtonLink } from "@/components/ui";

const PhoneIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" />
  </svg>
);

const STEPS = [
  { n: 1, title: "Liên hệ ngân hàng", tag: "Làm ngay", body: "Gọi tổng đài chính thức của ngân hàng bạn đã dùng để chuyển tiền. Nói rõ: bạn vừa chuyển tiền cho kẻ lừa đảo, số tiền, lúc nào, tới tài khoản nào." },
  { n: 2, title: "Lưu bằng chứng", body: "Chụp màn hình giao dịch, tin nhắn, số điện thoại, đường link. Đừng xoá cuộc trò chuyện với kẻ lừa đảo." },
  { n: 3, title: "Khai báo trên Kịp", body: "Ghi lại vụ việc theo đúng các mục ngân hàng cần, để bạn không phải kể lại nhiều lần." },
];

export default function Khan() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 pb-12 pt-6">
      <p className="text-sm font-medium text-danger-ink">Bạn nghĩ mình vừa bị lừa chuyển tiền</p>
      <h1 className="mt-2 text-[28px] font-semibold leading-tight">Gọi ngân hàng của bạn ngay.</h1>
      <p className="mt-3 leading-relaxed text-ink-body">Ngân hàng cần biết càng sớm càng tốt. Kịp không phải ngân hàng hay công an và không phong toả được tài khoản.</p>

      <button type="button" disabled aria-describedby="call-note"
        className="mt-6 flex min-h-[60px] w-full items-center justify-center gap-3 rounded-lg bg-primary text-lg font-semibold text-on-primary">
        <PhoneIcon /> Gọi tổng đài ngân hàng
      </button>
      <div id="call-note" className="mt-3 flex gap-3 text-sm leading-relaxed text-ink-muted">
        <svg width="72" height="46" viewBox="0 0 72 46" aria-hidden="true" className="flex-none">
          <rect x="0.5" y="0.5" width="71" height="45" rx="5" fill="var(--surface)" stroke="var(--line-strong)" />
          <rect x="0" y="7" width="72" height="9" fill="var(--ink-body)" />
          <rect x="6" y="24" width="38" height="7" rx="1.5" fill="var(--caution)" />
        </svg>
        <p>Bản demo không gọi số nào. Trong app ngân hàng, nút này gọi đúng tổng đài của ngân hàng đó. Không có nút? Số chính thức in ở mặt sau thẻ, chỗ dải vàng. Đừng gọi số do người lạ gửi.</p>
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

      <p className="mt-6 rounded-lg bg-caution-soft px-4 py-3 text-sm leading-relaxed text-caution-ink">
        Đừng chuyển thêm tiền cho bất kỳ ai hứa lấy lại tiền giúp bạn, kể cả người tự xưng công an, luật sư hay &ldquo;dịch vụ thu hồi&rdquo;. Kịp và ngân hàng không bao giờ hỏi mật khẩu hay mã OTP.
      </p>

      <ButtonLink href="/khai-bao" variant="secondary" className="mt-6 w-full">Khai báo trên Kịp</ButtonLink>
    </main>
  );
}
