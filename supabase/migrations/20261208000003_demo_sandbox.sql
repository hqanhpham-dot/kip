-- Phase 6: nền demo.
-- 1) Mỗi người xem có một ngân hàng mô phỏng riêng (sandbox) và đóng cả hai vai:
--    khách và nhân viên của ngân hàng đó. Người xem không thấy dữ liệu của nhau.
-- 2) Xác minh email liên hệ bằng mã 6 số, gửi vào hộp thư MÔ PHỎNG (không gửi email thật).
-- 3) transition_case nhận vai người gọi (p_as) vì một người xem có thể giữ cả hai vai.

-- ───────── Ngân hàng sandbox ─────────
alter table public.banks add column owner_user_id uuid references auth.users (id) on delete cascade;
create unique index banks_one_sandbox_per_user on public.banks (owner_user_id) where owner_user_id is not null;

-- Mã hồ sơ duy nhất trong từng ngân hàng (hồ sơ mẫu dùng lại cùng mã ở mọi sandbox).
alter table public.cases drop constraint cases_code_key;
alter table public.cases add constraint cases_bank_code_key unique (bank_id, code);

-- Hồ sơ mẫu không có tài khoản khách thật.
alter table public.cases alter column customer_user_id drop not null;
alter table public.cases add column is_sample boolean not null default false;
alter table public.cases add constraint cases_customer_or_sample check (customer_user_id is not null or is_sample);
alter table public.cases add column contact_email text;

-- ───────── Hộp thư mô phỏng và mã xác minh ─────────
create table public.demo_mailbox (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  to_email text not null,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table public.contact_verifications (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  code_hash text,
  expires_at timestamptz,
  attempts int not null default 0,
  requests_window_start timestamptz not null default now(),
  requests_in_window int not null default 0,
  verified_at timestamptz
);

alter table public.demo_mailbox enable row level security;
alter table public.contact_verifications enable row level security;
create policy mailbox_own on public.demo_mailbox for select to authenticated using (user_id = auth.uid());
-- contact_verifications: không có chính sách đọc; chỉ hàm được chạm vào (giữ hash mã kín).
grant select on public.demo_mailbox to authenticated;

-- Email đã xác minh (không phải xác minh danh tính).
create or replace function public.is_verified_customer()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.contact_verifications v where v.user_id = auth.uid() and v.verified_at is not null);
$$;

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
  v_code := lpad((floor(random() * 1000000))::int::text, 6, '0');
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

-- Trả về 'ok' | 'wrong' | 'expired' | 'locked' | 'no_code'
create or replace function public.verify_email_code(p_code text)
returns text language plpgsql security definer set search_path = public, extensions as $$
declare v public.contact_verifications%rowtype;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into v from public.contact_verifications where user_id = auth.uid() for update;
  if not found or v.code_hash is null then return 'no_code'; end if;
  if v.verified_at is not null then return 'ok'; end if;
  if v.attempts >= 5 then return 'locked'; end if;
  if v.expires_at < now() then return 'expired'; end if;
  if crypt(coalesce(p_code, ''), v.code_hash) <> v.code_hash then
    update public.contact_verifications set attempts = attempts + 1 where user_id = auth.uid();
    return 'wrong';
  end if;
  update public.contact_verifications set verified_at = now(), code_hash = null where user_id = auth.uid();
  return 'ok';
end $$;

create or replace function public.verified_email()
returns text language sql stable security definer set search_path = public as $$
  select email from public.contact_verifications where user_id = auth.uid() and verified_at is not null;
$$;

