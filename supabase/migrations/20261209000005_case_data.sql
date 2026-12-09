-- Giai đoạn A (kế hoạch 2026-12-09): dữ liệu vụ việc và việc của nhân viên.
-- Chỉ thêm, không xoá cột cũ. Mọi thay đổi trạng thái vẫn đi qua transition_case.

-- ───────────── Giao dịch: kênh chuyển tiền ─────────────
alter table public.case_transactions
  add column channel text not null default 'bank_transfer'
    check (channel in ('bank_transfer', 'ewallet', 'card', 'other'));

-- ───────────── Dấu hiệu lừa đảo (do khách khai, chưa ai xác minh) ─────────────
create table public.case_indicators (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  kind text not null check (kind in ('phone', 'url', 'social', 'ewallet', 'other')),
  value_display text not null check (char_length(value_display) between 2 and 200),
  value_normalized text not null,
  created_at timestamptz not null default now()
);
create index case_indicators_norm on public.case_indicators (kind, value_normalized);

-- Chuẩn hoá để đối chiếu sau này: số điện thoại về dạng 84xxxxxxxxx, link về tên miền.
create or replace function public.normalize_indicator(p_kind text, p_value text)
returns text language plpgsql immutable as $$
declare v text := lower(btrim(p_value));
begin
  if p_kind = 'phone' then
    v := regexp_replace(v, '\D', '', 'g');
    if v like '0%' then v := '84' || substr(v, 2); end if;
    return v;
  elsif p_kind = 'url' then
    v := regexp_replace(v, '^[a-z]+://', '');
    v := regexp_replace(v, '^www\.', '');
    return split_part(split_part(split_part(v, '/', 1), '?', 1), ':', 1);
  end if;
  return regexp_replace(v, '\s+', ' ', 'g');
end $$;

create or replace function public.case_indicators_normalize()
returns trigger language plpgsql as $$
begin
  new.value_normalized := public.normalize_indicator(new.kind, new.value_display);
  return new;
end $$;
create trigger case_indicators_normalize before insert or update on public.case_indicators
  for each row execute function public.case_indicators_normalize();

alter table public.case_indicators enable row level security;
create policy indicators_read on public.case_indicators for select to authenticated
  using (public.owns_case(case_id) or public.staff_can_see_case(case_id));
create policy indicators_write_draft on public.case_indicators for all to authenticated
  using (public.owns_case(case_id) and exists (select 1 from public.cases c where c.id = case_id and c.state = 'draft'))
  with check (public.owns_case(case_id) and exists (select 1 from public.cases c where c.id = case_id and c.state = 'draft'));
grant select, insert, update, delete on public.case_indicators to authenticated;

-- ───────────── Bằng chứng: loại, giao dịch liên quan, trạng thái xem xét ─────────────
alter table public.evidence
  add column kind text not null default 'other'
    check (kind in ('transaction_screenshot', 'receipt', 'statement', 'chat', 'other')),
  add column transaction_id uuid references public.case_transactions (id) on delete set null,
  add column review_status text not null default 'unreviewed'
    check (review_status in ('unreviewed', 'usable', 'unclear', 'not_relevant')),
  add column reviewed_by uuid,
  add column reviewed_at timestamptz;

-- Khách không tự đặt trạng thái xem xét.
drop policy evidence_insert on public.evidence;
create policy evidence_insert on public.evidence for insert to authenticated
  with check (uploaded_by = auth.uid() and public.owns_case(case_id) and public.is_verified_customer()
              and review_status = 'unreviewed' and reviewed_by is null and reviewed_at is null
              and exists (select 1 from public.cases c where c.id = case_id and c.state <> 'closed'));

