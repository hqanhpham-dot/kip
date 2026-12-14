-- 1. 4 số cuối tài khoản chuyển không bắt buộc. Ngân hàng của khách tra được tài khoản từ hồ sơ khách hàng
--    (Kịp vốn coi mục này là "cần tra cứu nội bộ"), nên không chặn người đang hoảng không nhớ số.
--    Ràng buộc định dạng vẫn giữ khi có giá trị.
alter table public.case_transactions alter column sender_account_last4 drop not null;

-- 2. Index theo hồ sơ cho các bảng con. Trang nhân viên tải dữ liệu theo danh sách hồ sơ,
--    và các policy RLS (owns_case, staff_can_see_case) lọc theo case_id.
create index if not exists case_events_case on public.case_events (case_id, id);
create index if not exists case_transactions_case on public.case_transactions (case_id);
create index if not exists evidence_case on public.evidence (case_id);
create index if not exists case_indicators_case on public.case_indicators (case_id);
create index if not exists case_notes_case on public.case_notes (case_id);
create index if not exists cases_customer on public.cases (customer_user_id);
