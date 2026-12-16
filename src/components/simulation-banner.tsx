"use client";
import { usePathname } from "next/navigation";
import { useLang } from "@/components/lang-provider";
import { type Lang, stripLang } from "@/lib/i18n";

/**
 * Banner bắt buộc trên mọi trang (PRD F9), không có cách tắt.
 * Hai lớp: trang hướng dẫn an toàn (lời khuyên thật) và trang demo (khai hồ sơ, hồ sơ, nhân viên).
 * Lớp demo luôn nói rõ không ngân hàng hay công an nào nhận hồ sơ.
 */
export const SIMULATION_TEXT = "Simulation: no bank or police receives cases filed here.";
export const SIMULATION_TEXT_VI = "Bản mô phỏng: không ngân hàng hay cơ quan công an nào nhận vụ việc gửi ở đây.";
export const GUIDANCE_TEXT = "Kip is a portfolio project. The safety steps on this page are real advice. Filing a case is a simulation.";
export const GUIDANCE_TEXT_VI = "Kip là dự án portfolio. Các bước an toàn trên trang này là lời khuyên thật. Phần gửi vụ việc chỉ là mô phỏng.";

export const simulationText = (lang: Lang) => (lang === "vi" ? SIMULATION_TEXT_VI : SIMULATION_TEXT);
export const guidanceText = (lang: Lang) => (lang === "vi" ? GUIDANCE_TEXT_VI : GUIDANCE_TEXT);

/** Trang chỉ có hướng dẫn, không có dữ liệu hồ sơ. */
export const GUIDANCE_PATHS = ["/", "/urgent", "/after", "/about"];

export function isGuidancePath(path: string): boolean {
  return GUIDANCE_PATHS.includes(stripLang(path));
}

export function SimulationBanner() {
  const path = usePathname();
  const lang = useLang();
  const guidance = isGuidancePath(path);
  return (
    <div role="note" aria-label={guidance ? (lang === "vi" ? "Về Kip" : "About Kip") : (lang === "vi" ? "Thông báo mô phỏng" : "Simulation notice")}
      className={`w-full border-b border-line px-4 py-2 text-center text-sm font-medium ${guidance ? "bg-container text-ink-body" : "bg-caution-soft text-caution-ink"}`}>
      {guidance ? guidanceText(lang) : simulationText(lang)}
    </div>
  );
}
