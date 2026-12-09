-- Giai đoạn B, lát 1: một luồng tin nhắn cho mỗi hồ sơ, giữa khách và nhân viên ngân hàng của hồ sơ đó.
-- Tin chỉ thêm, không sửa, không xoá. Mọi tin đi qua post_case_message (không ghi trực tiếp vào bảng).

-- Số thẻ đầy đủ (13–19 chữ số, có thể cách bằng dấu cách hoặc gạch, đúng thuật toán Luhn).
-- Kịp không lưu số thẻ đầy đủ, nên tin có chuỗi như vậy bị từ chối.
create or replace function public.has_card_number(p_text text)
returns boolean language plpgsql immutable as $$
declare m text[]; d text; s int; i int; n int; x int;
begin
  for m in select regexp_matches(coalesce(p_text, ''), '(?:\d[ -]?){12,18}\d', 'g') loop
    d := regexp_replace(m[1], '\D', '', 'g');
    if length(d) between 13 and 19 then
      s := 0;
      for i in 0 .. length(d) - 1 loop
        x := substr(d, length(d) - i, 1)::int;
        if i % 2 = 1 then x := x * 2; if x > 9 then x := x - 9; end if; end if;
        s := s + x;
      end loop;
      if s % 10 = 0 then return true; end if;
    end if;
  end loop;
  return false;
end $$;

create table public.case_messages (
  id bigint generated always as identity primary key,
  case_id uuid not null references public.cases (id) on delete cascade,
  author_kind text not null check (author_kind in ('customer', 'bank_staff')),
  author_user_id uuid not null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  -- Trả lời một mục trong yêu cầu bổ sung (sự kiện case.info_requested), nếu có.
  request_event_id bigint references public.case_events (id),
  item_index int check (item_index between 0 and 19),
  created_at timestamptz not null default now(),
  check ((request_event_id is null) = (item_index is null))
);
create index case_messages_case on public.case_messages (case_id, id);
alter table public.case_messages enable row level security;
create policy messages_read on public.case_messages for select to authenticated
  using (public.owns_case(case_id) or public.staff_can_see_case(case_id));
grant select on public.case_messages to authenticated;
create trigger case_messages_no_update before update or delete on public.case_messages
  for each row execute function public.forbid_change();

-- Bằng chứng đính kèm một tin.
alter table public.evidence add column message_id bigint references public.case_messages (id);

create or replace function public.post_case_message(p_case uuid, p_body text, p_as text,
                                                    p_request bigint default null, p_item int default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare c public.cases%rowtype; v_kind text; v_id bigint; r public.case_events%rowtype; v_items jsonb;
begin
  select * into c from public.cases where id = p_case;
  if not found then raise exception 'case_not_found' using errcode = 'P0002'; end if;
  if c.state in ('draft', 'closed', 'declined_by_bank') then raise exception 'case_not_open' using errcode = 'P0001'; end if;
  if p_as = 'staff' and public.is_staff_of(c.bank_id) then
    v_kind := 'bank_staff';
  elsif p_as = 'customer' and c.customer_user_id = auth.uid() and public.is_verified_customer() then
    v_kind := 'customer';
  else
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 2000 then raise exception 'body_length' using errcode = 'P0001'; end if;
  if public.has_card_number(p_body) then raise exception 'card_number' using errcode = 'P0001'; end if;
  -- Câu cấm áp dụng cho mọi tin gửi khách.
  if v_kind = 'bank_staff' and public.banned_phrase(p_body, c.state <> 'submitted_to_kip') is not null then
    raise exception 'banned_phrase' using errcode = 'P0001';
  end if;
  if p_request is not null or p_item is not null then
    if v_kind <> 'customer' or p_request is null or p_item is null then raise exception 'bad_reply' using errcode = 'P0001'; end if;
    select * into r from public.case_events where id = p_request and case_id = c.id and event = 'case.info_requested';
    if not found then raise exception 'bad_reply' using errcode = 'P0001'; end if;
    v_items := r.payload -> 'item_list';
    if jsonb_typeof(v_items) = 'array' then
      if p_item < 0 or p_item >= jsonb_array_length(v_items) then raise exception 'bad_reply' using errcode = 'P0001'; end if;
    elsif p_item <> 0 then raise exception 'bad_reply' using errcode = 'P0001';
    end if;
  end if;
  insert into public.case_messages (case_id, author_kind, author_user_id, body, request_event_id, item_index)
  values (c.id, v_kind, auth.uid(), btrim(p_body), p_request, p_item) returning id into v_id;
  -- Dấu vết cho hàng chờ và nhật ký; nội dung tin nằm ở luồng tin, nên sự kiện này ẩn với khách.
  insert into public.case_events (case_id, event, actor_kind, actor_user_id, visible_to_customer, payload)
  values (c.id, 'message.posted', v_kind, auth.uid(), false, jsonb_build_object('message_id', v_id, 'author_kind', v_kind));
  return v_id;
end $$;

-- Đính kèm: khách chỉ gắn tệp vào tin của chính mình, cùng hồ sơ.
drop policy evidence_insert on public.evidence;
create policy evidence_insert on public.evidence for insert to authenticated
  with check (uploaded_by = auth.uid() and public.owns_case(case_id) and public.is_verified_customer()
              and review_status = 'unreviewed' and reviewed_by is null and reviewed_at is null
              and exists (select 1 from public.cases c where c.id = case_id and c.state <> 'closed')
              and (message_id is null or exists (select 1 from public.case_messages m
                    where m.id = message_id and m.case_id = evidence.case_id and m.author_user_id = auth.uid())));

-- Yêu cầu bổ sung theo từng mục: item_list (nếu có) là mảng 1–20 chuỗi không rỗng.
create or replace function public.case_events_item_list()
returns trigger language plpgsql as $$
declare v jsonb := new.payload -> 'item_list';
begin
  if new.event = 'case.info_requested' and v is not null then
    if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) not between 1 and 20
       or exists (select 1 from jsonb_array_elements(v) x where jsonb_typeof(x) <> 'string' or btrim(x #>> '{}') = '') then
      raise exception 'bad_item_list' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger case_events_item_list before insert on public.case_events
  for each row execute function public.case_events_item_list();

revoke all on function public.post_case_message(uuid, text, text, bigint, int) from public, anon;
grant execute on function public.post_case_message(uuid, text, text, bigint, int) to authenticated;
