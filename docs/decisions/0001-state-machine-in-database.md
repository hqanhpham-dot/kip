# 0001. Máy trạng thái thực thi trong cơ sở dữ liệu

**Bối cảnh.** PRD yêu cầu mọi chuyển trạng thái không có trong bảng bị server từ chối, và mỗi chuyển tạo một dòng nhật ký không sửa được. Nếu chỉ kiểm tra trong code Next.js, một lỗi ở route hoặc một lời gọi thẳng tới API Supabase có thể bỏ qua.

**Quyết định.** Hàm Postgres `transition_case` (security definer) là đường duy nhất đổi `cases.state`. RLS không cho khách hay nhân viên `update` cột trạng thái. Bảng `transition_defs` là dữ liệu, được đối chiếu với `src/domain/case-state.ts` bằng test.

**Hệ quả.** Logic nằm ở hai nơi, nên có test đối chiếu. Đổi luồng nghiệp vụ cần một migration mới.
