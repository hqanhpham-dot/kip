-- Kịp: lược đồ lõi, phân quyền bằng Row Level Security, máy trạng thái phía server.
-- Mọi ngân hàng trong bản demo là ngân hàng mô phỏng (cột is_simulated luôn true).
-- Bảng chuyển trạng thái phải khớp src/domain/case-state.ts (có test đối chiếu).

create extension if not exists pgcrypto;

-- ───────────────────────── Danh mục ─────────────────────────
create table public.banks (
  id text primary key,
  name text not null,
  is_simulated boolean not null default true check (is_simulated),
  created_at timestamptz not null default now()
);

create table public.staff_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  bank_id text not null references public.banks (id),
  role text not null check (role in ('staff', 'lead')),
  display_name text not null
);

-- Hỗ trợ kỹ thuật: chỉ xem nhật ký kỹ thuật không chứa nội dung.
create table public.support_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null
);

create type public.case_state as enum (
  'draft', 'submitted_to_kip', 'accepted_by_bank', 'info_requested',
  'declined_by_bank', 'interbank_request_recorded', 'response_recorded', 'closed'
);

create table public.transition_defs (
  id text not null,
  from_state public.case_state not null,
  to_state public.case_state, -- null = quay về trạng thái trước (T5)
  actor text not null check (actor in ('customer_verified', 'bank_staff')),
  audit_event text not null,
  primary key (id, from_state)
);

insert into public.transition_defs (id, from_state, to_state, actor, audit_event) values
  ('T1',  'draft',                      'submitted_to_kip',           'customer_verified', 'case.submitted'),
  ('T2',  'submitted_to_kip',           'accepted_by_bank',           'bank_staff',        'case.accepted'),
  ('T3',  'submitted_to_kip',           'declined_by_bank',           'bank_staff',        'case.declined'),
  ('T4',  'submitted_to_kip',           'info_requested',             'bank_staff',        'case.info_requested'),
  ('T4',  'accepted_by_bank',           'info_requested',             'bank_staff',        'case.info_requested'),
  ('T4',  'interbank_request_recorded', 'info_requested',             'bank_staff',        'case.info_requested'),
  ('T5',  'info_requested',             null,                         'bank_staff',        'case.info_confirmed'),
  ('T6',  'accepted_by_bank',           'interbank_request_recorded', 'bank_staff',        'case.interbank_request_recorded'),
  ('T7',  'interbank_request_recorded', 'response_recorded',          'bank_staff',        'case.response_recorded'),
  ('T7',  'response_recorded',          'response_recorded',          'bank_staff',        'case.response_recorded'),
  ('T8',  'response_recorded',          'closed',                     'bank_staff',        'case.closed'),
  ('T9',  'accepted_by_bank',           'closed',                     'bank_staff',        'case.closed_early'),
  ('T10', 'submitted_to_kip',           'closed',                     'customer_verified', 'case.withdrawn');

-- ───────────────────────── Hồ sơ ─────────────────────────
create sequence public.case_code_seq start 1000;

create table public.cases (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('KIP-DEMO-' || lpad(nextval('public.case_code_seq')::text, 4, '0')),
  customer_user_id uuid not null references auth.users (id) on delete cascade,
  bank_id text not null references public.banks (id),
  state public.case_state not null default 'draft',
  previous_state public.case_state,
  filed_by text not null default 'self' check (filed_by in ('self', 'on_behalf')),
  owner_name text,
  owner_relation text check (owner_relation in ('child', 'spouse', 'parent', 'sibling', 'other')),
  owner_contacted boolean not null default false, -- nhân viên đã liên hệ chủ tài khoản (khai hộ)
  scam_type text,
  description text check (char_length(description) <= 4000),
  reported_to_police text check (reported_to_police in ('yes', 'no', 'unknown')),
  contact_name text,
  commitment_accepted boolean not null default false,
  submit_key uuid unique,
  submitted_at timestamptz,
  deadline_rule_version int,
  is_demo boolean not null default true check (is_demo),
  created_at timestamptz not null default now(),
  check (filed_by = 'self' or (owner_name is not null and owner_relation is not null))
);

