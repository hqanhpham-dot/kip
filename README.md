# Kịp

**Báo sớm, kể đủ, theo dõi rõ.**

Kịp giúp người vừa chuyển tiền cho kẻ lừa đảo ghi lại sự việc, giữ bằng chứng, gửi hồ sơ và theo dõi ngân hàng của họ tiếp nhận, xử lý. Hướng sản phẩm là B2B2C: khách khai hồ sơ, nhân viên ngân hàng xử lý trên cùng một dữ liệu và một dòng thời gian.

> **Đây là bản demo portfolio.** Mọi ngân hàng trong app là mô phỏng, dữ liệu mẫu là giả, email chỉ vào hộp thư mô phỏng. Kịp không phong toả tài khoản, không giữ hay lấy lại tiền, không kết nối ngân hàng thật nào và chưa được đánh giá tuân thủ pháp lý.

Bản chạy: https://kip-navy.vercel.app (không cho máy tìm kiếm lập chỉ mục). Giao diện có hai ngôn ngữ, tiếng Việt và tiếng Anh (từ 2026-12-16). Nút VI | EN ở thanh trên cùng; lần đầu vào, trang chọn theo ngôn ngữ của trình duyệt. Tài liệu trong repo viết tiếng Việt.

## Hai lớp: hướng dẫn thật và demo

- **Hướng dẫn an toàn là thật** (`/`, `/urgent`, `/after`, `/about`): việc cần làm trong 30 phút đầu, tổng đài chính thức của 10 ngân hàng lớn (lấy từ trang chính thức, ghi ngày kiểm trong `src/lib/hotlines.ts`), cách báo công an (trực tiếp hoặc VNeID), việc nên và không nên làm trong 24 giờ đầu, cảnh báo lừa đảo "lấy lại tiền". Banner ghi "Kip is a portfolio project…".
- **Khai hồ sơ và màn nhân viên là demo** (`/report`, `/case`, `/staff`, `/inbox`, `/reopen`): banner "Simulation: no bank or police receives cases filed here." Gửi hồ sơ cho Kip không báo cho ngân hàng hay công an; câu này có ở form, trang hồ sơ và trang chủ.

## Hai hành trình chính

**Khách**
1. `/urgent`: việc cần làm ngay. Gọi tổng đài chính thức (có danh sách số, app không tự gọi), khoá dịch vụ nếu lộ OTP, lưu bằng chứng, báo công an. `/after`: báo công an và 24 giờ đầu.
2. `/report`: khai 6 bước (giao dịch → tài khoản nhận → chuyện đã xảy ra → xem lại → email và mã 6 số). Nháp lưu trên máy 24 giờ. Mục nào không biết thì để "Chưa biết". `?sample=1` điền sẵn dữ liệu mẫu.
3. `/case/[id]`: hai mốc trạng thái (Kịp / ngân hàng), thẻ "ai làm tiếp", dòng thời gian, bằng chứng, trao đổi, trả lời yêu cầu bổ sung. Khách tự ghi việc đã làm (đã gọi ngân hàng, đã báo công an, mã tham chiếu, ghi chú) qua hàm `record_self_action` (migration 019), để dòng thời gian không đứng im khi ngân hàng không phản hồi. Việc tự ghi không đổi trạng thái và không vào hàng chờ của nhân viên.
4. `/case/[id]/summary`: bản tóm tắt do khách tự lập, in ra PDF hoặc tải .txt. Ghi rõ không phải giấy tờ của ngân hàng.
5. `/reopen`: mở hồ sơ trên máy khác bằng mã khôi phục. `/inbox`: hộp thư mô phỏng.

**Nhân viên ngân hàng (mô phỏng)**
1. `/staff`: hàng chờ theo "ai phải làm", tìm kiếm, lọc người phụ trách, ngưỡng chờ nội bộ.
2. `/staff/[id]`: tổng quan → giao dịch (đủ trường Mẫu 01 chưa) → bằng chứng → hồ sơ liên quan cùng ngân hàng → trao đổi với khách → lịch sử → hành động. Nhận/trả hồ sơ, đổi ưu tiên kèm lý do, báo trưởng nhóm kèm lý do, ghi chú nội bộ, chuyển trạng thái có hộp thoại xác nhận.
3. `/staff/metrics`: số liệu tổng quan. `/staff/settings`: vai (nhân viên, trưởng nhóm, quản trị) và ngưỡng chờ.

Thử nhanh: trang chủ → "Thử bản demo trong 3 phút". Đổi vai ở cột trái (máy tính) hoặc thanh trên cùng (điện thoại) của màn nhân viên. Đặt lại demo ở `/about`.

## Kiến trúc

- **Next.js 16 (App Router, `cacheComponents`)**, React 19, TypeScript, Tailwind 4. Giao diện khách theo hướng mobile-first, khung nhân viên dày thông tin, bo góc nhỏ.
- **Supabase**: Postgres với RLS, đăng nhập ẩn danh, kho tệp riêng tư `evidence` (JPG/PNG/PDF, ≤10 MB, link ký 10 phút), Turnstile captcha khi mở phiên.
- **Mỗi người xem một ngân hàng mô phỏng riêng** (`start_demo()`, 5 hồ sơ mẫu). RLS cô lập dữ liệu giữa người xem.
- **Máy trạng thái 8 bước, 10 chuyển đổi** (`draft → submitted_to_kip → accepted_by_bank → info_requested / declined_by_bank → interbank_request_recorded → response_recorded → closed`), chỉ đổi qua hàm DB `transition_case`. `case_events` và `case_messages` chỉ được thêm, không sửa, không xoá. Bản TS ở `src/domain/case-state.ts`, có test so khớp với DB.
- Câu chữ cấm ("đã phong toả", "đã giữ tiền"…) bị chặn cả ở TS và SQL.
- **Xoá dữ liệu 30 ngày**: cron Vercel gọi `/api/cron/purge` (cần `CRON_SECRET`) lúc 20:00 UTC mỗi ngày.

