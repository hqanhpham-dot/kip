# Kiến trúc Kịp (Phase 5)

## Nguyên tắc

1. **Không trạng thái nào nói nhiều hơn sự thật đã được xác nhận.** Trạng thái hồ sơ chỉ đổi khi một người chịu trách nhiệm thực hiện hành động. Không có chuyển tự động theo thời gian.
2. **Phân quyền ở tầng dữ liệu.** Mọi quyền được thực thi bằng Row Level Security, không chỉ ẩn trên giao diện.
3. **Mô phỏng phải rõ ràng.** Banner mô phỏng trên mọi trang; bước liên ngân hàng gắn nhãn "ghi nhận thủ công"; bảng `banks` chỉ chấp nhận ngân hàng mô phỏng (`is_simulated` luôn true).
4. **Không viết cứng quy tắc nghiệp vụ.** Mốc T+1, T+3 nằm trong bảng `deadline_rules` có nguồn, phiên bản và trạng thái xác nhận.

## Thành phần

```
Trình duyệt (khách: mobile, nhân viên: desktop)
   │  khoá publishable (công khai), phiên người dùng
   ▼
Next.js trên Vercel ── server-only: khoá bí mật cho job hệ thống
   │
   ▼
Supabase
   ├─ Postgres: bảng + RLS + hàm transition_case / record_case_event
   ├─ Auth: phiên ẩn danh (cần bật Anonymous sign-ins trong Supabase)
   ├─ Hộp thư mô phỏng: mã 6 số xác minh email liên hệ nằm trong bảng demo_mailbox, không gửi email thật
   └─ Storage: bucket riêng tư `evidence`, link ký 10 phút
```

## Máy trạng thái

Định nghĩa ở hai nơi, có test đối chiếu (`supabase/tests/parity.test.ts`):

- `src/domain/case-state.ts`: dùng cho giao diện và test nhanh.
- Bảng `transition_defs` + hàm `transition_case`: **nguồn quyết định**. Khách và nhân viên không thể `update` cột `state` trực tiếp; chỉ hàm này đổi trạng thái, kiểm tra vai trò, điều kiện riêng từng chuyển (T1 cần cam kết và tài khoản nhận hoặc biên lai; T2 khai hộ cần đã liên hệ chủ tài khoản; T3/T9 cần lý do...), chặn câu cấm, rồi ghi một dòng nhật ký.

| Trạng thái | Mã |
|---|---|
| S1 Nháp | `draft` |
| S2 Đã gửi lên Kịp | `submitted_to_kip` |
| S3 Ngân hàng đã tiếp nhận | `accepted_by_bank` |
| S4 Cần bổ sung | `info_requested` |
| S5 Ngân hàng từ chối tiếp nhận | `declined_by_bank` |
| S6 Đã ghi nhận bước gửi yêu cầu hỗ trợ | `interbank_request_recorded` |
| S7 Đã ghi nhận phản hồi | `response_recorded` |
| S8 Đã đóng | `closed` |

Gửi hai lần với cùng khoá gửi (`submit_key`) chỉ tạo một hồ sơ và một sự kiện.

## Bản demo (Phase 6)

- Mỗi trình duyệt có một phiên ẩn danh. `start_demo()` tạo một ngân hàng mô phỏng riêng ("Ngân hàng A (mô phỏng)") cho phiên đó, kèm 5 hồ sơ mẫu, và cho phiên đó vai nhân viên của ngân hàng ấy. Người xem đóng cả hai vai, nhưng không ai thấy dữ liệu của người khác (có test).
- Vì một người giữ hai vai, `transition_case` và `record_case_event` nhận tham số `p_as` ('customer' | 'staff'); server vẫn kiểm tra người gọi thật sự giữ vai đó.
- Xác minh email: `request_email_code` lưu hash mã (bcrypt), hết hạn 10 phút, khoá sau 5 lần sai, tối đa 5 lần xin mã mỗi giờ; mã được "gửi" vào `demo_mailbox`. Đây là xác minh email liên hệ, không phải danh tính.

## Nhật ký

`case_events` chỉ thêm. Trigger chặn `update` và `delete` kể cả với quyền quản trị. Đính chính là một sự kiện mới (`case.correction`), không sửa dòng cũ.

## Dữ liệu nhạy cảm

- Không có cột nào cho mật khẩu, PIN, OTP, CCCD, số thẻ đầy đủ hay ảnh khuôn mặt.
- Tài khoản chuyển chỉ lưu 4 số cuối.
- Ô mô tả cảnh báo khi có chuỗi trông giống OTP (`src/domain/sensitive-input.ts`).
- Hỗ trợ kỹ thuật chỉ đọc `tech_log` (không chứa nội dung hồ sơ).

## Điều chưa xác nhận / chưa làm

- Mốc T+1/T+3: **chờ xác nhận nghiệp vụ**. Giao diện chỉ được gọi là "mốc tham khảo theo Sổ tay 71". Khi ngày T là ngày nghỉ, code tạm tính từ ngày làm việc kế tiếp; đây là giả định.
- Lịch nghỉ lễ: bảng `holidays` để trống cho tới khi có nguồn chính thức.
- Quyền Storage (`20261207000002_storage.sql`) chỉ chạy trên Supabase; chưa được test cho tới khi có dự án Supabase.
- PRD ghi xác minh bằng liên kết email; theo review Phase 4, app dùng mã 6 số (Supabase hỗ trợ cả hai).
- Chưa deploy. Cần tài khoản GitHub, Vercel và Supabase của chủ dự án.
