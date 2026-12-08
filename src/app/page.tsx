import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { MyCases } from "@/components/my-cases";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-10">
      <p className="text-sm font-medium text-primary-ink">Kịp</p>
      <h1 className="mt-2 text-3xl font-semibold leading-tight">Báo kịp, giữ kịp.</h1>
      <p className="mt-4 leading-relaxed text-ink-body">
        Kịp giúp người vừa bị lừa chuyển tiền ghi lại vụ việc theo đúng các mục ngân hàng cần, để ngân hàng của chính họ tiếp nhận.
        Kịp không phải ngân hàng hay công an, không phong toả được tài khoản, và không bao giờ hỏi mật khẩu hay mã OTP.
      </p>
      <ButtonLink href="/khan" className="mt-8 min-h-14 w-full text-lg">Tôi nghĩ mình vừa bị lừa</ButtonLink>
      <MyCases />
      <section className="mt-10 border-t border-line pt-5 text-sm leading-relaxed text-ink-body">
        <h2 className="font-semibold text-ink">Cách xem bản demo</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Khai một hồ sơ ở vai khách. Dùng thông tin giả.</li>
          <li>Lấy mã xác minh trong <Link href="/hop-thu" className="font-medium text-primary-ink underline">hộp thư mô phỏng</Link>.</li>
          <li>Chuyển sang <Link href="/nhan-vien" className="font-medium text-primary-ink underline">vai nhân viên Ngân hàng A (mô phỏng)</Link> để tiếp nhận hồ sơ.</li>
        </ol>
        <p className="mt-3 text-ink-muted">Mỗi trình duyệt có một ngân hàng mô phỏng riêng với vài hồ sơ mẫu. Không ai khác thấy dữ liệu bạn nhập.</p>
      </section>
    </main>
  );
}
