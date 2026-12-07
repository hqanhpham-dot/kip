import Link from "next/link";

// Trang chủ tạm của Phase 5. Luồng thật (hướng dẫn khẩn, khai báo, hồ sơ) làm ở Phase 6.
export default function Home() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-10">
      <p className="text-sm font-medium text-primary-ink">Kịp</p>
      <h1 className="mt-2 text-3xl font-semibold leading-tight">Báo kịp, giữ kịp.</h1>
      <p className="mt-4 text-ink-body leading-relaxed">
        Kịp giúp người vừa bị lừa chuyển tiền ghi lại vụ việc có cấu trúc để ngân hàng của chính họ tiếp nhận.
        Kịp không phải ngân hàng hay công an, không phong toả được tài khoản, và không bao giờ hỏi mật khẩu hay mã OTP.
      </p>
      <Link href="/khan"
        className="mt-8 flex min-h-14 w-full items-center justify-center rounded-lg bg-primary px-5 text-lg font-semibold text-on-primary hover:bg-primary-hover">
        Tôi nghĩ mình vừa bị lừa
      </Link>
      <p className="mt-6 text-sm text-ink-muted">Bản demo portfolio. Mọi dữ liệu và ngân hàng đều là mô phỏng.</p>
    </main>
  );
}
