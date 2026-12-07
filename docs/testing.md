# Cách test

## Logic thuần (`npm test`)

Không cần dịch vụ ngoài. Bao gồm: mọi tổ hợp chuyển trạng thái (cho phép và bị từ chối), câu cấm, chuỗi giống OTP, ngày làm việc với lịch nghỉ **giả lập** (không phải lịch thật), đối chiếu trường Mẫu 01.

## Cơ sở dữ liệu (`npm run test:db`)

Chạy migration lên một Postgres 16 thường, cùng file giả lập tối thiểu của Supabase (`supabase/tests/supabase-shim.sql`: role `anon`/`authenticated`, `auth.uid()`, `auth.jwt()`). Mỗi truy vấn chạy dưới vai trò người dùng giống PostgREST.

Kiểm tra: truy cập chéo giữa khách A/B, nhân viên hai ngân hàng, hỗ trợ kỹ thuật; khách không tự đổi trạng thái hay ghi nhật ký; luồng T1→T8; gửi hai lần; câu cấm ở server; nhật ký không sửa được; giới hạn chứng cứ; quyền sửa cấu hình mốc.

Trên máy:

```bash
# Postgres 16 nghe ở cổng 54329, user postgres không mật khẩu (hoặc đặt KIP_PG_ADMIN_URL)
npm run test:db
```

Trong CI, Postgres chạy như service container.

Đã thử "đột biến": nới chính sách đọc `cases` thành `using (true)` thì 4 test truy cập chéo thất bại như mong đợi.

## Chưa có (Phase 7)

E2E bằng Playwright ở 360px và 1280px, axe, kiểm tra tay bàn phím và trình đọc màn hình, Lighthouse.
