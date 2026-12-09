-- Giai đoạn C1: gợi ý hồ sơ có thể liên quan, CHỈ trong cùng một ngân hàng.
-- Quy tắc cố định, không chấm điểm: trùng tài khoản nhận (+ ngân hàng nhận), trùng số điện thoại đã chuẩn hoá,
-- trùng tên miền. Không gắn nhãn "lừa đảo" cho ai, không chia sẻ sang ngân hàng khác (SIMO của NHNN đã làm việc đó).

create table public.case_links (
  case_a uuid not null references public.cases (id) on delete cascade,
  case_b uuid not null references public.cases (id) on delete cascade,
  status text not null check (status in ('related', 'unrelated')),
  decided_by uuid not null default auth.uid(),
  decided_at timestamptz not null default now(),
  primary key (case_a, case_b),
  check (case_a < case_b)
);
alter table public.case_links enable row level security;
create policy links_staff_read on public.case_links for select to authenticated
  using (public.staff_can_see_case(case_a) and public.staff_can_see_case(case_b));
grant select on public.case_links to authenticated;

-- Hồ sơ khác trong cùng ngân hàng có chung dấu hiệu với p_case. Chỉ nhân viên ngân hàng của hồ sơ gọi được.
create or replace function public.related_cases(p_case uuid)
returns table (case_id uuid, code text, state public.case_state, reason text, level text, matched text, link_status text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare c public.cases%rowtype;
begin
  select * into c from public.cases where id = p_case;
  if not found or c.state = 'draft' or not public.is_staff_of(c.bank_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with mine_tx as (select receiving_account, lower(btrim(receiving_bank)) as rbank from public.case_transactions where case_id = c.id and receiving_account is not null),
       mine_ind as (select kind, value_normalized from public.case_indicators where case_id = c.id and kind in ('phone', 'url')),
       hits as (
         select o.id, 'account'::text as reason,
                case when m.rbank is not null and lower(btrim(t.receiving_bank)) = m.rbank then 'exact' else 'partial' end as level,
                t.receiving_account as matched
           from mine_tx m
           join public.case_transactions t on t.receiving_account = m.receiving_account
           join public.cases o on o.id = t.case_id
          where o.bank_id = c.bank_id and o.id <> c.id and o.state <> 'draft'
         union all
         select o.id, i.kind, 'exact', i.value_display
           from mine_ind m
           join public.case_indicators i on i.kind = m.kind and i.value_normalized = m.value_normalized
           join public.cases o on o.id = i.case_id
          where o.bank_id = c.bank_id and o.id <> c.id and o.state <> 'draft'
       )
  select distinct on (h.id, h.reason, h.matched) h.id, o.code, o.state, h.reason, h.level, h.matched, l.status
    from hits h
    join public.cases o on o.id = h.id
    left join public.case_links l on l.case_a = least(c.id, h.id) and l.case_b = greatest(c.id, h.id)
   order by h.id, h.reason, h.matched, (h.level = 'exact') desc;
end $$;

-- Nhân viên đánh dấu hai hồ sơ "Liên quan" hoặc "Không liên quan" (null: bỏ đánh dấu). Ghi sự kiện ẩn ở cả hai hồ sơ.
create or replace function public.set_case_link(p_case uuid, p_other uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare a public.cases%rowtype; b public.cases%rowtype;
begin
  select * into a from public.cases where id = p_case;
  select * into b from public.cases where id = p_other;
  if a.id is null or b.id is null or a.id = b.id or a.bank_id <> b.bank_id
     or a.state = 'draft' or b.state = 'draft' or not public.is_staff_of(a.bank_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status is null then
    delete from public.case_links where case_a = least(a.id, b.id) and case_b = greatest(a.id, b.id);
  elsif p_status in ('related', 'unrelated') then
    insert into public.case_links (case_a, case_b, status) values (least(a.id, b.id), greatest(a.id, b.id), p_status)
    on conflict (case_a, case_b) do update set status = excluded.status, decided_by = auth.uid(), decided_at = now();
  else
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;
  insert into public.case_events (case_id, event, actor_kind, actor_user_id, visible_to_customer, payload)
  values (a.id, 'case.link_set', 'bank_staff', auth.uid(), false, jsonb_build_object('other', b.code, 'status', p_status)),
         (b.id, 'case.link_set', 'bank_staff', auth.uid(), false, jsonb_build_object('other', a.code, 'status', p_status));
end $$;

create index case_tx_receiving on public.case_transactions (receiving_account) where receiving_account is not null;

revoke all on function public.related_cases(uuid), public.set_case_link(uuid, uuid, text) from public, anon;
grant execute on function public.related_cases(uuid), public.set_case_link(uuid, uuid, text) to authenticated;
