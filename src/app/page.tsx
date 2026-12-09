import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { MyCases } from "@/components/my-cases";

/** Ba bên và việc của từng bên. Chỉ nói những gì bản demo thật sự làm. */
const FLOW = [
  { who: "Bạn", what: "Gọi ngân hàng của mình trước. Sau đó khai trên Kịp: số tiền, lúc nào, chuyển tới tài khoản nào, chuyện gì đã xảy ra.", tag: "khoảng 5 phút" },
  { who: "Kịp", what: "Sắp xếp thông tin theo đúng các mục ngân hàng cần, báo mục nào còn thiếu, và giữ một dòng thời gian của hồ sơ.", tag: "không giữ tiền, không phong toả" },
  { who: "Ngân hàng của bạn", what: "Nhân viên xem hồ sơ, tiếp nhận hoặc hỏi thêm, rồi tự gửi yêu cầu sang ngân hàng nhận tiền. Mỗi bước hiện lại cho bạn.", tag: "trong demo: Ngân hàng A (mô phỏng)" },
];

const STATUSES = [
  { s: "Đã gửi lên Kịp", m: "Kịp đã nhận. Ngân hàng chưa xác nhận gì." },
  { s: "Ngân hàng đã tiếp nhận", m: "Nhân viên ngân hàng đã nhận hồ sơ của bạn." },
  { s: "Đang xử lý", m: "Ngân hàng đã ghi nhận gửi yêu cầu sang ngân hàng nhận tiền." },
];

export default function Home() {
  return (
    <main className="w-full flex-1">
      <section className="mx-auto max-w-5xl px-5 pb-12 pt-10 sm:pt-16">
        <p className="text-sm font-semibold text-primary-ink">Kịp</p>
        <h1 className="mt-3 max-w-2xl text-[34px] font-semibold leading-[1.1] tracking-tight sm:text-5xl">Vừa chuyển tiền cho kẻ lừa đảo? Báo ngân hàng trước, rồi để Kịp ghi lại cho đủ.</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-body">
          Kịp giúp bạn kể lại vụ việc theo đúng các mục ngân hàng cần, và cho bạn thấy hồ sơ đang ở bước nào. Kịp không phải ngân hàng hay công an, và không bao giờ hỏi mật khẩu hay mã OTP.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/khan" className="min-h-14 px-7 text-lg">Tôi vừa bị lừa chuyển tiền</ButtonLink>
          <ButtonLink href="#cach-hoat-dong" variant="secondary" className="min-h-14 px-6">Tìm hiểu Kịp hoạt động thế nào</ButtonLink>
        </div>
        <div className="max-w-md"><MyCases /></div>
      </section>

      <section id="cach-hoat-dong" className="scroll-mt-4 border-t border-line bg-surface">
        <div className="mx-auto max-w-5xl px-5 py-12 sm:py-16">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">Ba bên, mỗi bên một việc</h2>
          <p className="mt-2 max-w-xl text-ink-body">Kịp đứng giữa để thông tin đi một lần cho đúng. Quyết định là của ngân hàng.</p>

          <ol className="mt-10 grid gap-0 sm:grid-cols-3">
            {FLOW.map((f, i) => (
              <li key={f.who} className="relative border-l-2 border-line-strong pb-8 pl-5 sm:border-l-0 sm:border-t-2 sm:pb-0 sm:pl-0 sm:pr-8 sm:pt-5">
                <span className={`absolute -left-[9px] top-0 size-4 rounded-full ring-4 ring-surface sm:-top-[9px] sm:left-0 ${i === 1 ? "bg-primary" : "bg-ink"}`} aria-hidden="true" />
                <p className="text-sm tabular-nums text-ink-muted">0{i + 1}</p>
                <h3 className="mt-1 text-xl font-semibold">{f.who}</h3>
                <p className="mt-2 leading-relaxed text-ink-body">{f.what}</p>
                <p className="mt-3 text-sm text-ink-muted">{f.tag}</p>
              </li>
            ))}
          </ol>

          <h3 className="mt-14 text-lg font-semibold">Bạn sẽ thấy hồ sơ qua ba mốc</h3>
          <p className="mt-1 text-sm text-ink-muted">Mốc chỉ đổi khi có người chịu trách nhiệm bấm xác nhận. Kịp không tự đoán.</p>
          <dl className="mt-5 grid divide-y divide-line border-y border-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {STATUSES.map((x, i) => (
              <div key={x.s} className="py-4 sm:px-5 sm:first:pl-0">
                <div className="flex gap-1" aria-hidden="true">{STATUSES.map((_, j) => <span key={j} className={`h-1.5 w-8 rounded-full ${j <= i ? "bg-primary" : "bg-sunk"}`} />)}</div>
                <dt className="mt-3 font-semibold">{x.s}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-ink-body">{x.m}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-12 text-sm leading-relaxed text-ink-body">
        <div className="grid gap-10 sm:grid-cols-2">
          <div>
            <h2 className="text-base font-semibold text-ink">Cách xem bản demo</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>Khai một hồ sơ ở vai khách. Dùng thông tin giả.</li>
              <li>Lấy mã xác minh trong <Link href="/hop-thu" className="font-medium text-primary-ink underline">hộp thư mô phỏng</Link>.</li>
              <li>Chuyển sang <Link href="/nhan-vien" className="font-medium text-primary-ink underline">vai nhân viên Ngân hàng A (mô phỏng)</Link> để tiếp nhận hồ sơ.</li>
            </ol>
            <p className="mt-3 text-ink-muted">Mỗi trình duyệt có một ngân hàng mô phỏng riêng với vài hồ sơ mẫu. Không ai khác thấy dữ liệu bạn nhập. Dữ liệu demo tự xoá sau 30 ngày không dùng tới.</p>
          </div>
          <div>
            <h2 className="text-base font-semibold text-ink">Kịp không làm</h2>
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
