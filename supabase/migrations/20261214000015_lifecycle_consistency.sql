-- PM review 2026-12-14.
-- 1. Đóng sớm (T9: trùng hồ sơ, khách rút, không đủ điều kiện) được phép cả sau bước liên ngân hàng (S6) và sau khi có phản hồi (S7).
--    Trước đây T9 chỉ mở từ S3, nên khách yêu cầu rút ở S6/S7 không có lối ra hợp lệ. Điều kiện của T9 trong transition_case giữ nguyên
--    (bắt buộc lý do; "khách rút" cần có sự kiện case.withdraw_requested).
insert into public.transition_defs (id, from_state, to_state, actor, audit_event) values
  ('T9', 'interbank_request_recorded', 'closed', 'bank_staff', 'case.closed_early'),
  ('T9', 'response_recorded',          'closed', 'bank_staff', 'case.closed_early')
on conflict (id, from_state) do nothing;

-- 2. Cố định search_path cho các hàm tiện ích còn lại (cảnh báo của Supabase advisor). Không đổi hành vi.
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in ('forbid_change', 'banned_phrase', 'normalize_indicator', 'case_indicators_normalize', 'has_card_number', 'case_events_item_list')
      and not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')
  loop
    execute format('alter function %s set search_path = public, pg_temp', r.fn);
  end loop;
end $$;

-- 3. Khách đã gọi tổng đài ngân hàng chưa, và mã tiếp nhận cuộc gọi nếu tổng đài cho (tuỳ chọn).
--    Nối cuộc gọi khẩn cấp với hồ sơ viết, để nhân viên biết khách đã báo qua điện thoại hay chưa.
--    Không giả định mọi ngân hàng đều cấp mã. Mã chỉ gồm chữ, số và vài dấu phân cách, tối đa 40 ký tự.
alter table public.cases
  add column if not exists bank_called text check (bank_called in ('yes', 'no')),
  add column if not exists bank_call_ref text check (bank_call_ref ~ '^[A-Za-z0-9 ._/-]{1,40}$');
