-- Giai đoạn 0 (audit 2026-12-09): vá tách dữ liệu giữa các người xem demo.
-- 1) Khách chỉ được tạo/sửa nháp vào ngân hàng của chính mình (sandbox của mình) hoặc ngân hàng dùng chung
--    (owner_user_id null), và không được tự gắn cờ is_sample hay tự điền contact_email.
-- 2) Bảng banks: bỏ quyền đọc của anon; ẩn owner_user_id; sandbox chỉ chủ sandbox, nhân viên ngân hàng đó,
--    hoặc khách có hồ sơ ở ngân hàng đó mới thấy.
-- 3) Mã xác minh email tạo bằng gen_random_bytes thay cho random().

-- Hàm hỗ trợ chạy với quyền chủ sở hữu, vì owner_user_id không còn đọc được từ phía người dùng.
create or replace function public.can_file_to_bank(p_bank text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.banks b where b.id = p_bank
                 and (b.owner_user_id is null or b.owner_user_id = auth.uid()));
$$;
revoke all on function public.can_file_to_bank(text) from public, anon;
grant execute on function public.can_file_to_bank(text) to authenticated;

create or replace function public.can_see_bank(p_bank text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.banks b where b.id = p_bank
                 and (b.owner_user_id is null or b.owner_user_id = auth.uid()))
      or public.is_staff_of(p_bank)
      or exists (select 1 from public.cases c where c.bank_id = p_bank and c.customer_user_id = auth.uid());
$$;
revoke all on function public.can_see_bank(text) from public, anon;
grant execute on function public.can_see_bank(text) to authenticated;

drop policy cases_insert_draft on public.cases;
create policy cases_insert_draft on public.cases for insert to authenticated
  with check (customer_user_id = auth.uid() and state = 'draft' and submit_key is null and previous_state is null
              and owner_contacted = false and is_sample = false and contact_email is null
              and public.can_file_to_bank(bank_id));

drop policy cases_update_draft on public.cases;
create policy cases_update_draft on public.cases for update to authenticated
  using (customer_user_id = auth.uid() and state = 'draft')
  with check (customer_user_id = auth.uid() and state = 'draft' and submit_key is null and owner_contacted = false
              and is_sample = false and contact_email is null
              and public.can_file_to_bank(bank_id));

drop policy banks_read on public.banks;
create policy banks_read on public.banks for select to authenticated
  using (public.can_see_bank(id));
revoke select on public.banks from anon, authenticated;
grant select (id, name, is_simulated) on public.banks to authenticated;

create or replace function public.request_email_code(p_email text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v_code text; v public.contact_verifications%rowtype;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(p_email) > 254 then raise exception 'invalid_email'; end if;
  select * into v from public.contact_verifications where user_id = auth.uid() for update;
  if found and v.requests_window_start > now() - interval '1 hour' and v.requests_in_window >= 5 then
    raise exception 'too_many_requests' using errcode = 'P0001';
  end if;
  v_code := lpad(((('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000))::text, 6, '0');
  insert into public.contact_verifications (user_id, email, code_hash, expires_at, attempts, requests_window_start, requests_in_window, verified_at)
  values (auth.uid(), lower(p_email), crypt(v_code, gen_salt('bf')), now() + interval '10 minutes', 0, now(), 1, null)
  on conflict (user_id) do update set
    email = excluded.email, code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, verified_at = null,
    requests_window_start = case when contact_verifications.requests_window_start > now() - interval '1 hour'
                                 then contact_verifications.requests_window_start else now() end,
    requests_in_window = case when contact_verifications.requests_window_start > now() - interval '1 hour'
                              then contact_verifications.requests_in_window + 1 else 1 end;
  insert into public.demo_mailbox (user_id, to_email, subject, body) values (auth.uid(), lower(p_email),
    '[Bản mô phỏng] Mã xác minh email Kịp',
    'Mã xác minh của bạn là ' || v_code || '. Mã hết hạn sau 10 phút. Đừng đọc mã này cho bất kỳ ai, kể cả người tự xưng là nhân viên ngân hàng hay Kịp. '
    || 'Mã này chỉ xác minh email liên hệ, không xác minh danh tính hay chủ tài khoản.');
end $$;
