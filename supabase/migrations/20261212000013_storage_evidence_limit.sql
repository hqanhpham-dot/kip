-- Chỉ chạy trên Supabase (cần schema storage).
-- Tệp được tải lên kho trước khi ghi dòng bằng chứng, nên giới hạn 5 tệp cũng phải đặt ở kho:
-- nếu không, một khách đã xác minh có thể tải vô hạn tệp vào thư mục hồ sơ của mình mà không ghi dòng nào.
create or replace function public.evidence_object_count(p_case uuid) returns int
language sql stable security definer set search_path = storage, public, pg_temp as $$
  select count(*)::int from storage.objects o
  where o.bucket_id = 'evidence' and (storage.foldername(o.name))[1] = p_case::text;
$$;
revoke all on function public.evidence_object_count(uuid) from public, anon;
grant execute on function public.evidence_object_count(uuid) to authenticated;

-- Giữ nguyên các điều kiện cũ (migration 002), thêm điều kiện số tệp.
drop policy if exists evidence_owner_upload on storage.objects;
create policy evidence_owner_upload on storage.objects for insert to authenticated
  with check (
    bucket_id = 'evidence'
    and public.is_verified_customer()
    and public.owns_case(((storage.foldername(name))[1])::uuid)
    and public.evidence_object_count(((storage.foldername(name))[1])::uuid) < 5
  );