-- Nhân viên xem xét bằng chứng; ghi nhật ký (khách không thấy sự kiện này).
create or replace function public.review_evidence(p_evidence uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare e public.evidence%rowtype;
begin
  select * into e from public.evidence where id = p_evidence for update;
  if not found then raise exception 'evidence_not_found' using errcode = 'P0002'; end if;
  if not public.staff_can_see_case(e.case_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_status not in ('unreviewed', 'usable', 'unclear', 'not_relevant') then raise exception 'invalid_status'; end if;
  update public.evidence set review_status = p_status, reviewed_by = auth.uid(), reviewed_at = now() where id = e.id;
  insert into public.case_events (case_id, event, actor_kind, actor_user_id, visible_to_customer, payload)
  values (e.case_id, 'evidence.reviewed', 'bank_staff', auth.uid(), false,
          jsonb_build_object('evidence_id', e.id, 'status', p_status));
end $$;

-- Khách xoá tệp tải nhầm: chỉ khi ngân hàng chưa tiếp nhận và chưa ai xem tệp.
-- Ứng dụng xoá dòng này trước, rồi mới xoá tệp trong kho (chính sách kho cho phép khi dòng đã mất).
create or replace function public.delete_own_evidence(p_evidence uuid)
returns text language plpgsql security definer set search_path = public as $$
declare e public.evidence%rowtype; s public.case_state;
begin
  select * into e from public.evidence where id = p_evidence for update;
  if not found then raise exception 'evidence_not_found' using errcode = 'P0002'; end if;
  if not public.owns_case(e.case_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  select state into s from public.cases where id = e.case_id;
  if s <> 'submitted_to_kip' or e.review_status <> 'unreviewed' then raise exception 'evidence_locked' using errcode = 'P0001'; end if;
  delete from public.evidence where id = e.id;
  insert into public.case_events (case_id, event, actor_kind, actor_user_id, customer_text, payload)
  values (e.case_id, 'evidence.deleted_by_customer', 'customer', auth.uid(), 'Bạn đã xoá một tệp bằng chứng.',
          jsonb_build_object('storage_path', e.storage_path));
  return e.storage_path;
end $$;

-- ───────────── Nhân viên: phụ trách, ưu tiên, ghi chú nội bộ, kết quả ─────────────
alter table public.cases
  add column assigned_to uuid references auth.users (id) on delete set null,
  add column priority text not null default 'normal' check (priority in ('normal', 'high', 'urgent')),
  add column outcome_code text check (outcome_code in
    ('refunded_full', 'refunded_partial', 'not_refunded', 'withdrawn', 'duplicate', 'out_of_scope', 'referred_police')),
  add column outcome_refunded_vnd bigint check (outcome_refunded_vnd > 0);
create index cases_bank_state on public.cases (bank_id, state);
create index cases_bank_assignee on public.cases (bank_id, assigned_to);

-- Khách không tự đặt các cột của nhân viên.
drop policy cases_insert_draft on public.cases;
create policy cases_insert_draft on public.cases for insert to authenticated
  with check (customer_user_id = auth.uid() and state = 'draft' and submit_key is null and previous_state is null
              and owner_contacted = false and is_sample = false and contact_email is null
              and assigned_to is null and priority = 'normal'
              and outcome_code is null and outcome_refunded_vnd is null
              and public.can_file_to_bank(bank_id));
drop policy cases_update_draft on public.cases;
create policy cases_update_draft on public.cases for update to authenticated
  using (customer_user_id = auth.uid() and state = 'draft')
  with check (customer_user_id = auth.uid() and state = 'draft' and submit_key is null and owner_contacted = false
              and is_sample = false and contact_email is null
              and assigned_to is null and priority = 'normal'
              and outcome_code is null and outcome_refunded_vnd is null
              and public.can_file_to_bank(bank_id));

create or replace function public.assign_case(p_case uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare c public.cases%rowtype;
begin
  select * into c from public.cases where id = p_case for update;
  if not found then raise exception 'case_not_found' using errcode = 'P0002'; end if;
  if c.state = 'draft' or not public.is_staff_of(c.bank_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user is not null and not exists (select 1 from public.staff_members s where s.user_id = p_user and s.bank_id = c.bank_id) then
    raise exception 'assignee_not_staff' using errcode = 'P0001';
  end if;
  -- Nhân viên tự nhận hoặc trả hồ sơ; giao cho người khác cần trưởng nhóm.
  if p_user is distinct from auth.uid() and p_user is not null and not public.is_lead_of(c.bank_id) then
    raise exception 'lead_required' using errcode = '42501';
  end if;
  update public.cases set assigned_to = p_user where id = c.id;
  insert into public.case_events (case_id, event, actor_kind, actor_user_id, visible_to_customer, payload)
  values (c.id, 'case.assigned', 'bank_staff', auth.uid(), false, jsonb_build_object('assigned_to', p_user));
end $$;

create or replace function public.set_case_priority(p_case uuid, p_priority text, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare c public.cases%rowtype;
begin
  select * into c from public.cases where id = p_case for update;
  if not found then raise exception 'case_not_found' using errcode = 'P0002'; end if;
  if c.state = 'draft' or not public.is_staff_of(c.bank_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_priority not in ('normal', 'high', 'urgent') then raise exception 'invalid_priority'; end if;
  if p_priority <> 'normal' and char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'priority_reason_required' using errcode = 'P0001';
  end if;
  if char_length(coalesce(p_reason, '')) > 300 then raise exception 'priority_reason_too_long' using errcode = 'P0001'; end if;
  -- Lý do chỉ nằm trong sự kiện ẩn (khách không đọc được), không nằm trong bảng cases mà khách đọc.
  update public.cases set priority = p_priority where id = c.id;
  insert into public.case_events (case_id, event, actor_kind, actor_user_id, visible_to_customer, payload)
  values (c.id, 'case.priority_set', 'bank_staff', auth.uid(), false,
          jsonb_build_object('priority', p_priority, 'reason', nullif(btrim(coalesce(p_reason, '')), '')));
end $$;

-- Ghi chú nội bộ: chỉ nhân viên ngân hàng của hồ sơ đọc và thêm. Không sửa, không xoá.
create table public.case_notes (
  id bigint generated always as identity primary key,
  case_id uuid not null references public.cases (id) on delete cascade,
  author_user_id uuid not null default auth.uid(),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
alter table public.case_notes enable row level security;
create policy notes_staff_read on public.case_notes for select to authenticated using (public.staff_can_see_case(case_id));
create policy notes_staff_insert on public.case_notes for insert to authenticated
  with check (author_user_id = auth.uid() and public.staff_can_see_case(case_id));
grant select, insert on public.case_notes to authenticated;

-- Kết quả bắt buộc khi đóng (T8, T9) và tự đặt khi khách rút (T10).
-- Chạy trong cùng giao dịch với transition_case: lỗi ở đây huỷ cả bước chuyển.
create or replace function public.case_events_outcome()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_code text; v_amount bigint; v_due text;
begin
  if new.event in ('case.closed', 'case.closed_early') then
    v_code := new.payload ->> 'outcome';
    if v_code is null or v_code not in
       ('refunded_full', 'refunded_partial', 'not_refunded', 'withdrawn', 'duplicate', 'out_of_scope', 'referred_police') then
      raise exception 'outcome_required' using errcode = 'P0001';
    end if;
    if v_code in ('refunded_full', 'refunded_partial') then
      v_amount := nullif(new.payload ->> 'refunded_vnd', '')::bigint;
      if v_amount is null or v_amount <= 0 then raise exception 'refunded_amount_required' using errcode = 'P0001'; end if;
    end if;
    update public.cases set outcome_code = v_code, outcome_refunded_vnd = v_amount where id = new.case_id;
  elsif new.event = 'case.withdrawn' then
    update public.cases set outcome_code = 'withdrawn' where id = new.case_id;
  elsif new.event = 'case.info_requested' and new.actor_user_id is not null then -- hồ sơ mẫu dựng sẵn không có hạn
    v_due := new.payload ->> 'due';
    if v_due is null or v_due !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'due_date_required' using errcode = 'P0001'; end if;
    perform v_due::date;
  end if;
  return new;
end $$;
create trigger case_events_outcome after insert on public.case_events
  for each row execute function public.case_events_outcome();

-- ───────────── Mã khôi phục: mở lại hồ sơ ở trình duyệt khác ─────────────
create table public.case_access_keys (
  case_id uuid primary key references public.cases (id) on delete cascade,
  key_hash text not null,
  attempts int not null default 0,
  created_at timestamptz not null default now()
);
alter table public.case_access_keys enable row level security; -- không có chính sách: chỉ hàm chạm vào

create or replace function public.issue_recovery_code(p_case uuid)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare v_code text; c public.cases%rowtype;
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea := gen_random_bytes(12);
begin
  select * into c from public.cases where id = p_case;
  if not found or c.customer_user_id is distinct from auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;
  if c.state = 'draft' then raise exception 'not_submitted' using errcode = 'P0001'; end if;
  v_code := '';
  for i in 0..11 loop
    v_code := v_code || substr(alphabet, (get_byte(b, i) % length(alphabet)) + 1, 1);
  end loop;
  insert into public.case_access_keys (case_id, key_hash, attempts, created_at)
  values (c.id, crypt(v_code, gen_salt('bf')), 0, now())
  on conflict (case_id) do update set key_hash = excluded.key_hash, attempts = 0, created_at = now();
  insert into public.case_events (case_id, event, actor_kind, actor_user_id, customer_text)
  values (c.id, 'case.recovery_code_issued', 'customer', auth.uid(), 'Bạn đã tạo mã khôi phục mới. Mã cũ (nếu có) hết hiệu lực.');
  return substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4) || '-' || substr(v_code, 9, 4);
end $$;

-- Người dùng ở trình duyệt mới nhập mã hồ sơ và mã khôi phục. Đúng thì hồ sơ chuyển sang phiên này.
-- Sai 5 lần thì khoá; phải tạo mã mới từ trình duyệt cũ.
create or replace function public.redeem_recovery_code(p_case_code text, p_code text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare c public.cases%rowtype; k public.case_access_keys%rowtype; v_clean text;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into c from public.cases where code = upper(btrim(p_case_code));
  if not found then raise exception 'no_match' using errcode = 'P0001'; end if;
  select * into k from public.case_access_keys where case_id = c.id for update;
  if not found then raise exception 'no_match' using errcode = 'P0001'; end if;
  if k.attempts >= 5 then raise exception 'locked' using errcode = 'P0001'; end if;
  v_clean := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if k.key_hash <> crypt(v_clean, k.key_hash) then
    update public.case_access_keys set attempts = attempts + 1 where case_id = c.id;
    return null;
  end if;
  update public.cases set customer_user_id = auth.uid() where id = c.id;
  delete from public.case_access_keys where case_id = c.id; -- mã chỉ dùng một lần
  insert into public.contact_verifications (user_id, email, code_hash, expires_at, attempts, requests_window_start, requests_in_window, verified_at)
  values (auth.uid(), coalesce(c.contact_email, 'unknown@example.invalid'), 'recovered', now(), 0, now(), 0, now())
  on conflict (user_id) do update set verified_at = now(), email = excluded.email;
  insert into public.case_events (case_id, event, actor_kind, actor_user_id, customer_text)
  values (c.id, 'case.access_recovered', 'customer', auth.uid(), 'Hồ sơ đã được mở lại trên một trình duyệt khác bằng mã khôi phục.');
  return c.id;
end $$;

revoke all on function public.review_evidence(uuid, text), public.delete_own_evidence(uuid), public.assign_case(uuid, uuid),
  public.set_case_priority(uuid, text, text), public.issue_recovery_code(uuid), public.redeem_recovery_code(text, text)
  from public, anon;
grant execute on function public.review_evidence(uuid, text), public.delete_own_evidence(uuid), public.assign_case(uuid, uuid),
  public.set_case_priority(uuid, text, text), public.issue_recovery_code(uuid), public.redeem_recovery_code(text, text)
  to authenticated;
