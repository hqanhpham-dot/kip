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

export function nextStepFor(state: CaseState, opts: NextStepContext): NextStep {
  const bank = opts.bankName;
  if (opts.withdrawPending && state !== "closed" && state !== "declined_by_bank" && state !== "draft") {
    return { who: "bank", title: `${bank}: review your request to withdraw`, body: "The bank decides whether to close the case or talk to you first. You will see the update here. If you change your mind, send a message below." };
  }
  switch (state) {
    case "draft":
      return { who: "customer", title: "You: send the case", body: "This case is still a draft and nobody can see it. Finish the steps to send it to Kip." };
    case "submitted_to_kip":
      return { who: "bank", title: `${bank}: review and decide whether to accept`, body: "You don't need to do anything on Kip right now. If you haven't called your bank yet, call them and read out your case code." };
    case "info_requested":
      return opts.infoAnswered
        ? { who: "bank", title: `${bank}: review the information you sent`, body: "You have answered. The bank will update this page once they have reviewed it." }
        : opts.infoOverdue
          ? { who: "customer", title: "You: answer the bank's questions", body: "The bank's deadline has passed, but you can still send on Kip. Send what you have, then call the bank to say you have sent it." }
          : { who: "customer", title: "You: answer the bank's questions", body: "See “Your to-do” just below. For anything you don't have, press “I don't have this”." };
    case "accepted_by_bank":
      return { who: "bank", title: `${bank}: decide the next step`, body: "For example, ask the receiving bank for support, or ask you for more. You don't need to do anything until there is an update." };
    case "interbank_request_recorded":
    case "response_recorded":
      return { who: "bank", title: `${bank}: follow up with the receiving bank`, body: "The receiving bank decides the outcome. Kip cannot know it in advance and does not promise your money back." };
    case "declined_by_bank":
      // Theo Quyết định 71/QĐ-HHNH, ngân hàng của nạn nhân (nơi mở tài khoản đã chuyển tiền) là nơi tiếp nhận.
      return opts.declineReason === "not_customer"
        ? { who: "customer", title: "You: report to the bank that holds the account you paid from", body: `${bank} says you are not their customer. Call the official hotline of the bank that holds the account you sent the money from.` }
        : { who: "none", title: "The case was not accepted", body: "The reason is in the timeline below. You can call the bank to ask more." };
    case "closed":
      return { who: "none", title: "Nothing left to do on Kip", body: "The case is closed. You can still view it and download the summary." };
  }
}
