# Tiến độ Kịp (bản demo portfolio)

## Đã xong
- Ưu tiên 1: khẩu hiệu mới, nút khẩn cấp đúng hành động, thẻ "ai làm tiếp", bản tóm tắt hồ sơ, gợi ý "vì sao cần" ở form, dữ liệu mẫu, thanh đổi vai, hướng dẫn demo 3 phút.
- Chuẩn bị ra mắt: trang `/ve-ban-demo` (làm gì / không làm, quyền riêng tư, giới hạn, đặt lại demo), footer, tiêu đề từng trang, ảnh chia sẻ `public/og.png`, icon, `robots.txt` chặn lập chỉ mục, header bảo mật, README đầy đủ, `.env.example` đủ biến.
- Hàng chờ nhân viên gọn còn 7 cột, không tràn ở 1280px.
- Kiểm tra: lint, typecheck, 77 unit, build, check:secrets, E2E 8/8 (390px và 1280px), không lỗi console trên 5 trang chính.

- PM review vòng 2 (2026-12-14, `docs/pm-review-2026-12-14.md`): yêu cầu rút và đính chính của khách vào hàng chờ; T9 mở từ S6, S7; hộp thoại hỏi thêm có lịch sử và gợi ý từ Mẫu 01; thẻ "nói gì khi gọi" và mã tiếp nhận cuộc gọi; nút "Tôi không có"; việc tiếp theo theo ngữ cảnh; sửa KPI đủ ngay lần đầu và thêm cột "đang ở bước này"; migration 015.
- Báo trưởng nhóm (2026-12-14, migration 016): nhân viên báo kèm lý do, hàng chờ có bộ lọc và xếp trước, chỉ trưởng nhóm ghi nhận đã xử lý; việc nội bộ (nhận hồ sơ, đổi ưu tiên, báo trưởng nhóm) không còn xoá cờ "khách đang chờ trả lời".

## Quyết định
- Đặt lại demo = thoát phiên ẩn danh và xoá nháp trên máy. Không cần migration. Dữ liệu phiên cũ bị xoá theo lịch 30 ngày.
- Giữ noindex: người thật vừa bị lừa không nên tìm thấy bản demo thay cho ngân hàng của họ.
- Giữ máy trạng thái 8 bước, không đổi.
- Không đặt CSP đầy đủ (Turnstile, Supabase cần miền ngoài); chỉ chặn nhúng khung.

## Còn lại
- Phỏng vấn người bị lừa và nhân viên tổng đài: mọi persona vẫn là giả thuyết.
- Backlog P1/P2 trong `docs/pm-review-2026-12-14.md` (khối lượng việc theo nhân viên, nhánh "ngân hàng nhận không phản hồi", KPI bằng SQL view, ngày làm việc theo lịch nghỉ chính thức, thông báo cho khách).
- SEO của Lighthouse thấp có chủ ý: trang chặn lập chỉ mục.

## Kiểm tra gần nhất (2026-12-14)
- Unit 124, DB 75, E2E 12 (390px và 1280px), axe 0 lỗi trên 10 trang.
- Lighthouse cục bộ (mô phỏng điện thoại): accessibility 100 trên mọi trang đo; performance 79 đến 94.
- Màn nhân viên trên điện thoại có ô đổi vai; trang khai báo giữ chỗ khi tải để chân trang không nhảy.

## Case study
Bản tiếng Anh cho portfolio nằm ngoài repo (Claude Docs), dùng nội dung của file này và `docs/pm-review-2026-12-14.md`.
