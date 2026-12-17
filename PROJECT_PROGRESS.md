# Tiến độ Kịp (bản demo portfolio)

## Đã xong
- Ưu tiên 1: khẩu hiệu mới, nút khẩn cấp đúng hành động, thẻ "ai làm tiếp", bản tóm tắt hồ sơ, gợi ý "vì sao cần" ở form, dữ liệu mẫu, thanh đổi vai, hướng dẫn demo 3 phút.
- Chuẩn bị ra mắt: trang `/about` (trước là `/ve-ban-demo`) (làm gì / không làm, quyền riêng tư, giới hạn, đặt lại demo), footer, tiêu đề từng trang, ảnh chia sẻ `public/og.png`, icon, `robots.txt` chặn lập chỉ mục, header bảo mật, README đầy đủ, `.env.example` đủ biến.
- Hàng chờ nhân viên gọn còn 7 cột, không tràn ở 1280px.
- Kiểm tra: lint, typecheck, 77 unit, build, check:secrets, E2E 8/8 (390px và 1280px), không lỗi console trên 5 trang chính.

- PM review vòng 2 (2026-12-14, `docs/pm-review-2026-12-14.md`): yêu cầu rút và đính chính của khách vào hàng chờ; T9 mở từ S6, S7; hộp thoại hỏi thêm có lịch sử và gợi ý từ Mẫu 01; thẻ "nói gì khi gọi" và mã tiếp nhận cuộc gọi; nút "Tôi không có"; việc tiếp theo theo ngữ cảnh; sửa KPI đủ ngay lần đầu và thêm cột "đang ở bước này"; migration 015.
- Báo trưởng nhóm (2026-12-14, migration 016): nhân viên báo kèm lý do, hàng chờ có bộ lọc và xếp trước, chỉ trưởng nhóm ghi nhận đã xử lý; việc nội bộ (nhận hồ sơ, đổi ưu tiên, báo trưởng nhóm) không còn xoá cờ "khách đang chờ trả lời".
- Rà soát UX vai BA/PO (2026-12-14): trang khẩn cấp có thứ tự 3 việc và nút "Tôi đã gọi xong" (lưu trên máy, điền sẵn vào form); form khai báo tách thành 6 bước nhỏ ("Bạn và ngân hàng" riêng); bước xác minh email ghi rõ 3 việc thật kèm giờ gửi mã và hạn 10 phút; trang hồ sơ thay thanh tiến độ bằng các mốc có giờ lấy từ nhật ký; màn nhân viên: việc tiếp theo ngay sau mã hồ sơ, chi tiết chia Tổng quan, Đối chiếu, Chứng cứ, Xử lý; phần Xử lý tách Cập nhật trạng thái, Ghi nhận sự kiện, Nhắn khách; nhật ký ghi loại Trạng thái, Ghi nhận, Tin nhắn, Nội bộ.
- Giao diện chuyển sang tiếng Anh (2026-12-14, migration 017): mọi chữ khách và nhân viên thấy, dữ liệu mẫu của `start_demo`, thư mô phỏng, câu ghi nhật ký trong DB. Câu cấm giữ bản tiếng Việt và thêm bản tiếng Anh tương ứng ở cả TS và SQL. Tên văn bản pháp lý giữ nguyên kèm chú thích (Form 01 / Mẫu 01, Quyết định 71/QĐ-HHNH). Nhật ký cũ trên prod là chỉ thêm nên giữ nguyên tiếng Việt; phiên demo mới đều bằng tiếng Anh.

## Quyết định
- Đặt lại demo = thoát phiên ẩn danh và xoá nháp trên máy. Không cần migration. Dữ liệu phiên cũ bị xoá theo lịch 30 ngày.
- Giữ noindex: người thật vừa bị lừa không nên tìm thấy bản demo thay cho ngân hàng của họ.
- Giữ máy trạng thái 8 bước, không đổi.
- CSP đầy đủ, chỉ mở Supabase của dự án và Cloudflare Turnstile (`src/lib/csp.ts`), kèm HSTS và chặn nhúng khung.

## Còn lại
- Phỏng vấn người bị lừa và nhân viên tổng đài: mọi persona vẫn là giả thuyết.
- Backlog P1/P2 trong `docs/pm-review-2026-12-14.md` (khối lượng việc theo nhân viên, nhánh "ngân hàng nhận không phản hồi", KPI bằng SQL view, ngày làm việc theo lịch nghỉ chính thức, thông báo cho khách).
- SEO của Lighthouse thấp có chủ ý: trang chặn lập chỉ mục.

## Kiểm tra gần nhất (2026-12-14)
- Unit 133, DB 75, E2E 14 (390px và 1280px), axe 0 lỗi trên 10 trang (sau khi chuyển tiếng Anh).
- Lighthouse cục bộ (mô phỏng điện thoại): accessibility 100 trên mọi trang đo; performance 79 đến 94.
- Màn nhân viên trên điện thoại có ô đổi vai; trang khai báo giữ chỗ khi tải để chân trang không nhảy.

