import { ButtonLink, card } from "@/components/ui";
import { IconDot } from "@/components/icons";
import { TAGLINE } from "@/lib/brand";
import { MyCases } from "@/components/my-cases";

/** Ba bên và việc của từng bên. Chỉ nói những gì bản demo thật sự làm. */
const FLOW = [
  { who: "Bạn", what: "Gọi ngân hàng của mình trước. Sau đó khai trên Kịp: số tiền, lúc nào, chuyển tới tài khoản nào, chuyện gì đã xảy ra.", tag: "khoảng 5 phút" },
  { who: "Kịp", what: "Sắp xếp thông tin theo đúng các mục ngân hàng cần, báo mục nào còn thiếu, và giữ một dòng thời gian của hồ sơ.", tag: "không giữ tiền, không phong toả" },
  { who: "Ngân hàng của bạn", what: "Nhân viên xem hồ sơ, tiếp nhận hoặc hỏi thêm, rồi tự gửi yêu cầu sang ngân hàng nhận tiền. Mỗi bước hiện lại cho bạn.", tag: "trong demo: Ngân hàng A (mô phỏng)" },
];

const DEMO_STEPS = [
  { t: "Khai hồ sơ (vai khách)", d: "Bấm qua 5 bước với dữ liệu mẫu đã điền sẵn." },
  { t: "Lấy mã 6 số", d: "Mã nằm trong hộp thư mô phỏng, không phải email thật." },
  { t: "Tiếp nhận (vai nhân viên)", d: "Bấm “Sang nhân viên” ở thanh trên cùng, mở hồ sơ, tiếp nhận hoặc hỏi thêm." },
  { t: "Xem lại (vai khách)", d: "Quay lại hồ sơ: thấy mốc mới, ai làm tiếp, và tải bản tóm tắt." },
];

const STATUSES = [
  { s: "Đã gửi lên Kịp", m: "Kịp đã nhận. Ngân hàng chưa xác nhận gì." },
  { s: "Ngân hàng đã tiếp nhận", m: "Nhân viên ngân hàng đã nhận hồ sơ của bạn. Chưa có nghĩa là tiền đã được giữ." },
  { s: "Đang xử lý", m: "Ngân hàng đã ghi nhận gửi yêu cầu sang ngân hàng nhận tiền." },
];

export default function Home() {
  return (
    <main className="w-full flex-1">
      <section className="mx-auto max-w-5xl px-5 pb-12 pt-10 sm:pt-16">
        <p className="inline-flex rounded-full bg-container px-3 py-1 text-sm font-medium text-primary-ink">Kịp · {TAGLINE}</p>
        <h1 className="mt-4 max-w-2xl text-[32px] font-medium leading-[1.15] tracking-tight text-balance sm:text-5xl">Vừa chuyển tiền cho kẻ lừa đảo? Báo ngân hàng trước, rồi để Kịp ghi lại cho đủ.</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-body">
          Kịp giúp bạn kể lại vụ việc theo đúng các mục ngân hàng cần, và cho bạn thấy hồ sơ đang ở bước nào. Kịp không phải ngân hàng hay công an, và không bao giờ hỏi mật khẩu hay mã OTP.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/khan" className="min-h-14 px-7 text-lg">Tôi vừa bị lừa chuyển tiền</ButtonLink>
          <ButtonLink href="#cach-hoat-dong" variant="secondary" className="min-h-14 px-6">Tìm hiểu Kịp hoạt động thế nào</ButtonLink>
        </div>
        <div className="max-w-md"><MyCases /></div>
      </section>

      <section id="thu-demo" className="mx-auto max-w-5xl scroll-mt-4 px-5">
        <div className={`${card} p-6 sm:p-8`}>
          <h2 className="text-2xl font-medium tracking-tight">Thử bản demo trong 3 phút</h2>
          <p className="mt-2 max-w-2xl text-ink-body">Bạn đóng cả hai vai: <b className="font-medium">khách</b> vừa bị lừa và <b className="font-medium">nhân viên</b> của Ngân hàng A (mô phỏng). Kịch bản mẫu: chị Lan (nhân vật giả) chuyển cọc 12.500.000&nbsp;đ cho người bán hàng giả trên mạng. Mọi dữ liệu đều giả, không cần thông tin thật.</p>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {DEMO_STEPS.map((x, i) => (
              <li key={x.t} className="rounded-[20px] bg-surface p-5">
                <IconDot tone={i === 0 ? "solid" : "neutral"} size={32}><span className="text-sm font-medium">{i + 1}</span></IconDot>
                <p className="mt-3 font-medium">{x.t}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-body">{x.d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/khai-bao?mau=1">Bắt đầu với dữ liệu mẫu</ButtonLink>
            <ButtonLink href="/nhan-vien" variant="secondary">Xem trước vai nhân viên</ButtonLink>
          </div>
          <p className="mt-4 text-sm text-ink-muted">Bản demo không gửi email thật, không gọi điện và không kết nối ngân hàng nào. Mỗi trình duyệt có một ngân hàng mô phỏng riêng với vài hồ sơ mẫu, tự xoá sau 30 ngày không dùng tới.</p>
        </div>
      </section>

      <section id="cach-hoat-dong" className="scroll-mt-4">
        <div className="mx-auto max-w-5xl px-5 py-10 sm:py-14">
          <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">Ba bên, mỗi bên một việc</h2>
          <p className="mt-2 max-w-xl text-ink-body">Kịp đứng giữa để thông tin đi một lần cho đúng. Quyết định là của ngân hàng.</p>

          <ol className="mt-8 grid gap-3 sm:grid-cols-3">
            {FLOW.map((f, i) => (
              <li key={f.who} className={`${card} p-6`}>
                <IconDot tone={i === 1 ? "solid" : "primary"} size={40}><span className="font-medium tabular-nums">{i + 1}</span></IconDot>
                <h3 className="mt-4 text-xl font-medium">{f.who}</h3>
                <p className="mt-2 leading-relaxed text-ink-body">{f.what}</p>
                <p className="mt-4 inline-flex rounded-full bg-surface px-3 py-1 text-sm text-ink-muted">{f.tag}</p>
              </li>
            ))}
          </ol>

          <h3 className="mt-12 text-lg font-medium">Bạn sẽ thấy hồ sơ qua ba mốc</h3>
          <p className="mt-1 text-sm text-ink-muted">Mốc chỉ đổi khi có người chịu trách nhiệm bấm xác nhận. Kịp không tự đoán. Trong bản demo, &ldquo;ngân hàng&rdquo; là Ngân hàng A (mô phỏng), không phải ngân hàng thật.</p>
          <dl className="mt-5 grid gap-3 sm:grid-cols-3">
            {STATUSES.map((x, i) => (
              <div key={x.s} className={`${card} p-6`}>
                <div className="flex gap-1.5" aria-hidden="true">{STATUSES.map((_, j) => <span key={j} className={`h-1.5 w-8 rounded-full ${j <= i ? "bg-primary" : "bg-container-high"}`} />)}</div>
                <dt className="mt-4 font-medium">{x.s}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-ink-body">{x.m}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-14 text-sm leading-relaxed text-ink-body">
        <div className="grid gap-3">
          <div className={`${card} p-6`}>
            <h2 className="text-base font-medium text-ink">Kịp không làm</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Phong toả tài khoản hay giữ tiền. Việc đó chỉ ngân hàng làm được.</li>
              <li>Hứa lấy lại tiền.</li>
              <li>Hỏi mật khẩu, mã PIN hay OTP.</li>
              <li>Kết nối với ngân hàng thật. Bản này là mô phỏng.</li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}
