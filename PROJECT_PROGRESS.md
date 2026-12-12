# Tiến độ Kịp (bản demo portfolio)

## Đã xong
- Ưu tiên 1: khẩu hiệu mới, nút khẩn cấp đúng hành động, thẻ "ai làm tiếp", bản tóm tắt hồ sơ, gợi ý "vì sao cần" ở form, dữ liệu mẫu, thanh đổi vai, hướng dẫn demo 3 phút.
- Chuẩn bị ra mắt: trang `/ve-ban-demo` (làm gì / không làm, quyền riêng tư, giới hạn, đặt lại demo), footer, tiêu đề từng trang, ảnh chia sẻ `public/og.png`, icon, `robots.txt` chặn lập chỉ mục, header bảo mật, README đầy đủ, `.env.example` đủ biến.
- Hàng chờ nhân viên gọn còn 7 cột, không tràn ở 1280px.
- Kiểm tra: lint, typecheck, 77 unit, build, check:secrets, E2E 8/8 (390px và 1280px), không lỗi console trên 5 trang chính.

## Quyết định
- Đặt lại demo = thoát phiên ẩn danh và xoá nháp trên máy. Không cần migration. Dữ liệu phiên cũ bị xoá theo lịch 30 ngày.
- Giữ noindex: người thật vừa bị lừa không nên tìm thấy bản demo thay cho ngân hàng của họ.
- Giữ máy trạng thái 8 bước, không đổi.
- Không đặt CSP đầy đủ (Turnstile, Supabase cần miền ngoài); chỉ chặn nhúng khung.

## Còn lại
- Đẩy nhánh `product-p1` lên GitHub, CI xanh, merge (cần người duyệt).
- Kiểm tra trên bản chạy thật sau khi merge (cần máy của người dùng vì container không vào được vercel.app).
- 4 số cuối tài khoản người gửi vẫn bắt buộc; muốn cho "Chưa biết" cần migration thêm.
- Chưa chạy Lighthouse / axe tự động.

## Việc tiếp theo
Đẩy nhánh, mở PR, chờ CI.
