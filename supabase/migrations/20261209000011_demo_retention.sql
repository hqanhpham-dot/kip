-- Xoá dữ liệu demo 30 ngày sau lần hoạt động cuối.
-- Chỉ áp dụng cho người xem ẩn danh (auth.users.is_anonymous) và ngân hàng mô phỏng
-- riêng của họ. Không đụng tới ngân hàng dùng chung hay tài khoản không ẩn danh.
-- Chạy hằng ngày từ /api/cron/purge (Vercel Cron) bằng khoá service_role:
--   1) demo_purge_candidates(30) → danh sách người xem quá hạn
--   2) demo_purge_case_ids(ids)  → id hồ sơ, để app xoá thư mục tệp <case_id>/ qua Storage API
--   3) demo_purge(ids, 30)       → xoá dữ liệu trong DB và tài khoản ẩn danh
-- Nhật ký case_events và tin nhắn vẫn là "chỉ thêm" với mọi người dùng. Chỉ job này
-- tắt trigger chặn xoá, trong chính giao dịch của nó (người khác không thấy lúc tắt),
-- và bật lại trước khi giao dịch kết thúc.

-- Lần hoạt động cuối của một người xem: tạo tài khoản, đăng nhập, mọi sự kiện trên hồ sơ
-- của họ hoặc trong ngân hàng mô phỏng của họ, thư mô phỏng.
create or replace function public.demo_last_active(p_user uuid)
returns timestamptz language sql stable security definer set search_path = public as $$
  select greatest(
    (select u.created_at from auth.users u where u.id = p_user),
    (select u.last_sign_in_at from auth.users u where u.id = p_user),
    (select max(e.created_at) from case_events e join cases c on c.id = e.case_id
      where c.customer_user_id = p_user
         or c.bank_id in (select b.id from banks b where b.owner_user_id = p_user)),
    (select max(c.created_at) from cases c
      where c.customer_user_id = p_user
         or c.bank_id in (select b.id from banks b where b.owner_user_id = p_user)),
    (select max(m.created_at) from demo_mailbox m where m.user_id = p_user)
  );
$$;

create or replace function public.demo_purge_candidates(p_days int default 30)
returns table (user_id uuid, last_active timestamptz)
language sql stable security definer set search_path = public as $$
  select u.id, public.demo_last_active(u.id)
  from auth.users u
  where u.is_anonymous
    and public.demo_last_active(u.id) < now() - make_interval(days => greatest(p_days, 1))
  order by 2
  limit 500;
$$;

create or replace function public.demo_purge_case_ids(p_users uuid[])
returns setof uuid language sql stable security definer set search_path = public as $$
  select c.id from cases c
  where c.customer_user_id = any (p_users)
     or c.bank_id in (select b.id from banks b where b.owner_user_id = any (p_users));
$$;

create or replace function public.demo_purge(p_users uuid[], p_days int default 30)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_users uuid[];
  v_banks text[];
  v_cases int;
begin
  -- Kiểm tra lại ngay lúc xoá: chỉ người ẩn danh, vẫn quá hạn.
  select coalesce(array_agg(u.id), '{}') into v_users
  from auth.users u
  where u.id = any (p_users) and u.is_anonymous
    and public.demo_last_active(u.id) < now() - make_interval(days => greatest(p_days, 1));
  if cardinality(v_users) = 0 then return 0; end if;

  select coalesce(array_agg(b.id), '{}') into v_banks from banks b where b.owner_user_id = any (v_users);

  alter table case_events disable trigger case_events_no_update;
  alter table case_messages disable trigger case_messages_no_update;
  delete from cases c where c.customer_user_id = any (v_users) or c.bank_id = any (v_banks);
  get diagnostics v_cases = row_count;
  delete from staff_members s where s.bank_id = any (v_banks) or s.user_id = any (v_users);
  delete from deadline_rules r where r.bank_id = any (v_banks);
  delete from banks b where b.id = any (v_banks);
  delete from auth.users u where u.id = any (v_users);
  alter table case_events enable trigger case_events_no_update;
  alter table case_messages enable trigger case_messages_no_update;

  insert into tech_log (event) values ('demo.purged');
  return cardinality(v_users);
end $$;

revoke all on function public.demo_last_active(uuid) from public, anon, authenticated;
revoke all on function public.demo_purge_candidates(int) from public, anon, authenticated;
revoke all on function public.demo_purge_case_ids(uuid[]) from public, anon, authenticated;
revoke all on function public.demo_purge(uuid[], int) from public, anon, authenticated;
grant execute on function public.demo_last_active(uuid) to service_role;
grant execute on function public.demo_purge_candidates(int) to service_role;
grant execute on function public.demo_purge_case_ids(uuid[]) to service_role;
grant execute on function public.demo_purge(uuid[], int) to service_role;
