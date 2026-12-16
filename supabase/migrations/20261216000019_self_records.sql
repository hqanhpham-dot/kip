-- 019: Khách tự ghi việc mình đã làm (đã gọi ngân hàng, đã báo công an, mã tham chiếu, ghi chú),
-- để dòng thời gian không đứng im khi ngân hàng không phản hồi trên Kip.
-- Câu chữ do DB dựng từ loại việc; ghi chú tự do bị kiểm số thẻ và câu cấm. Không đổi trạng thái hồ sơ.

create or replace function public.record_self_action(p_case uuid, p_kind text, p_note text default null)
returns bigint language plpgsql security definer set search_path = public, pg_temp as $$
declare c public.cases%rowtype; v_note text; v_text text; v_id bigint; v_count int;
begin
  select * into c from public.cases where id = p_case;
  if not found then raise exception 'case_not_found' using errcode = 'P0002'; end if;
  if c.customer_user_id is distinct from auth.uid() or not public.is_verified_customer() or c.state = 'draft' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  v_note := nullif(btrim(coalesce(p_note, '')), '');
  if v_note is not null and length(v_note) > 300 then raise exception 'note_too_long' using errcode = 'P0001'; end if;
  if v_note is not null and public.has_card_number(v_note) then raise exception 'card_number' using errcode = 'P0001'; end if;
  v_text := case p_kind
    when 'called_bank' then 'You called your bank''s hotline.'
    when 'reported_police' then 'You reported it to the police.'
    when 'bank_reference' then 'Your bank gave you a reference.'
    when 'note' then 'Your note.'
    else null end;
  if v_text is null then raise exception 'bad_kind' using errcode = '22023'; end if;
  if p_kind in ('bank_reference', 'note') and v_note is null then raise exception 'note_required' using errcode = 'P0001'; end if;
  if v_note is not null then v_text := rtrim(v_text, '.') || ': ' || v_note; end if;
  if public.banned_phrase(v_text, true) is not null then raise exception 'banned_phrase' using errcode = 'P0001'; end if;
  select count(*) into v_count from public.case_events where case_id = c.id and event = 'customer.self_record';
  if v_count >= 30 then raise exception 'too_many' using errcode = 'P0001'; end if;
  insert into public.case_events (case_id, event, actor_kind, actor_user_id, from_state, to_state, manual_record,
                                  visible_to_customer, customer_text, payload)
  values (c.id, 'customer.self_record', 'customer', auth.uid(), c.state, c.state, false,
          true, v_text, jsonb_build_object('kind', p_kind, 'note', v_note))
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.record_self_action(uuid, text, text) from public, anon;
grant execute on function public.record_self_action(uuid, text, text) to authenticated;
