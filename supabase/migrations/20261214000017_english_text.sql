-- 017: Chuyển chữ khách/nhân viên thấy trong DB sang tiếng Anh (giao diện Kịp chuyển sang tiếng Anh).
-- Không đổi hành vi. Các hàm được lấy nguyên định nghĩa hiện tại (pg_get_functiondef, giữ SET search_path,
-- SECURITY DEFINER, quyền) rồi chỉ thay chuỗi chữ. Dữ liệu cũ trong case_events là nhật ký chỉ thêm nên giữ nguyên.

do $$
declare
  fn text;
  def text;
  newdef text;
  pair text[];
  pairs text[][] := array[
    -- start_demo: dữ liệu mẫu
    array['Được mời làm việc online, phải nạp tiền để nhận nhiệm vụ.', 'Offered an online job, then told to pay money in to unlock tasks.'],
    array['Người gọi tự xưng công an yêu cầu chuyển tiền để xác minh.', 'A caller claiming to be the police demanded a transfer to "verify" the account.'],
    array['Đặt cọc mua hàng trên mạng, người bán chặn liên lạc.', 'Paid a deposit for an online purchase, then the seller blocked all contact.'],
    array['Nhóm đầu tư hứa lãi cao, không rút được tiền.', 'An investment group promised high returns; the money cannot be withdrawn.'],
    array['Vay online, bị yêu cầu đóng phí giải ngân.', 'Online loan that demanded a disbursement fee up front.'],
    array['Hồ sơ đã được gửi lên Kịp. Ngân hàng chưa xác nhận tiếp nhận.', 'Your case has been sent to Kịp. The bank has not confirmed it yet.'],
    array['Ngân hàng mô phỏng đã tiếp nhận.', 'The simulated bank accepted your case.'],
    array['Nhân viên đã ghi nhận bước gửi yêu cầu hỗ trợ.', 'Staff recorded sending the support request.'],
    array['Ngân hàng mô phỏng cần bạn bổ sung: số tài khoản nhận tiền.', 'The simulated bank needs more from you: the receiving account number.'],
    array['Chủ Tài Khoản Mẫu', 'Sample Account Holder'],
    array['Khách Mẫu', 'Sample Customer'],
    array['Nhân viên Mẫu', 'Sample Staff'],
    array['Ngân hàng A (mô phỏng)', 'Bank A (simulated)'],
    array['Ngân hàng B (mô phỏng)', 'Bank B (simulated)'],
    array['Ngân hàng C (mô phỏng)', 'Bank C (simulated)'],
    array['Ngân hàng D (mô phỏng)', 'Bank D (simulated)'],
    -- request_email_code: thư mô phỏng
    array['[Bản mô phỏng] Mã xác minh email Kịp', '[Simulation] Your Kịp email verification code'],
    array['Mã xác minh của bạn là ', 'Your verification code is '],
    array['. Mã hết hạn sau 10 phút. Đừng đọc mã này cho bất kỳ ai, kể cả người tự xưng là nhân viên ngân hàng hay Kịp. ', '. It expires in 10 minutes. Do not read this code to anyone, including people who say they are from a bank or from Kịp. '],
    array['Mã này chỉ xác minh email liên hệ, không xác minh danh tính hay chủ tài khoản.', 'This code only verifies your contact email. It does not verify your identity or account ownership.'],
    -- nhật ký khách thấy
    array['Bạn đã xoá một tệp bằng chứng.', 'You deleted an evidence file.'],
    array['Bạn đã tạo mã khôi phục mới. Mã cũ (nếu có) hết hiệu lực.', 'You created a new recovery code. Any old code no longer works.'],
    array['Hồ sơ đã được mở lại trên một trình duyệt khác bằng mã khôi phục.', 'The case was reopened in another browser with a recovery code.'],
    array['Bạn đã tải lên một tệp bằng chứng.', 'You uploaded an evidence file.'],
    array['Mỗi hồ sơ tải tối đa 5 tệp.', 'Each case can hold up to 5 files.']
  ];
begin
  foreach fn in array array['start_demo', 'request_email_code', 'delete_own_evidence', 'issue_recovery_code',
                            'redeem_recovery_code', 'evidence_uploaded_event', 'evidence_limit'] loop
    select pg_get_functiondef(p.oid) into def
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = fn;
    if def is null then raise exception 'function % not found', fn; end if;
    newdef := def;
    foreach pair slice 1 in array pairs loop
      newdef := replace(newdef, pair[1], pair[2]);
    end loop;
    if newdef = def then raise exception 'no text changed in %', fn; end if;
    execute newdef;
  end loop;
end $$;

-- Câu cấm: giữ các mẫu tiếng Việt, thêm mẫu tiếng Anh tương ứng (bản phía server của src/domain/banned-phrases.ts).
create or replace function public.banned_phrase(p_text text, p_accepted boolean)
returns text language plpgsql immutable set search_path = public, pg_temp as $$
declare t text := lower(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'));
begin
  if t ~ '(đã|được) (phong ?to[aả]|phong ?tỏa|tạm khoá|tạm khóa)' then return 'frozen'; end if;
  if t ~ '\m(has been|have been|was|were|is|are) (temporarily )?(frozen|locked|put on hold)' then return 'frozen'; end if;
  if t ~ '(đã|được) giữ (lại )?(tiền|khoản tiền|số tiền)' then return 'money_held'; end if;
  if t ~ '\m(funds|money|amount) (has been|have been|was|were|is|are) (held|secured|retained)' then return 'money_held'; end if;
  if t ~ '(sẽ|chắc chắn) (lấy lại|thu hồi|hoàn lại)' then return 'will_recover'; end if;
  if t ~ '\m(will|guaranteed to|certainly) get (your |the )?(money|funds) back' or t ~ '\m(money|funds) will be (recovered|refunded|returned)' or t ~ '\mguaranteed (refund|recovery)' then return 'will_recover'; end if;
  if t ~ '(đã|được) (lấy lại|thu hồi|hoàn trả|hoàn lại) (được )?(tiền|khoản|số tiền)' then return 'recovered'; end if;
  if t ~ '\m(money|funds|amount) (has been|have been|was|were) (recovered|returned|refunded)' then return 'recovered'; end if;
  if not p_accepted and t ~ 'đã gửi (tới|đến|sang|cho) ngân hàng' then return 'sent_to_bank'; end if;
  if not p_accepted and t ~ '\m(sent|forwarded|submitted) to (the |your )?bank\M' then return 'sent_to_bank'; end if;
  return null;
end $$;

update public.deadline_rules set label = 'Stamped Form 01 (Mẫu 01) reaches the receiving bank' where key = 'stamped_form_01' and label = 'Bản Mẫu 01 có dấu tới ngân hàng nhận';
update public.deadline_rules set label = 'Police document reaches the receiving bank' where key = 'police_document' and label = 'Giấy tờ công an tới ngân hàng nhận';