create table public.case_transactions (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  tx_date date not null,
  time_kind text not null check (time_kind in ('exact', 'range')),
  time_from time not null,
  time_to time,
  amount_vnd bigint not null check (amount_vnd > 0),
  sender_account_last4 char(4) not null check (sender_account_last4 ~ '^\d{4}$'),
  receiving_account text check (receiving_account ~ '^\d{6,19}$'), -- null = chưa biết
  receiving_bank text,                                              -- null = chưa biết
  trace_code text,                                                  -- null = chưa biết
  transfer_note text check (char_length(transfer_note) <= 210),
  has_receipt_image boolean not null default false,
  created_at timestamptz not null default now()
);

-- Nhật ký nghiệp vụ: chỉ thêm, không sửa, không xoá.
create table public.case_events (
  id bigint generated always as identity primary key,
  case_id uuid not null references public.cases (id) on delete cascade,
  event text not null,
  transition_id text,
  actor_kind text not null check (actor_kind in ('customer', 'bank_staff', 'system')),
  actor_user_id uuid,
  from_state public.case_state,
  to_state public.case_state,
  manual_record boolean not null default false, -- "ghi nhận thủ công"
  visible_to_customer boolean not null default true,
  customer_text text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.evidence (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases (id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'application/pdf')),
  size_bytes int not null check (size_bytes > 0 and size_bytes <= 10 * 1024 * 1024),
  uploaded_by uuid not null,
  created_at timestamptz not null default now()
);

