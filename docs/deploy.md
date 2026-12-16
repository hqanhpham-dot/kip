# Deploy

## Supabase (database, đăng nhập, lưu tệp)

1. Tạo project `kip`, vùng Southeast Asia (Singapore), gói Free. Lưu mật khẩu database ở trình quản lý mật khẩu.
2. Lấy chuỗi kết nối: nút **Connect** → **Session pooler** → URI (thay `[YOUR-PASSWORD]`).
3. GitHub repo → Settings → Secrets and variables → Actions → New repository secret: tên `SUPABASE_DB_URL`, giá trị là chuỗi trên.
4. GitHub → Actions → **Database migrate** → Run workflow. Chạy lại an toàn: migration đã áp sẽ được bỏ qua.

> **Không chạy `supabase db push` trên prod.** Prod ghi migration đã áp trong bảng `public._kip_migrations` (đủ 001 đến 018 ngày 16/12/2026), còn bảng lịch sử của Supabase CLI chỉ ghi 001 đến 011 vì từ 012 trở đi được áp bằng `scripts/migrate.sh` hoặc từng file trong một transaction. `db push` sẽ cố áp lại 012 trở đi. Kiểm tra trước khi áp: `select name from public._kip_migrations order by name;`

## Vercel (web)

1. Add New → Project → Import repo `kip`.
2. Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`: Supabase → Project Settings → Data API → Project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase → Project Settings → API Keys → Publishable key
3. Deploy. Mỗi lần đẩy lên `main`, Vercel tự deploy lại.

Khoá bí mật (`SUPABASE_SECRET_KEY`) chỉ thêm khi có job hệ thống cần (Phase 6), và chỉ đặt trong Vercel, không bao giờ có tiền tố `NEXT_PUBLIC_`.
