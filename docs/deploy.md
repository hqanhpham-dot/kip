# Deploy

## Supabase (database, đăng nhập, lưu tệp)

1. Tạo project `kip`, vùng Southeast Asia (Singapore), gói Free. Lưu mật khẩu database ở trình quản lý mật khẩu.
2. Lấy chuỗi kết nối: nút **Connect** → **Session pooler** → URI (thay `[YOUR-PASSWORD]`).
3. GitHub repo → Settings → Secrets and variables → Actions → New repository secret: tên `SUPABASE_DB_URL`, giá trị là chuỗi trên.
4. GitHub → Actions → **Database migrate** → Run workflow. Chạy lại an toàn: migration đã áp sẽ được bỏ qua.

## Vercel (web)

1. Add New → Project → Import repo `kip`.
2. Environment Variables:
   - `NEXT_PUBLIC_SUPABASE_URL`: Supabase → Project Settings → Data API → Project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase → Project Settings → API Keys → Publishable key
3. Deploy. Mỗi lần đẩy lên `main`, Vercel tự deploy lại.

Khoá bí mật (`SUPABASE_SECRET_KEY`) chỉ thêm khi có job hệ thống cần (Phase 6), và chỉ đặt trong Vercel, không bao giờ có tiền tố `NEXT_PUBLIC_`.
