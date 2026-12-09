-- Dòng thời gian của khách: ghi cả lúc tải bằng chứng lên (trước đây chỉ ghi lúc xoá).
-- Chỉ ghi khi hồ sơ đã gửi (không ghi lúc còn là nháp).
create or replace function public.evidence_uploaded_event()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.cases c where c.id = new.case_id and c.state <> 'draft') then
    insert into public.case_events (case_id, event, actor_kind, actor_user_id, customer_text, payload)
    values (new.case_id, 'evidence.uploaded', 'customer', new.uploaded_by, 'Bạn đã tải lên một tệp bằng chứng.',
            jsonb_build_object('evidence_id', new.id, 'kind', new.kind));
  end if;
  return new;
end $$;

create trigger evidence_uploaded_event after insert on public.evidence
  for each row execute function public.evidence_uploaded_event();
