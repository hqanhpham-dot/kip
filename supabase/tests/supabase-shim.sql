-- CHỈ DÙNG CHO TEST CỤC BỘ / CI: giả lập phần tối thiểu của Supabase
-- (schema auth, auth.uid(), auth.jwt(), các role) để chạy migration trên Postgres thường.
-- Trên Supabase thật, những thứ này đã có sẵn; không chạy file này ở đó.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text);
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
$$;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(auth.jwt() ->> 'sub', '')::uuid;
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
-- Các cột auth.users mà job xoá dữ liệu demo dùng (có sẵn trên Supabase thật).
alter table auth.users add column if not exists is_anonymous boolean not null default true;
alter table auth.users add column if not exists created_at timestamptz not null default now();
alter table auth.users add column if not exists last_sign_in_at timestamptz;
