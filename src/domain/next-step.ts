import type { CaseState } from "./case-state";
import { type Lang, tFor } from "@/lib/i18n";

/**
 * "Ai làm tiếp" cho trang hồ sơ của khách. Hàm thuần, chỉ đọc trạng thái đã có:
 * không thêm trạng thái mới, không đoán thời hạn.
 */
export interface NextStep {
  who: "customer" | "bank" | "none";
  title: string;
  body: string;
}

export interface NextStepContext {
  bankName: string;
  infoAnswered?: boolean;
  /** Khách đã yêu cầu rút hồ sơ và ngân hàng chưa phản hồi. */
  withdrawPending?: boolean;
  /** Hạn bổ sung do ngân hàng đặt (YYYY-MM-DD) đã qua so với hôm nay. */
  infoOverdue?: boolean;
  /** Mã lý do từ chối tiếp nhận (T3). */
  declineReason?: string | null;
}

export function nextStepFor(state: CaseState, opts: NextStepContext, lang: Lang = "en"): NextStep {
  const bank = opts.bankName;
  const t = tFor(lang);
  if (opts.withdrawPending && state !== "closed" && state !== "declined_by_bank" && state !== "draft") {
    return { who: "bank", title: t(`${bank}: review your request to withdraw`, `${bank}: xem yêu cầu rút vụ việc của bạn`), body: t("The bank decides whether to close the case or talk to you first. You will see the update here. If you change your mind, send a message below.", "Ngân hàng sẽ quyết định đóng vụ việc hay trao đổi với bạn trước. Bạn sẽ thấy cập nhật ở đây. Nếu đổi ý, hãy gửi tin nhắn ở bên dưới.") };
  }
  switch (state) {
    case "draft":
      return { who: "customer", title: t("You: send the case", "Bạn: gửi vụ việc"), body: t("This case is still a draft and nobody can see it. Finish the steps to send it to Kip.", "Vụ việc vẫn là bản nháp và chưa ai thấy. Làm nốt các bước để gửi lên Kip.") };
    case "submitted_to_kip":
      return { who: "bank", title: t(`${bank}: review and decide whether to accept`, `${bank}: xem và quyết định có tiếp nhận không`), body: t("You don't need to do anything on Kip right now. If you haven't called your bank yet, call them and read out your case code.", "Lúc này bạn không cần làm gì trên Kip. Nếu chưa gọi ngân hàng, hãy gọi và đọc mã vụ việc của bạn.") };
    case "info_requested":
      return opts.infoAnswered
        ? { who: "bank", title: t(`${bank}: review the information you sent`, `${bank}: xem thông tin bạn đã gửi`), body: t("You have answered. The bank will update this page once they have reviewed it.", "Bạn đã trả lời. Ngân hàng sẽ cập nhật trang này sau khi xem xong.") }
        : opts.infoOverdue
          ? { who: "customer", title: t("You: answer the bank's questions", "Bạn: trả lời câu hỏi của ngân hàng"), body: t("The bank's deadline has passed, but you can still send on Kip. Send what you have, then call the bank to say you have sent it.", "Đã quá hạn ngân hàng đặt, nhưng bạn vẫn gửi được trên Kip. Gửi những gì bạn có, rồi gọi ngân hàng báo là đã gửi.") }
          : { who: "customer", title: t("You: answer the bank's questions", "Bạn: trả lời câu hỏi của ngân hàng"), body: t("See “Your to-do” just below. For anything you don't have, press “I don't have this”.", "Xem mục “Việc bạn cần làm” ngay bên dưới. Mục nào bạn không có, bấm “Tôi không có”.") };
    case "accepted_by_bank":
      return { who: "bank", title: t(`${bank}: decide the next step`, `${bank}: quyết định bước tiếp theo`), body: t("For example, ask the receiving bank for support, or ask you for more. You don't need to do anything until there is an update.", "Ví dụ: đề nghị ngân hàng nhận tiền hỗ trợ, hoặc hỏi bạn thêm thông tin. Bạn chưa cần làm gì cho đến khi có cập nhật.") };
    case "interbank_request_recorded":
    case "response_recorded":
      return { who: "bank", title: t(`${bank}: follow up with the receiving bank`, `${bank}: theo dõi với ngân hàng nhận tiền`), body: t("The receiving bank decides the outcome. Kip cannot know it in advance and does not promise your money back.", "Kết quả do ngân hàng nhận tiền quyết định. Kip không biết trước kết quả và không hứa lấy lại tiền cho bạn.") };
    case "declined_by_bank":
      // Theo Quyết định 71/QĐ-HHNH, ngân hàng của nạn nhân (nơi mở tài khoản đã chuyển tiền) là nơi tiếp nhận.
      return opts.declineReason === "not_customer"
        ? { who: "customer", title: t("You: report to the bank that holds the account you paid from", "Bạn: báo cho ngân hàng giữ tài khoản bạn đã dùng để chuyển tiền"), body: t(`${bank} says you are not their customer. Call the official hotline of the bank that holds the account you sent the money from.`, `${bank} cho biết bạn không phải khách hàng của họ. Hãy gọi tổng đài chính thức của ngân hàng giữ tài khoản bạn đã dùng để chuyển tiền.`) }
        : { who: "none", title: t("The case was not accepted", "Vụ việc không được tiếp nhận"), body: t("The reason is in the timeline below. You can call the bank to ask more.", "Lý do nằm trong dòng thời gian bên dưới. Bạn có thể gọi ngân hàng để hỏi thêm.") };
    case "closed":
      return { who: "none", title: t("Nothing left to do on Kip", "Không còn việc gì trên Kip"), body: t("The case is closed. You can still view it and download the summary.", "Vụ việc đã đóng. Bạn vẫn xem được và tải được bản tóm tắt.") };
  }
}