## Case study
Bản tiếng Anh cho portfolio nằm ngoài repo (Claude Docs), dùng nội dung của file này và `docs/pm-review-2026-12-14.md`.

## 2026-12-14: đường dẫn tiếng Anh và đợt UI/UX
- Đường dẫn đổi sang tiếng Anh: /urgent, /report (?sample=1), /case/[id], /case/[id]/summary, /reopen, /inbox, /staff, /staff/[id], /staff/metrics, /staff/settings, /about. Link cũ tiếng Việt chuyển hướng vĩnh viễn (next.config.ts).
- Tên hiển thị "Kip" (không dấu) trong giao diện, email mô phỏng và ảnh chia sẻ (og.png vẽ lại bằng tiếng Anh).
- Migration 018: thông báo lỗi nhật ký chỉ thêm, nhãn mốc Form 01, dữ liệu mẫu của phiên cũ, tên "Kip" trong hàm DB.
- UI: thẻ trắng viền mảnh (khối màu chỉ dành cho thông báo), nút phụ có viền, nút "quiet" cho việc phụ, trạng thái tải có vòng quay, hộp lỗi có hướng dẫn, hiệu ứng hiện nhẹ (tắt khi giảm chuyển động). Trang chủ có ô xem trước trang hồ sơ. Hàng chờ nhân viên: giới thiệu một dòng, cách sắp xếp và chú thích nhãn thu gọn. Hồ sơ nhân viên: lời khách lên đầu, nút phụ trách/ưu tiên/báo trưởng nhóm gọn.

## 2026-12-16: tách hướng dẫn thật và demo (góp ý từ trang chủ)
- Rà soát chỉ đọc trước khi sửa: main = prod = c61c09d, prod 18/18 migration trong `_kip_migrations`; lịch sử của Supabase CLI chỉ ghi 001 đến 011 nên không dùng `supabase db push` trên prod (ghi ở `docs/deploy.md`).
- Banner hai lớp theo trang. Trang chủ viết lại: gọi ngân hàng trước, 30 phút đầu, tổng đài chính thức, Kip giúp gì sau cuộc gọi, demo có nhãn riêng, phần "cho ngân hàng" ghi rõ là giả định, người làm và liên hệ ở chân trang và `/about`.
- `/urgent`: danh sách tổng đài 10 ngân hàng (kèm nguồn, ngày kiểm 16/12/2026), việc khi lộ OTP hoặc cài app lạ, bước báo công an. Trang mới `/after`.
- `/about`: thêm "ai xem được" và "có chia sẻ với ngân hàng hay công an không", phần người làm.
- Migration 019 `record_self_action`: khách tự ghi việc đã làm lên dòng thời gian.
- Giữ giao diện tiếng Anh (quyết định của chủ dự án ngày 16/12/2026).
- Kiểm tra: lint, typecheck, unit 143, DB 78, build, check:secrets, E2E 14 (390px và 1280px).

## 2026-12-16: giao diện song ngữ tiếng Việt và tiếng Anh
- Mọi trang nằm dưới `src/app/[lang]/` (vi, en). `src/proxy.ts` giữ nguyên đường dẫn cũ và chọn ngôn ngữ theo thứ tự: `?lang=`, cookie `kip_lang`, Accept-Language (vi* ra tiếng Việt, còn lại tiếng Anh). Chuyển hướng 301 cũ vẫn chạy.
- Nút VI | EN trong thanh demo. Chuỗi viết theo cặp `t("English", "Tiếng Việt")` (`src/lib/i18n.ts`, `src/components/lang-provider.tsx`); hàm miền nhận `lang`, mặc định "en".
- Bản tiếng Việt theo bộ copy của chủ dự án: xưng "bạn", câu ngắn, việc cần làm đứng trước; thuật ngữ thống nhất (Vụ việc, Bản tóm tắt vụ việc, Mốc, Mã tham chiếu cuộc gọi, Bằng chứng, Ngân hàng nhận tiền, Ngân hàng chuyển tiền, Lừa đảo chiếm đoạt tiền lần hai, Mẫu 01).
- Câu gửi khách ghi theo ngôn ngữ lúc thao tác; đều qua bộ lọc câu cấm SQL. Chưa dịch (nằm trong DB): dữ liệu mẫu của `start_demo`, thư mô phỏng, nhãn của `deadline_rules`, nhật ký cũ trên prod.
- Không đổi DB, không có migration mới.
- Kiểm tra: lint, typecheck, unit 146, build, E2E 18 (thêm `e2e/vietnamese.e2e.ts`), quét 11 trang tiếng Việt ở 320 đến 1280px không tràn ngang.
