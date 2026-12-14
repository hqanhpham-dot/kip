-- Báo trưởng nhóm (escalation). Nhân viên đánh dấu hồ sơ cần trưởng nhóm xem, kèm lý do; trưởng nhóm ghi lại đã xử lý.
-- Trạng thái "đang báo" suy ra từ nhật ký sự kiện (sự kiện cuối giữa case.escalated và case.escalation_resolved),
-- nên không thêm cột vào bảng cases mà khách đọc được. Cả hai sự kiện đều ẩn với khách.
-- Đây là quy trình nội bộ của Kịp, không phải quy định của NHNN hay ngân hàng nào.

create or replace function public.escalation_open(p_case uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select e.event = 'case.escalated' from public.case_events e
                   where e.case_id = p_case and e.event in ('case.escalated', 'case.escalation_resolved')
                   order by e.id desc limit 1), false);
$$;

create or replace function public.escalate_case(p_case uuid, p_reason text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.cases%rowtype; v_reason text := btrim(coalesce(p_reason, ''));
begin
  select * into c from public.cases where id = p_case for update;
  if not found then raise exception 'case_not_found' using errcode = 'P0002'; end if;
  if c.state in ('draft', 'closed', 'declined_by_bank') or not public.is_staff_of(c.bank_id) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(v_reason) < 5 then raise exception 'escalation_reason_required' using errcode = 'P0001'; end if;
  if char_length(v_reason) > 300 then raise exception 'escalation_reason_too_long' using errcode = 'P0001'; end if;
  if public.escalation_open(c.id) then raise exception 'already_escalated' using errcode = 'P0001'; end if;
  insert into public.case_events (case_id, event, actor_kind, actor_user_id, visible_to_customer, payload)
  values (c.id, 'case.escalated', 'bank_staff', auth.uid(), false, jsonb_build_object('reason', v_reason));
end $$;

-- Chỉ trưởng nhóm hoặc quản trị ghi nhận đã xử lý, kèm ghi chú quyết định.
create or replace function public.resolve_escalation(p_case uuid, p_note text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.cases%rowtype; v_note text := btrim(coalesce(p_note, ''));
begin
  select * into c from public.cases where id = p_case for update;
  if not found then raise exception 'case_not_found' using errcode = 'P0002'; end if;
  if c.state = 'draft' or not public.is_lead_of(c.bank_id) then raise exception 'lead_required' using errcode = '42501'; end if;
  if not public.escalation_open(c.id) then raise exception 'no_open_escalation' using errcode = 'P0001'; end if;
  if char_length(v_note) < 5 then raise exception 'resolution_note_required' using errcode = 'P0001'; end if;
  if char_length(v_note) > 300 then raise exception 'resolution_note_too_long' using errcode = 'P0001'; end if;
  insert into public.case_events (case_id, event, actor_kind, actor_user_id, visible_to_customer, payload)
  values (c.id, 'case.escalation_resolved', 'bank_staff', auth.uid(), false, jsonb_build_object('note', v_note));
end $$;

revoke all on function public.escalation_open(uuid) from public, anon, authenticated;
revoke all on function public.escalate_case(uuid, text) from public, anon;
revoke all on function public.resolve_escalation(uuid, text) from public, anon;
grant execute on function public.escalate_case(uuid, text) to authenticated;
grant execute on function public.resolve_escalation(uuid, text) to authenticated;
