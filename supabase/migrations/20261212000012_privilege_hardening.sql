-- Siết quyền (phòng thủ nhiều lớp). Không đổi bảng, không đổi dữ liệu, không đổi luật nghiệp vụ.
-- Kiểm tra trên Supabase cục bộ 2026-12-12:
--  * Bảng tạo từ migration 005 trở đi nhận quyền mặc định của Supabase, gồm cả TRUNCATE, REFERENCES, TRIGGER cho anon và authenticated.
--    TRUNCATE không đi qua RLS. PostgREST không gọi được TRUNCATE, nhưng không có lý do để cấp.
--  * Vài hàm SECURITY DEFINER (kiểm tra quyền theo auth.uid()) vẫn cho anon gọi. Với anon chúng chỉ trả false/null, nhưng không cần mở.

-- 1. Bảng: bỏ quyền không dùng tới.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
-- anon (chưa đăng nhập) không đọc/ghi bảng nào, trừ bảng tra cứu công khai transition_defs.
revoke all on all tables in schema public from anon;
grant select on public.transition_defs to anon;

-- 2. Hàm kiểm tra quyền SECURITY DEFINER: chỉ người đã đăng nhập (kể cả ẩn danh của Supabase) mới gọi được, vì RLS cần chúng.
revoke all on function public.is_staff_of(text), public.is_lead_of(text), public.owns_case(uuid), public.staff_can_see_case(uuid),
  public.is_verified_customer(), public.verified_email() from public, anon;
grant execute on function public.is_staff_of(text), public.is_lead_of(text), public.owns_case(uuid), public.staff_can_see_case(uuid),
  public.is_verified_customer(), public.verified_email() to authenticated;

-- 3. Hàm trigger: không ai cần gọi trực tiếp. Quyền EXECUTE chỉ được kiểm khi tạo trigger, nên bỏ quyền không ảnh hưởng trigger đang chạy.
revoke all on function public.case_events_outcome(), public.demo_bank_defaults(), public.evidence_uploaded_event() from public, anon;

-- 3b. Hàm SECURITY DEFINER: đặt pg_temp cuối search_path. Không ghi rõ thì Postgres tìm bảng trong schema tạm trước,
--     theo khuyến cáo của tài liệu Postgres về SECURITY DEFINER.
do $$
declare r record; v_path text;
begin
  for r in
    select p.oid::regprocedure as fn,
      (select substring(c from 'search_path=(.*)') from unnest(p.proconfig) c where c like 'search_path=%') as path
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
  loop
    v_path := coalesce(nullif(r.path, ''), 'public');
    if v_path !~ 'pg_temp' then
      execute format('alter function %s set search_path = %s, pg_temp', r.fn, v_path);
    end if;
  end loop;
end $$;

-- 4. Đối tượng tạo sau này bởi postgres không tự cấp cho anon nữa.
alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke truncate, references, trigger on tables from authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from public, anon;

-- 5. Giới hạn 5 tệp bằng chứng mỗi hồ sơ ở server (trước đây chỉ trình duyệt kiểm).
--    Khoá dòng hồ sơ để hai lần tải cùng lúc không vượt giới hạn.
create or replace function public.evidence_limit() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform 1 from public.cases where id = new.case_id for update;
  if (select count(*) from public.evidence where case_id = new.case_id) >= 5 then
    raise exception 'evidence_limit' using errcode = 'P0001', hint = 'Mỗi hồ sơ tải tối đa 5 tệp.';
  end if;
  return new;
end $$;
revoke all on function public.evidence_limit() from public, anon;
drop trigger if exists evidence_limit on public.evidence;
create trigger evidence_limit before insert on public.evidence for each row execute function public.evidence_limit();
