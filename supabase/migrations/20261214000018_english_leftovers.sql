-- 018: Phần chữ tiếng Việt còn sót sau 017.
-- 1) Thông báo lỗi của trigger nhật ký chỉ thêm (lấy nguyên định nghĩa hiện tại, chỉ thay chữ).
-- 2) Nhãn mốc tham khảo bỏ phần chú thích tiếng Việt.
-- 3) Dữ liệu mẫu của các phiên demo tạo trước 017 (chỉ các cột sửa được; case_events chỉ thêm nên giữ nguyên).

do $$
declare def text; newdef text;
begin
  select pg_get_functiondef(p.oid) into def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'forbid_change';
  if def is null then raise exception 'forbid_change not found'; end if;
  newdef := replace(def, 'case_events là nhật ký chỉ thêm: không được % ', 'case_events is append-only: % is not allowed');
  if newdef = def then raise exception 'forbid_change text not found'; end if;
  execute newdef;
end $$;

update public.deadline_rules set label = 'Stamped Form 01 reaches the receiving bank'
 where key = 'stamped_form_01' and label <> 'Stamped Form 01 reaches the receiving bank';

update public.banks set name = replace(replace(name, 'Ngân hàng ', 'Bank '), '(mô phỏng)', '(simulated)')
 where name like 'Ngân hàng _ (mô phỏng)';
update public.staff_members set display_name = 'Sample Staff' where display_name = 'Nhân viên Mẫu';
update public.case_transactions set receiving_bank = replace(replace(receiving_bank, 'Ngân hàng ', 'Bank '), '(mô phỏng)', '(simulated)')
 where receiving_bank like 'Ngân hàng _ (mô phỏng)';
update public.cases set
  contact_name = case when contact_name = 'Khách Mẫu' then 'Sample Customer' else contact_name end,
  owner_name = case when owner_name = 'Chủ Tài Khoản Mẫu' then 'Sample Account Holder' else owner_name end,
  description = case description
    when 'Được mời làm việc online, phải nạp tiền để nhận nhiệm vụ.' then 'Offered an online job, then told to pay money in to unlock tasks.'
    when 'Người gọi tự xưng công an yêu cầu chuyển tiền để xác minh.' then 'A caller claiming to be the police demanded a transfer to "verify" the account.'
    when 'Đặt cọc mua hàng trên mạng, người bán chặn liên lạc.' then 'Paid a deposit for an online purchase, then the seller blocked all contact.'
    when 'Nhóm đầu tư hứa lãi cao, không rút được tiền.' then 'An investment group promised high returns; the money cannot be withdrawn.'
    when 'Vay online, bị yêu cầu đóng phí giải ngân.' then 'Online loan that demanded a disbursement fee up front.'
    else description end
 where is_sample;

-- 4) Tên thương hiệu trong chữ tiếng Anh viết không dấu: "Kip" (giao diện đã đổi).
do $$
declare r record; newdef text;
begin
  for r in select p.oid, pg_get_functiondef(p.oid) as def
             from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.prokind = 'f' and pg_get_functiondef(p.oid) like '%Kịp%'
  loop
    newdef := replace(r.def, 'Kịp', 'Kip');
    execute newdef;
  end loop;
end $$;
