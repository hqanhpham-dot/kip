# Kịp

**Báo sớm, kể đủ, theo dõi rõ.** Kịp giúp người vừa bị lừa chuyển tiền ghi lại vụ việc có cấu trúc để ngân hàng của chính họ tiếp nhận, và giúp nhân viên ngân hàng xử lý hồ sơ theo Sổ tay VNBA 71/QĐ-HHNH.

> **Đây là bản demo cho portfolio.** Dữ liệu giả, ngân hàng hư cấu ("Ngân hàng A (mô phỏng)"). Không có ngân hàng thật nào tích hợp với Kịp. Kịp không phong toả được tài khoản, không giữ hay lấy lại tiền, và không bao giờ hỏi mật khẩu, PIN hay OTP.

## Trạng thái

| Phase | Nội dung | Trạng thái |
|---|---|---|
| 5 | Nền tảng kỹ thuật: khung app, lược đồ dữ liệu + RLS, máy trạng thái, câu cấm, CI | Đang làm, chưa deploy |
| 6 | Các luồng MVP theo hi-fi | Chưa bắt đầu |
| 7 | Kiểm thử (E2E, a11y, Lighthouse, người dùng) | Chưa bắt đầu |
| 8 | Deploy và case study | Chưa bắt đầu |

## Chạy trên máy

```bash
npm ci
cp .env.example .env.local   # điền khoá Supabase khi có dự án
npm run dev
```

## Kiểm tra

```bash
npm run lint && npm run typecheck
npm test            # logic thuần: máy trạng thái, câu cấm, ngày làm việc, Mẫu 01
npm run test:db     # cần Postgres 16, xem docs/testing.md
npm run build && npm run check:secrets
```

## Tài liệu

- [Kiến trúc](docs/architecture.md)
- [Cách test](docs/testing.md)
- [Quyết định kỹ thuật](docs/decisions/)
- [Deploy](docs/deploy.md)

## Ngăn xếp

Next.js 16 (App Router) + TypeScript, Tailwind CSS 4, Supabase (Postgres + RLS, Auth, Storage), Zod, Vitest, GitHub Actions, Vercel. Tất cả dùng gói miễn phí.