-- ───────── Bắt đầu demo: tạo sandbox + hồ sơ mẫu ─────────
create or replace function public.start_demo()
returns text language plpgsql security definer set search_path = public as $$
declare v_bank text; v_id uuid; r record;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select id into v_bank from public.banks where owner_user_id = auth.uid();
  if found then return v_bank; end if;

  v_bank := 'sbx-' || replace(gen_random_uuid()::text, '-', '');
  insert into public.banks (id, name, owner_user_id) values (v_bank, 'Ngân hàng A (mô phỏng)', auth.uid());
  insert into public.staff_members (user_id, bank_id, role, display_name) values (auth.uid(), v_bank, 'lead', 'Nhân viên Mẫu')
  on conflict (user_id) do update set bank_id = excluded.bank_id, role = excluded.role;

  -- Hồ sơ mẫu, dữ liệu giả. Giờ tính lùi từ lúc bắt đầu demo.
  for r in select * from (values
      ('KIP-DEMO-0360', 'submitted_to_kip'::public.case_state, 'online_job',    'Được mời làm việc online, phải nạp tiền để nhận nhiệm vụ.', 18500000::bigint, 'Ngân hàng B (mô phỏng)', 'TRC0360DEMO', interval '6 hours',  'self'),
      ('KIP-DEMO-0402', 'submitted_to_kip'::public.case_state, 'impersonation_authority', 'Người gọi tự xưng công an yêu cầu chuyển tiền để xác minh.', 47000000::bigint, 'Ngân hàng C (mô phỏng)', null, interval '3 hours', 'on_behalf'),
      ('KIP-DEMO-0419', 'info_requested'::public.case_state,   'shopping',      'Đặt cọc mua hàng trên mạng, người bán chặn liên lạc.', 2300000::bigint, null, null, interval '2 hours', 'self'),
      ('KIP-DEMO-0388', 'accepted_by_bank'::public.case_state, 'investment',    'Nhóm đầu tư hứa lãi cao, không rút được tiền.', 120000000::bigint, 'Ngân hàng B (mô phỏng)', 'TRC0388DEMO', interval '1 day', 'self'),
      ('KIP-DEMO-0431', 'interbank_request_recorded'::public.case_state, 'loan', 'Vay online, bị yêu cầu đóng phí giải ngân.', 5600000::bigint, 'Ngân hàng D (mô phỏng)', 'TRC0431DEMO', interval '2 days', 'self')
    ) as t(code, state, scam, descr, amount, rbank, trace, ago, filed)
  loop
    insert into public.cases (code, customer_user_id, bank_id, state, previous_state, filed_by, owner_name, owner_relation, scam_type, description,
                              reported_to_police, contact_name, contact_email, commitment_accepted, submitted_at, created_at, is_sample)
    values (r.code, null, v_bank, r.state, case when r.state = 'info_requested' then 'submitted_to_kip'::public.case_state end,
            r.filed, case when r.filed = 'on_behalf' then 'Chủ Tài Khoản Mẫu' end, case when r.filed = 'on_behalf' then 'child' end,
            r.scam, r.descr, 'unknown', 'Khách Mẫu', 'khach.mau@example.invalid', true, now() - r.ago, now() - r.ago, true)
    returning id into v_id;
    insert into public.case_transactions (case_id, tx_date, time_kind, time_from, amount_vnd, sender_account_last4, receiving_account, receiving_bank, trace_code, has_receipt_image)
    values (v_id, (now() - r.ago)::date, 'exact', '10:00', r.amount, '9876',
            case when r.code = 'KIP-DEMO-0419' then null else '1234567890' end, r.rbank, r.trace, r.code = 'KIP-DEMO-0419');
    insert into public.case_events (case_id, event, transition_id, actor_kind, from_state, to_state, customer_text, created_at)
    values (v_id, 'case.submitted', 'T1', 'customer', 'draft', 'submitted_to_kip',
            'Hồ sơ đã được gửi lên Kịp. Ngân hàng chưa xác nhận tiếp nhận.', now() - r.ago);
    if r.state in ('accepted_by_bank', 'interbank_request_recorded') then
      insert into public.case_events (case_id, event, transition_id, actor_kind, from_state, to_state, customer_text, created_at)
      values (v_id, 'case.accepted', 'T2', 'bank_staff', 'submitted_to_kip', 'accepted_by_bank',
              'Ngân hàng mô phỏng đã tiếp nhận.', now() - r.ago + interval '40 minutes');
    end if;
    if r.state = 'interbank_request_recorded' then
      insert into public.case_events (case_id, event, transition_id, actor_kind, from_state, to_state, manual_record, customer_text, payload, created_at)
      values (v_id, 'case.interbank_request_recorded', 'T6', 'bank_staff', 'accepted_by_bank', 'interbank_request_recorded', true,
              'Nhân viên đã ghi nhận bước gửi yêu cầu hỗ trợ.', jsonb_build_object('day_t', (now() - r.ago + interval '1 hour')::date), now() - r.ago + interval '1 hour');
    end if;
    if r.state = 'info_requested' then
      insert into public.case_events (case_id, event, transition_id, actor_kind, from_state, to_state, customer_text, payload, created_at)
      values (v_id, 'case.info_requested', 'T4', 'bank_staff', 'submitted_to_kip', 'info_requested',
              'Ngân hàng mô phỏng cần bạn bổ sung: số tài khoản nhận tiền.', '{"items":"receiving_account"}', now() - r.ago + interval '30 minutes');
    end if;
  end loop;
  return v_bank;
