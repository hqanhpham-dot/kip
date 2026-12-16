import type { Lang } from "@/lib/i18n";

/** Chữ của banner, dùng được cả ở server và client. */
export const SIMULATION_TEXT = "Simulation: no bank or police receives cases filed here.";
export const SIMULATION_TEXT_VI = "Bản mô phỏng: không ngân hàng hay cơ quan công an nào nhận vụ việc gửi ở đây.";
export const GUIDANCE_TEXT = "Kip is a portfolio project. The safety steps on this page are real advice. Filing a case is a simulation.";
export const GUIDANCE_TEXT_VI = "Kip là dự án portfolio. Các bước an toàn trên trang này là lời khuyên thật. Phần gửi vụ việc chỉ là mô phỏng.";

export const simulationText = (lang: Lang) => (lang === "vi" ? SIMULATION_TEXT_VI : SIMULATION_TEXT);
export const guidanceText = (lang: Lang) => (lang === "vi" ? GUIDANCE_TEXT_VI : GUIDANCE_TEXT);

