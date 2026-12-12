import type { CaseState } from "./case-state";

/**
 * "Ai làm tiếp" cho trang hồ sơ của khách. Hàm thuần, chỉ đọc trạng thái đã có:
 * không thêm trạng thái mới, không đoán thời hạn.
 */
export interface NextStep {
  who: "customer" | "bank" | "none";
  title: string;
  body: string;
}

export function nextStepFor(state: CaseState, opts: { bankName: string; infoAnswered?: boolean }): NextStep {
  const bank = opts.bankName;
  switch (state) {
    case "draft":
      return { who: "customer", title: "Bạn: gửi hồ sơ", body: "Hồ sơ còn là nháp, chưa ai thấy. Hoàn tất các bước khai báo để gửi lên Kịp." };
    case "submitted_to_kip":
      return { who: "bank", title: `${bank}: xem và quyết định có tiếp nhận không`, body: "Bạn không cần làm gì thêm trên Kịp lúc này. Nếu chưa gọi ngân hàng, hãy gọi và đọc mã hồ sơ." };
    case "info_requested":
      return opts.infoAnswered
        ? { who: "bank", title: `${bank}: xem phần bổ sung của bạn`, body: "Bạn đã trả lời. Ngân hàng sẽ cập nhật ở đây khi xem xong." }
        : { who: "customer", title: "Bạn: trả lời phần ngân hàng cần bổ sung", body: "Xem mục “Việc của bạn” ngay bên dưới. Mục nào không có, hãy ghi “Tôi không có”." };
    case "accepted_by_bank":
      return { who: "bank", title: `${bank}: quyết định bước tiếp theo`, body: "Ví dụ gửi yêu cầu hỗ trợ sang ngân hàng nhận tiền, hoặc hỏi bạn thêm. Bạn không cần làm gì cho tới khi có cập nhật." };
    case "interbank_request_recorded":
    case "response_recorded":
      return { who: "bank", title: `${bank}: theo dõi phản hồi từ ngân hàng nhận tiền`, body: "Kết quả do ngân hàng nhận tiền quyết định. Kịp không biết trước và không hứa lấy lại được tiền." };
    case "declined_by_bank":
      return { who: "none", title: "Hồ sơ chưa được tiếp nhận", body: "Lý do ở dòng thời gian bên dưới. Bạn có thể gọi ngân hàng để hỏi thêm." };
    case "closed":
      return { who: "none", title: "Không còn việc nào trên Kịp", body: "Hồ sơ đã đóng. Bạn vẫn xem lại và tải bản tóm tắt được." };
  }
}
