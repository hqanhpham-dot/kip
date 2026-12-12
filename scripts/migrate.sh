#!/usr/bin/env bash
# Áp các migration chưa chạy lên database Supabase. Mỗi file chạy trong một transaction cùng dòng ghi nhận.
# Cần biến SUPABASE_DB_URL (chuỗi kết nối Session pooler). Không in chuỗi này ra log.
# MIGRATIONS_DIR (tuỳ chọn, mặc định supabase/migrations) chỉ dùng để thử script trên thư mục khác.
set -euo pipefail
: "${SUPABASE_DB_URL:?Thiếu SUPABASE_DB_URL}"
dir="${MIGRATIONS_DIR:-supabase/migrations}"
PSQL=(psql "$SUPABASE_DB_URL" -v ON_ERROR_STOP=1 -q -X)

"${PSQL[@]}" <<'SQL'
create table if not exists public._kip_migrations (name text primary key, applied_at timestamptz not null default now());
alter table public._kip_migrations enable row level security;
revoke all on public._kip_migrations from anon, authenticated;
SQL

# Glob thay cho $(ls): không tách tên tệp theo khoảng trắng. Glob của bash đã xếp theo thứ tự chữ.
shopt -s nullglob
files=("$dir"/*.sql)
if [ "${#files[@]}" -eq 0 ]; then echo "Không có migration nào trong $dir" >&2; exit 1; fi

for f in "${files[@]}"; do
  name=$(basename -- "$f")
  # Chỉ nhận tên dạng 20261209000011_ten_file.sql. Tên lạ thì dừng, không đoán.
  if ! [[ "$name" =~ ^[0-9]{14}_[a-z0-9_]+\.sql$ ]]; then echo "Tên migration không hợp lệ, dừng: $name" >&2; exit 1; fi
  # Tên đi vào SQL qua biến psql :'name' (psql tự đặt dấu nháy), không ghép chuỗi.
  done_already=$("${PSQL[@]}" -tA -v name="$name" <<'SQL'
select 1 from public._kip_migrations where name = :'name';
SQL
)
  if [ "$done_already" = "1" ]; then echo "Bỏ qua (đã chạy): $name"; continue; fi
  echo "Đang áp: $name"
  # Một transaction: nội dung file + dòng ghi nhận. Lỗi ở đâu thì psql dừng (ON_ERROR_STOP) và transaction bị huỷ.
  {
    printf 'begin;\n'
    cat -- "$f"
    printf '\ninsert into public._kip_migrations (name) values (:%s);\ncommit;\n' "'name'"
  } | "${PSQL[@]}" -v name="$name"
done
echo "Xong."
