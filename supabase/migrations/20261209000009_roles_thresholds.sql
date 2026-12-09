-- Giai đoạn B, lát 2 và 3: ba vai trong một ngân hàng, và ngưỡng chờ nội bộ.
-- Giữ bảng banks và staff_members (không tách bảng tổ chức riêng): mỗi ngân hàng là một tổ chức,
-- staff_members là danh sách thành viên. Cách này không phải viết lại các chính sách RLS đang chạy.

-- ───────────── Vai ─────────────
-- staff: xử lý hồ sơ, tự nhận hồ sơ. lead: thêm giao hồ sơ cho người khác, đặt ngưỡng chờ.
-- admin: thêm đổi vai thành viên.
alter table public.staff_members drop constraint staff_members_role_check;
alter table public.staff_members add constraint staff_members_role_check check (role in ('staff', 'lead', 'admin'));

create or replace function public.is_lead_of(p_bank text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff_members s where s.user_id = auth.uid() and s.bank_id = p_bank and s.role in ('lead', 'admin'));
$$;

create or replace function public.is_admin_of(p_bank text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.staff_members s where s.user_id = auth.uid() and s.bank_id = p_bank and s.role = 'admin');
$$;

-- Quản trị đổi vai một thành viên cùng ngân hàng. Không được bỏ quản trị cuối cùng.
create or replace function public.set_member_role(p_user uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare m public.staff_members%rowtype;
begin
  if p_role not in ('staff', 'lead', 'admin') then raise exception 'invalid_role' using errcode = 'P0001'; end if;
  select * into m from public.staff_members where user_id = p_user for update;
  if not found or not public.is_admin_of(m.bank_id) then raise exception 'forbidden' using errcode = '42501'; end if;
  if m.role = 'admin' and p_role <> 'admin'
     and (select count(*) from public.staff_members where bank_id = m.bank_id and role = 'admin') <= 1 then
    raise exception 'last_admin' using errcode = 'P0001';
  end if;
  update public.staff_members set role = p_role where user_id = p_user;
end $$;

-- Chỉ trong bản demo: người xem tự đổi vai của mình trong ngân hàng mô phỏng riêng của họ, để xem mỗi vai thấy gì.
-- Ngân hàng thật không có hàm này: vai do quản trị đặt qua set_member_role.
create or replace function public.demo_set_role(p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare v_bank text;
begin
  if p_role not in ('staff', 'lead', 'admin') then raise exception 'invalid_role' using errcode = 'P0001'; end if;
  select id into v_bank from public.banks where owner_user_id = auth.uid();
  if v_bank is null then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.staff_members set role = p_role where user_id = auth.uid() and bank_id = v_bank;
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

-- ───────────── Ngưỡng chờ nội bộ ─────────────
-- Do ngân hàng tự đặt, tính bằng giờ đồng hồ. Đây là ngưỡng nội bộ để nhắc việc,
-- không phải hạn theo luật, và không gắn với T+1/T+3 (chưa được nghiệp vụ xác nhận).
create table public.wait_thresholds (
  bank_id text not null references public.banks (id) on delete cascade,
  kind text not null check (kind in ('accept', 'reply', 'next_step')),
  hours int not null check (hours between 1 and 720),
  updated_by uuid,
  updated_at timestamptz not null default now(),
  primary key (bank_id, kind)
);
alter table public.wait_thresholds enable row level security;
create policy thresholds_staff_read on public.wait_thresholds for select to authenticated using (public.is_staff_of(bank_id));
grant select on public.wait_thresholds to authenticated;

create or replace function public.set_wait_threshold(p_kind text, p_hours int)
returns void language plpgsql security definer set search_path = public as $$
declare v_bank text;
begin
  select bank_id into v_bank from public.staff_members where user_id = auth.uid();
  if v_bank is null or not public.is_lead_of(v_bank) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_kind not in ('accept', 'reply', 'next_step') then raise exception 'invalid_kind' using errcode = 'P0001'; end if;
  if p_hours is null then
    delete from public.wait_thresholds where bank_id = v_bank and kind = p_kind;
  else
    if p_hours not between 1 and 720 then raise exception 'invalid_hours' using errcode = 'P0001'; end if;
    insert into public.wait_thresholds (bank_id, kind, hours, updated_by) values (v_bank, p_kind, p_hours, auth.uid())
    on conflict (bank_id, kind) do update set hours = excluded.hours, updated_by = excluded.updated_by, updated_at = now();
  end if;
end $$;

-- Ngân hàng mô phỏng mới có sẵn ngưỡng ví dụ để người xem thấy chỉ báo; trưởng nhóm sửa được.
create or replace function public.demo_bank_defaults()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.owner_user_id is not null then
    insert into public.wait_thresholds (bank_id, kind, hours) values (new.id, 'accept', 4), (new.id, 'reply', 8), (new.id, 'next_step', 24)
    on conflict do nothing;
  end if;
  return new;
end $$;
create trigger banks_demo_defaults after insert on public.banks for each row execute function public.demo_bank_defaults();
insert into public.wait_thresholds (bank_id, kind, hours)
  select b.id, k.kind, k.hours from public.banks b
  cross join (values ('accept', 4), ('reply', 8), ('next_step', 24)) as k(kind, hours)
  where b.owner_user_id is not null
on conflict do nothing;

revoke all on function public.set_member_role(uuid, text), public.demo_set_role(text), public.set_wait_threshold(text, int),
  public.is_admin_of(text) from public, anon;
grant execute on function public.set_member_role(uuid, text), public.demo_set_role(text), public.set_wait_threshold(text, int),
  public.is_admin_of(text) to authenticated;
