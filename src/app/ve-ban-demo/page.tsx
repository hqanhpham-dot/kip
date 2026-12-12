import type { Metadata } from "next";
import { ButtonLink, card } from "@/components/ui";
import { ResetDemo } from "@/components/reset-demo";

export const metadata: Metadata = { title: "Về bản demo và quyền riêng tư" };

const DOES = [
  "Hướng dẫn việc cần làm ngay khi vừa chuyển tiền cho kẻ lừa đảo.",
  "Giúp bạn ghi lại giao dịch, tài khoản nhận tiền, chuyện đã xảy ra và bằng chứng theo đúng các mục ngân hàng hay hỏi.",
  "Cho ngân hàng (ở đây là ngân hàng mô phỏng) xem hồ sơ, hỏi thêm và ghi lại từng bước. Bạn thấy lại các bước đó trên trang hồ sơ.",
];
const DOESNT = [
  "Không phong toả tài khoản, không giữ tiền, không hứa lấy lại tiền. Chỉ ngân hàng mới làm được các việc đó.",
  "Không kết nối với ngân hàng thật nào. Ngân hàng A, Ngân hàng B trong demo đều là giả.",
  "Không gửi email thật. Mã 6 số và thư báo nằm trong hộp thư mô phỏng.",
  "Không hỏi mật khẩu, mã PIN, OTP hay số thẻ đầy đủ.",
];
const DATA = [
  { t: "Bạn vào demo thế nào", d: "Mỗi trình duyệt nhận một phiên ẩn danh, không cần tài khoản. Phiên đó có một ngân hàng mô phỏng riêng, người xem khác không thấy hồ sơ của bạn." },
  { t: "Lưu gì, lưu ở đâu", d: "Nội dung bạn gửi (hồ sơ, tin nhắn, tệp bằng chứng) lưu trên Supabase, máy chủ ở Singapore. Tệp chỉ nhận JPG, PNG, PDF, tối đa 10 MB, 5 tệp mỗi hồ sơ, để ở kho riêng tư; link xem tệp hết hạn sau 10 phút. Nháp chưa gửi chỉ nằm trên máy bạn, không gồm tên và email, tự xoá sau 24 giờ không dùng; chọn \u201cMáy dùng chung\u201d thì không lưu nháp." },
  { t: "Bao lâu thì xoá", d: "Dữ liệu demo tự xoá 30 ngày sau lần cuối phiên đó hoạt động. Bạn có thể đặt lại demo ngay bên dưới." },
  { t: "Bên thứ ba", d: "Trang chạy trên Vercel. Cloudflare Turnstile kiểm tra chống máy tự động khi mở phiên mới. Kịp không gửi nội dung hay tệp của bạn cho dịch vụ AI nào." },
  { t: "Email", d: "Email chỉ dùng để nhận mã trong hộp thư mô phỏng, không xác minh danh tính. Hãy dùng email giả kiểu ten@example.invalid." },
];

export default function VeBanDemo() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-8">
      <h1 className="text-3xl font-medium tracking-tight">Về bản demo</h1>
      <p className="mt-3 leading-relaxed text-ink-body">
        Kịp là sản phẩm portfolio, mô phỏng cách một người vừa bị lừa chuyển tiền báo cho ngân hàng và theo dõi hồ sơ.
        <b className="font-medium text-ink"> Đừng nhập thông tin thật.</b> Nếu bạn thật sự vừa bị lừa, hãy gọi ngay tổng đài chính thức của ngân hàng bạn.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <ButtonLink href="/khan" variant="secondary">Cách tìm số tổng đài chính thức</ButtonLink>
        <ButtonLink href="/#thu-demo" variant="secondary">Xem hướng dẫn thử demo</ButtonLink>
      </div>

      <section aria-labelledby="lam" className={`${card} mt-8 p-6`}>
        <h2 id="lam" className="text-lg font-medium">Kịp làm gì</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink-body">{DOES.map((x) => <li key={x}>{x}</li>)}</ul>
        <h2 className="mt-6 text-lg font-medium">Kịp không làm</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink-body">{DOESNT.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <section aria-labelledby="rieng-tu" className="mt-10">
        <h2 id="rieng-tu" className="text-2xl font-medium tracking-tight">Quyền riêng tư</h2>
        <dl className="mt-4 divide-y divide-line">
          {DATA.map((x) => (
            <div key={x.t} className="py-4">
              <dt className="font-medium">{x.t}</dt>
              <dd className="mt-1 leading-relaxed text-ink-body">{x.d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="gioi-han" className="mt-8">
        <h2 id="gioi-han" className="text-2xl font-medium tracking-tight">Giới hạn của bản demo</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed text-ink-body">
          <li>Các bước của ngân hàng do chính bạn bấm ở vai nhân viên. Không có ai thật xử lý hồ sơ.</li>
          <li>Kịp không tính hạn xử lý chính thức nào. Mốc thời gian nhân viên thấy là ngưỡng nội bộ của demo.</li>
          <li>Hồ sơ chỉ khớp với hồ sơ khác trong cùng ngân hàng mô phỏng, không tra cứu dữ liệu bên ngoài.</li>
          <li>Kịp chưa được đánh giá về tuân thủ pháp lý và chưa có ngân hàng nào đồng ý tích hợp.</li>
        </ul>
      </section>

      <section aria-labelledby="dat-lai" className={`${card} mt-10 p-6`}>
        <h2 id="dat-lai" className="text-lg font-medium">Đặt lại demo</h2>
        <p className="mt-2 mb-4 leading-relaxed text-ink-body">Muốn thử lại từ đầu, hoặc cho người khác dùng máy này? Đặt lại để có phiên mới.</p>
        <ResetDemo />
      </section>
    </main>
  );
}
