"use client";
import { usePathname } from "next/navigation";
import { useLang } from "@/components/lang-provider";
import { stripLang } from "@/lib/i18n";

/**
 * Banner bắt buộc trên mọi trang (PRD F9), không có cách tắt.
 * Hai lớp: trang hướng dẫn an toàn (lời khuyên thật) và trang demo (khai hồ sơ, hồ sơ, nhân viên).
 * Lớp demo luôn nói rõ không ngân hàng hay công an nào nhận hồ sơ.
 */
export { SIMULATION_TEXT, SIMULATION_TEXT_VI, GUIDANCE_TEXT, GUIDANCE_TEXT_VI, simulationText, guidanceText } from "@/lib/banner-text";
import { simulationText, guidanceText } from "@/lib/banner-text";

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
