-- Chỉ chạy trên Supabase (tên tệp có "storage" nên test Postgres cục bộ bỏ qua).
-- Khách xoá tệp trong kho chỉ sau khi hàm delete_own_evidence đã xoá dòng bằng chứng (có kiểm trạng thái và ghi nhật ký).
create policy evidence_owner_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'evidence'
    and public.owns_case(((storage.foldername(name))[1])::uuid)
    and not exists (select 1 from public.evidence e where e.storage_path = name)
  );
