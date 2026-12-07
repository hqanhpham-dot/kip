-- Chỉ chạy trên Supabase (cần schema storage). Không chạy trong test Postgres cục bộ;
-- quyền tệp được kiểm tra lại bằng test tích hợp khi có dự án Supabase (Phase 6–7).
-- Bucket riêng tư cho chứng cứ; đường dẫn: <case_id>/<tên tệp>. Link ký hết hạn 10 phút (đặt ở app).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('evidence', 'evidence', false, 10485760, array['image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

create policy evidence_owner_upload on storage.objects for insert to authenticated
  with check (
    bucket_id = 'evidence'
    and public.is_verified_customer()
    and public.owns_case(((storage.foldername(name))[1])::uuid)
  );

create policy evidence_read on storage.objects for select to authenticated
  using (
    bucket_id = 'evidence'
    and (public.owns_case(((storage.foldername(name))[1])::uuid)
         or public.staff_can_see_case(((storage.foldername(name))[1])::uuid))
  );