end $$;

-- ───────── transition_case / record_case_event với vai người gọi ─────────
drop function public.transition_case(uuid, text, text, jsonb, uuid);

create or replace function public.transition_case(
  p_case uuid,
  p_transition text,
  p_as text,                       -- 'customer' | 'staff'
  p_customer_text text default null,
  p_payload jsonb default '{}'::jsonb,
  p_submit_key uuid default null
) returns public.case_state
language plpgsql security definer set search_path = public as $$
declare
  c public.cases%rowtype;
  d public.transition_defs%rowtype;
  v_actor text;
  v_to public.case_state;
  v_banned text;
  v_text text;
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  select * into c from public.cases where id = p_case for update;
  if not found then raise exception 'case_not_found' using errcode = 'P0002'; end if;

  if p_as = 'customer' and c.customer_user_id = auth.uid() and public.is_verified_customer() then
    v_actor := 'customer_verified';
  elsif p_as = 'staff' and c.state <> 'draft' and public.is_staff_of(c.bank_id) then
    v_actor := 'bank_staff';
  else
    raise exception 'forbidden' using errcode = '42501';
  end if;

  if p_transition = 'T1' and c.state <> 'draft' and p_submit_key is not null and c.submit_key = p_submit_key then
    return c.state;
  end if;

  select * into d from public.transition_defs where id = p_transition and from_state = c.state;
  if not found then raise exception 'invalid_transition % from %', p_transition, c.state using errcode = 'P0001'; end if;
  if d.actor <> v_actor then raise exception 'wrong_actor' using errcode = '42501'; end if;

  if p_transition = 'T1' then
    if p_submit_key is null then raise exception 'submit_key_required'; end if;
    if not c.commitment_accepted then raise exception 'commitment_required'; end if;
    if not exists (select 1 from public.case_transactions t where t.case_id = c.id) then raise exception 'transaction_required'; end if;
    if exists (select 1 from public.case_transactions t where t.case_id = c.id and t.receiving_account is null and not t.has_receipt_image) then
      raise exception 'receiving_account_or_receipt_required';
    end if;
  elsif p_transition = 'T2' then
    if c.filed_by = 'on_behalf' and not c.owner_contacted then raise exception 'owner_contact_required'; end if;
  elsif p_transition in ('T3', 'T9') then
    if coalesce(p_payload ->> 'reason', '') = '' then raise exception 'reason_required'; end if;
    if p_transition = 'T9' and p_payload ->> 'reason' = 'customer_withdrew'
       and not exists (select 1 from public.case_events e where e.case_id = c.id and e.event = 'case.withdraw_requested') then
      raise exception 'withdraw_request_missing';
    end if;
  elsif p_transition = 'T4' then
    if coalesce(p_payload ->> 'items', '') = '' then raise exception 'items_required'; end if;
  elsif p_transition = 'T6' then
    if coalesce(p_payload ->> 'day_t', '') = '' then raise exception 'day_t_required'; end if;
  end if;

  v_to := coalesce(d.to_state, c.previous_state);
  if v_to is null then raise exception 'no_previous_state'; end if;

  v_text := coalesce(p_customer_text, '');
  v_banned := public.banned_phrase(v_text, c.state not in ('draft', 'submitted_to_kip'));
  if v_banned is not null then raise exception 'banned_phrase %', v_banned using errcode = 'P0001'; end if;

  update public.cases set
    state = v_to,
    previous_state = case when p_transition = 'T4' then c.state else null end,
    submit_key = case when p_transition = 'T1' then p_submit_key else submit_key end,
    submitted_at = case when p_transition = 'T1' then now() else submitted_at end,
    contact_email = case when p_transition = 'T1' then public.verified_email() else contact_email end
  where id = c.id;

  insert into public.case_events (case_id, event, transition_id, actor_kind, actor_user_id, from_state, to_state,
                                  manual_record, customer_text, payload)
  values (c.id, d.audit_event, p_transition,
          case when v_actor = 'bank_staff' then 'bank_staff' else 'customer' end,
          auth.uid(), c.state, v_to,
          p_transition in ('T6', 'T7'), nullif(v_text, ''), coalesce(p_payload, '{}'::jsonb));
  return v_to;