-- Nhật ký kỹ thuật: KHÔNG chứa nội dung hồ sơ.
create table public.tech_log (
  id bigint generated always as identity primary key,
  case_code text,
  event text not null,
  error_code text,
  size_bytes int,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Cấu hình mốc ─────────────────────────
create table public.deadline_rules (
  key text not null,
  version int not null,
  bank_id text references public.banks (id), -- null = mặc định cho mọi ngân hàng
  label text not null,
  business_days int not null check (business_days >= 0),
  start_event text not null,
  source_document text not null,
  source_article text not null,
  effective_from date not null,
  confirmation text not null check (confirmation in ('awaiting_business_confirmation', 'confirmed')),
  created_at timestamptz not null default now(),
  unique nulls not distinct (key, version, bank_id)
);

insert into public.deadline_rules (key, version, label, business_days, start_event, source_document, source_article, effective_from, confirmation) values
  ('stamped_form_01', 1, 'Bản Mẫu 01 có dấu tới ngân hàng nhận', 1, 'case.interbank_request_recorded', 'Sổ tay VNBA 71/QĐ-HHNH', 'Điều 8', '2025-09-30', 'awaiting_business_confirmation'),
  ('police_document', 1, 'Giấy tờ công an tới ngân hàng nhận', 3, 'case.interbank_request_recorded', 'Sổ tay VNBA 71/QĐ-HHNH', 'Điều 8', '2025-09-30', 'awaiting_business_confirmation');

-- Lịch nghỉ: để trống cho tới khi có nguồn chính thức.
create table public.holidays (
  day date primary key,
  kind text not null check (kind in ('holiday', 'makeup_workday')),
  name text not null,
  source text not null check (char_length(source) > 0)
);

-- ───────────────────────── Hàm trợ giúp ─────────────────────────
create or replace function public.is_staff_of(p_bank text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff_members s where s.user_id = auth.uid() and s.bank_id = p_bank);
$$;

create or replace function public.is_lead_of(p_bank text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff_members s where s.user_id = auth.uid() and s.bank_id = p_bank and s.role = 'lead');
$$;

create or replace function public.owns_case(p_case uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.cases c where c.id = p_case and c.customer_user_id = auth.uid());
$$;

create or replace function public.staff_can_see_case(p_case uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.cases c where c.id = p_case and c.state <> 'draft' and public.is_staff_of(c.bank_id));
$$;

-- Email liên hệ đã xác minh (không phải xác minh danh tính).
create or replace function public.is_verified_customer()
returns boolean language sql stable as $$
  select auth.uid() is not null and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false;
$$;

-- Câu cấm (bản phía server của src/domain/banned-phrases.ts).
create or replace function public.banned_phrase(p_text text, p_accepted boolean)
returns text language plpgsql immutable as $$
declare t text := lower(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'));
begin
  if t ~ '(đã|được) (phong ?to[aả]|phong ?tỏa|tạm khoá|tạm khóa)' then return 'frozen'; end if;
  if t ~ '(đã|được) giữ (lại )?(tiền|khoản tiền|số tiền)' then return 'money_held'; end if;
  if t ~ '(sẽ|chắc chắn) (lấy lại|thu hồi|hoàn lại)' then return 'will_recover'; end if;
  if t ~ '(đã|được) (lấy lại|thu hồi|hoàn trả|hoàn lại) (được )?(tiền|khoản|số tiền)' then return 'recovered'; end if;
  if not p_accepted and t ~ 'đã gửi (tới|đến|sang|cho) ngân hàng' then return 'sent_to_bank'; end if;
  return null;
end $$;

-- Nhật ký không sửa, không xoá được (kể cả với quyền chủ bảng).
create or replace function public.forbid_change()
returns trigger language plpgsql as $$
begin
  raise exception 'case_events là nhật ký chỉ thêm: không được % ', tg_op using errcode = 'P0001';
end $$;
create trigger case_events_no_update before update or delete on public.case_events
  for each row execute function public.forbid_change();

-- ───────────────────────── Chuyển trạng thái ─────────────────────────
create or replace function public.transition_case(
  p_case uuid,
  p_transition text,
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

  if c.customer_user_id = auth.uid() and public.is_verified_customer() then
    v_actor := 'customer_verified';
  elsif c.state <> 'draft' and public.is_staff_of(c.bank_id) then
    v_actor := 'bank_staff';
  else
    raise exception 'forbidden' using errcode = '42501';
  end if;

  -- T1 lặp lại với cùng khoá gửi: trả về hồ sơ đã có, không tạo sự kiện mới.
  if p_transition = 'T1' and c.state <> 'draft' and p_submit_key is not null and c.submit_key = p_submit_key then
    return c.state;
  end if;

  select * into d from public.transition_defs where id = p_transition and from_state = c.state;
  if not found then raise exception 'invalid_transition % from %', p_transition, c.state using errcode = 'P0001'; end if;
  if d.actor <> v_actor then raise exception 'wrong_actor' using errcode = '42501'; end if;

  -- Điều kiện riêng từng chuyển (PRD).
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
    submitted_at = case when p_transition = 'T1' then now() else submitted_at end
  where id = c.id;

  insert into public.case_events (case_id, event, transition_id, actor_kind, actor_user_id, from_state, to_state,
                                  manual_record, customer_text, payload)
  values (c.id, d.audit_event, p_transition,
          case when v_actor = 'bank_staff' then 'bank_staff' else 'customer' end,
          auth.uid(), c.state, v_to,
          p_transition in ('T6', 'T7'), nullif(v_text, ''), coalesce(p_payload, '{}'::jsonb));

  return v_to;
end $$;

-- Ghi nhận không đổi trạng thái: owner.verified, police_doc.received (nhân viên),
-- case.withdraw_requested, case.info_submitted, case.correction (khách).
create or replace function public.record_case_event(p_case uuid, p_event text, p_customer_text text default null, p_payload jsonb default '{}'::jsonb)
returns bigint language plpgsql security definer set search_path = public as $$
declare c public.cases%rowtype; v_kind text; v_id bigint;
begin
  select * into c from public.cases where id = p_case;
  if not found then raise exception 'case_not_found' using errcode = 'P0002'; end if;
  if p_event in ('owner.verified', 'police_doc.received', 'owner.contacted') and c.state <> 'draft' and public.is_staff_of(c.bank_id) then
    v_kind := 'bank_staff';
    if p_event = 'owner.contacted' then update public.cases set owner_contacted = true where id = c.id; end if;
  elsif p_event in ('case.withdraw_requested', 'case.info_submitted', 'case.correction')
        and c.customer_user_id = auth.uid() and public.is_verified_customer() and c.state not in ('draft', 'closed') then
    v_kind := 'customer';
  else
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if public.banned_phrase(p_customer_text, c.state not in ('draft', 'submitted_to_kip')) is not null then
    raise exception 'banned_phrase' using errcode = 'P0001';
  end if;
  insert into public.case_events (case_id, event, actor_kind, actor_user_id, from_state, to_state, manual_record, customer_text, payload)
  values (c.id, p_event, v_kind, auth.uid(), c.state, c.state, v_kind = 'bank_staff', p_customer_text, coalesce(p_payload, '{}'::jsonb))
  returning id into v_id;
  return v_id;
end $$;

-- ───────────────────────── Row Level Security ─────────────────────────
alter table public.banks enable row level security;
alter table public.staff_members enable row level security;
alter table public.support_members enable row level security;
alter table public.transition_defs enable row level security;
alter table public.cases enable row level security;
alter table public.case_transactions enable row level security;
alter table public.case_events enable row level security;
alter table public.evidence enable row level security;
alter table public.tech_log enable row level security;
alter table public.deadline_rules enable row level security;
alter table public.holidays enable row level security;

create policy banks_read on public.banks for select to anon, authenticated using (true);
create policy transition_defs_read on public.transition_defs for select to anon, authenticated using (true);
create policy holidays_read on public.holidays for select to authenticated using (true);
create policy rules_read on public.deadline_rules for select to authenticated using (true);
create policy rules_lead_insert on public.deadline_rules for insert to authenticated
  with check (bank_id is not null and public.is_lead_of(bank_id));

create policy staff_read on public.staff_members for select to authenticated
  using (user_id = auth.uid() or public.is_staff_of(bank_id));
create policy support_read_self on public.support_members for select to authenticated using (user_id = auth.uid());

-- Hồ sơ: khách thấy hồ sơ của mình; nhân viên thấy hồ sơ đã gửi tới ngân hàng mình.
create policy cases_read on public.cases for select to authenticated
  using (customer_user_id = auth.uid() or (state <> 'draft' and public.is_staff_of(bank_id)));
create policy cases_insert_draft on public.cases for insert to authenticated
  with check (customer_user_id = auth.uid() and state = 'draft' and submit_key is null and previous_state is null and owner_contacted = false);
create policy cases_update_draft on public.cases for update to authenticated
  using (customer_user_id = auth.uid() and state = 'draft')
  with check (customer_user_id = auth.uid() and state = 'draft' and submit_key is null and owner_contacted = false);
create policy cases_delete_draft on public.cases for delete to authenticated
  using (customer_user_id = auth.uid() and state = 'draft');

create policy tx_read on public.case_transactions for select to authenticated
  using (public.owns_case(case_id) or public.staff_can_see_case(case_id));
create policy tx_write_draft on public.case_transactions for all to authenticated
  using (public.owns_case(case_id) and exists (select 1 from public.cases c where c.id = case_id and c.state = 'draft'))
  with check (public.owns_case(case_id) and exists (select 1 from public.cases c where c.id = case_id and c.state = 'draft'));

-- Nhật ký: chỉ đọc. Khách chỉ thấy sự kiện dành cho khách. Ghi qua hàm.
create policy events_read on public.case_events for select to authenticated
  using ((public.owns_case(case_id) and visible_to_customer) or public.staff_can_see_case(case_id));

create policy evidence_read on public.evidence for select to authenticated
  using (public.owns_case(case_id) or public.staff_can_see_case(case_id));
create policy evidence_insert on public.evidence for insert to authenticated
  with check (uploaded_by = auth.uid() and public.owns_case(case_id) and public.is_verified_customer()
              and exists (select 1 from public.cases c where c.id = case_id and c.state <> 'closed'));

create policy tech_log_support on public.tech_log for select to authenticated
  using (exists (select 1 from public.support_members s where s.user_id = auth.uid()));

-- Quyền mức bảng: không ai (trừ service_role) được ghi trực tiếp vào nhật ký.
revoke all on all tables in schema public from anon, authenticated;
grant select on public.banks, public.transition_defs to anon;
grant select on public.banks, public.transition_defs, public.holidays, public.deadline_rules,
                public.staff_members, public.support_members, public.case_events, public.tech_log to authenticated;
grant select, insert, update, delete on public.cases, public.case_transactions to authenticated;
grant select, insert on public.evidence to authenticated;
grant insert on public.deadline_rules to authenticated;
grant usage, select on sequence public.case_code_seq to authenticated;
revoke all on function public.transition_case(uuid, text, text, jsonb, uuid) from public, anon;
grant execute on function public.transition_case(uuid, text, text, jsonb, uuid) to authenticated;
revoke all on function public.record_case_event(uuid, text, text, jsonb) from public, anon;
grant execute on function public.record_case_event(uuid, text, text, jsonb) to authenticated;
