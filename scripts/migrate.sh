#!/usr/bin/env bash
# Áp các migration chưa chạy lên database Supabase. Mỗi file chạy trong một transaction.
# Cần biến SUPABASE_DB_URL (chuỗi kết nối Session pooler). Không in chuỗi này ra log.
set -euo pipefail
: "${SUPABASE_DB_URL:?Thiếu SUPABASE_DB_URL}"
PSQL=(psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -q -X)

"${PSQL[@]}" <<'SQL'
create table if not exists public._kip_migrations (name text primary key, applied_at timestamptz not null default now());
alter table public._kip_migrations enable row level security;
revoke all on public._kip_migrations from anon, authenticated;
SQL

for f in $(ls supabase/migrations/*.sql | sort); do
  name=$(basename "$f")
  done_already=$("${PSQL[@]}" -tA -c "select 1 from public._kip_migrations where name = '$name'")
  if [ "$done_already" = "1" ]; then echo "Bỏ qua (đã chạy): $name"; continue; fi
  echo "Đang áp: $name"
  "${PSQL[@]}" -1 -f "$f" -c "insert into public._kip_migrations (name) values ('$name')"
done
echo "Xong."