end $$;

drop function public.record_case_event(uuid, text, text, jsonb);
create or replace function public.record_case_event(p_case uuid, p_event text, p_as text, p_customer_text text default null, p_payload jsonb default '{}'::jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare c public.cases%rowtype; v_kind text; v_id bigint;
begin
  select * into c from public.cases where id = p_case;
  if not found then raise exception 'case_not_found' using errcode = 'P0002'; end if;
  if p_as = 'staff' and p_event in ('owner.verified', 'police_doc.received', 'owner.contacted', 'case.opened_by_staff')
     and c.state <> 'draft' and public.is_staff_of(c.bank_id) then
    v_kind := 'bank_staff';
    if p_event = 'owner.contacted' then update public.cases set owner_contacted = true where id = c.id; end if;
  elsif p_as = 'customer' and p_event in ('case.withdraw_requested', 'case.info_submitted', 'case.correction')
        and c.customer_user_id = auth.uid() and public.is_verified_customer() and c.state not in ('draft', 'closed') then
    v_kind := 'customer';
  else
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if public.banned_phrase(p_customer_text, c.state not in ('draft', 'submitted_to_kip')) is not null then
    raise exception 'banned_phrase' using errcode = 'P0001';
  end if;
  insert into public.case_events (case_id, event, actor_kind, actor_user_id, from_state, to_state, manual_record,
                                  visible_to_customer, customer_text, payload)
  values (c.id, p_event, v_kind, auth.uid(), c.state, c.state, v_kind = 'bank_staff',
          p_event <> 'case.opened_by_staff', p_customer_text, coalesce(p_payload, '{}'::jsonb))
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.transition_case(uuid, text, text, text, jsonb, uuid) from public, anon;
grant execute on function public.transition_case(uuid, text, text, text, jsonb, uuid) to authenticated;
revoke all on function public.record_case_event(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.record_case_event(uuid, text, text, text, jsonb) to authenticated;
revoke all on function public.request_email_code(text) from public, anon;
grant execute on function public.request_email_code(text) to authenticated;
revoke all on function public.verify_email_code(text) from public, anon;
grant execute on function public.verify_email_code(text) to authenticated;
revoke all on function public.start_demo() from public, anon;
grant execute on function public.start_demo() to authenticated;
grant execute on function public.verified_email() to authenticated;

-- Khách đọc được tên ngân hàng mô phỏng của mình; staff thấy ngân hàng mình. (banks_read đã mở cho mọi người.)
