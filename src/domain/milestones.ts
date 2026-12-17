import type { CaseState } from "./case-state";
import { type Lang, tFor } from "@/lib/i18n";

/** Một mốc thật của hồ sơ: chỉ có thời điểm khi đã có sự kiện tương ứng trong nhật ký. Không có phần trăm hay thanh tiến độ. */
export interface Milestone { key: string; label: string; at: string | null; tone: "done" | "waiting" | "stopped" | "todo"; who?: "customer" | "bank" }

type Ev = { event: string; created_at: string };
const first = (evs: Ev[], names: string[]) => evs.find((e) => names.includes(e.event))?.created_at ?? null;
const CLOSE = ["case.closed", "case.closed_early", "case.withdrawn"];

/**
 * Các mốc chính theo đúng thứ tự xử lý (QĐ 71: ngân hàng của khách tiếp nhận rồi gửi yêu cầu sang ngân hàng nhận tiền).
 * Mốc chưa xảy ra ghi "chưa có"; mốc kế tiếp ghi rõ đang chờ ai. Hồ sơ đã kết thúc thì ẩn các mốc không đi qua.
 */
export function caseMilestones(state: CaseState, events: Ev[], bankName: string, lang: Lang = "en"): Milestone[] {
  const t = tFor(lang);
  const submitted = first(events, ["case.submitted"]);
  const accepted = first(events, ["case.accepted"]);
  const declined = first(events, ["case.declined"]);
  const interbank = first(events, ["case.interbank_request_recorded"]);
  const response = first(events, ["case.response_recorded"]);
  const closed = first(events, CLOSE);
  const ended = state === "closed" || state === "declined_by_bank";

  const rows: Milestone[] = [
    { key: "submitted", label: t("Verify email, send case to Kip", "Xác minh email, gửi vụ việc lên Kip"), at: submitted, tone: submitted ? "done" : "todo" },
    declined && !accepted
      ? { key: "declined", label: t(`${bankName} did not accept`, `${bankName} không tiếp nhận`), at: declined, tone: "stopped" }
      : { key: "accepted", label: t(`${bankName} accepts the case`, `${bankName} tiếp nhận vụ việc`), at: accepted, tone: accepted ? "done" : "todo" },
    { key: "interbank", label: t("Request sent to the receiving bank", "Gửi yêu cầu sang ngân hàng nhận tiền"), at: interbank, tone: interbank ? "done" : "todo" },
    { key: "response", label: t("Receiving bank's response recorded", "Ghi nhận phản hồi của ngân hàng nhận tiền"), at: response, tone: response ? "done" : "todo" },
    { key: "closed", label: t("Case closed", "Đóng vụ việc"), at: closed, tone: closed ? "done" : "todo" },
  ];
  const shown = ended ? rows.filter((r) => r.at) : rows;
  if (!ended) {
    const next = shown.find((r) => r.tone === "todo");
    if (next) {
      next.tone = "waiting";
      next.who = state === "draft" || state === "info_requested" ? "customer" : "bank";
    }
  }
  return shown;
}