Mã nguồn: `src/app` (trang), `src/components`, `src/domain` (luật nghiệp vụ thuần), `src/lib` (Supabase, định dạng, tóm tắt), `supabase/migrations` (19 migration), `e2e/` (Playwright).

## Chạy trên máy

Cần Node 22, Docker và Supabase CLI.

```bash
npm ci
npx supabase start -x vector,imgproxy,logflare,supavisor,mailpit,edge-runtime,studio,postgres-meta
npx supabase status -o env     # lấy URL và khoá cục bộ
cp .env.example .env.local     # điền NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, CRON_SECRET
npm run dev
```

## Biến môi trường

| Biến | Nơi đặt | Bắt buộc | Dùng cho |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | client + server | có | địa chỉ dự án Supabase |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | client + server | có | khoá công khai, mọi truy vấn chịu RLS |
| `SUPABASE_SECRET_KEY` | chỉ server | có (cho job xoá) | job xoá dữ liệu 30 ngày |
| `CRON_SECRET` | chỉ server | có (cho job xoá) | xác thực cron |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | client | không | bật captcha. Secret Key dán trong Supabase Auth, không đặt ở app |
| `NEXT_PUBLIC_SITE_URL` | client | không | địa chỉ gốc cho ảnh chia sẻ |

`npm run check:secrets` kiểm tra bản build không lộ khoá bí mật.

## Kiểm tra

```bash
npm run lint && npm run typecheck
npm test               # luật nghiệp vụ, câu chữ cấm, tóm tắt hồ sơ, việc tiếp theo
npm run test:db        # RLS và máy trạng thái trên Postgres 16 (cổng 54329)
npm run build && npm run check:secrets
npx next start -p 3100 & KIP_E2E_URL=http://127.0.0.1:3100 npm run test:e2e   # cần Supabase cục bộ
```

E2E chạy trên màn 390px và 1280px: khai hồ sơ, mã 6 số, tải bằng chứng, tiếp nhận, hỏi thêm, trả lời, đóng hồ sơ, bản tóm tắt, trang khẩn cấp, đặt lại demo. CI (GitHub Actions) chạy toàn bộ ở mỗi PR.

## Triển khai

1. Tạo dự án Supabase **mới**, áp các file trong `supabase/migrations` theo thứ tự, bật **Anonymous sign-ins**. Với dự án prod hiện có, không dùng `supabase db push`: xem `docs/deploy.md`.
2. Tạo dự án Vercel từ repo, đặt các biến ở bảng trên cho Production. Vercel tự build nhánh `main`.
3. Tuỳ chọn captcha: đặt `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, triển khai lại, **sau đó** bật Turnstile trong Supabase Auth → Attack Protection với Secret Key. Làm ngược thứ tự sẽ chặn mọi phiên mới.
4. Kiểm tra: `/api/health` trả ok; `/api/cron/purge` không có khoá trả 401.

## Bảo mật

- RLS bật trên mọi bảng; anon (chưa đăng nhập) chỉ đọc bảng tra cứu `transition_defs`. Không cấp TRUNCATE/REFERENCES/TRIGGER cho anon, authenticated (migration 012, có test `supabase/tests/privileges.test.ts`).
- Hàm SECURITY DEFINER đều cố định `search_path` với `pg_temp` đứng cuối và không cho anon gọi.
- Tệp bằng chứng: JPG/PNG/PDF, ≤10 MB (giới hạn của bucket), tối đa 5 tệp mỗi hồ sơ ở cả bảng `evidence` lẫn kho tệp (migration 012, 013); trình duyệt kiểm thêm đầu tệp.
- CSP chỉ mở Supabase của dự án và Cloudflare Turnstile (`src/lib/csp.ts`). `script-src` còn `'unsafe-inline'` vì Next.js chèn script khởi động; bỏ được cần nonce và dựng trang động.
- Nháp trên máy không chứa tên, email; chọn "Máy dùng chung" thì không lưu nháp; nháp hỏng hoặc quá 24 giờ bị xoá khi mở bất kỳ trang nào.
- CI ghim Actions theo commit SHA. Workflow `Database migrate` chỉ chạy từ `main` trong environment `production`: đặt secret `SUPABASE_DB_URL` ở environment đó và bật người duyệt.

## Giới hạn đã biết

- Không có ngân hàng thật, không gửi email thật, không tích hợp NAPAS hay kênh liên ngân hàng nào.
- Các mốc T+1/T+3 của quy trình ngân hàng chưa được xác nhận nghiệp vụ, nên app không đếm ngược hạn chính thức. Ngưỡng chờ nhân viên thấy là ngưỡng nội bộ của demo.
- Hồ sơ liên quan chỉ khớp trong cùng một ngân hàng mô phỏng. Không có danh sách đen công khai, không gắn nhãn ai là kẻ lừa đảo.
- 4 số cuối tài khoản người gửi vẫn bắt buộc (cột DB không cho trống).
- Captcha chặn trình duyệt tự động, nên E2E trên bản chạy thật cần người bấm. E2E trong CI chạy trên Supabase cục bộ không bật captcha.
- Chưa phỏng vấn người dùng thật; nhân vật và giả định trong tài liệu sản phẩm là giả thuyết.
- Chưa ngân hàng nào dùng Kip, nên các mốc phía ngân hàng chỉ đổi khi người xem tự đóng vai nhân viên. Lợi ích cho ngân hàng ở trang chủ là giả định thiết kế.
- Số tổng đài có thể đổi: kiểm lại theo trang chính thức trước mỗi lần chia sẻ demo.
