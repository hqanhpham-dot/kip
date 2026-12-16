"use client";
import { usePathname } from "next/navigation";

/**
 * Banner bắt buộc trên mọi trang (PRD F9), không có cách tắt.
 * Hai lớp: trang hướng dẫn an toàn (lời khuyên thật) và trang demo (khai hồ sơ, hồ sơ, nhân viên).
 * Lớp demo luôn nói rõ không ngân hàng hay công an nào nhận hồ sơ.
 */
export const SIMULATION_TEXT = "Simulation: no bank or police receives cases filed here.";
export const GUIDANCE_TEXT = "Kip is a portfolio project. The safety steps on this page are real advice. Filing a case is a simulation.";

/** Trang chỉ có hướng dẫn, không có dữ liệu hồ sơ. */
export const GUIDANCE_PATHS = ["/", "/urgent", "/after", "/about"];

export function isGuidancePath(path: string): boolean {
  return GUIDANCE_PATHS.includes(path);
}

export function SimulationBanner() {
  const path = usePathname();
  const guidance = isGuidancePath(path);
  return (
    <div role="note" aria-label={guidance ? "About Kip" : "Simulation notice"}
      className={`w-full border-b border-line px-4 py-2 text-center text-sm font-medium ${guidance ? "bg-container text-ink-body" : "bg-caution-soft text-caution-ink"}`}>
      {guidance ? GUIDANCE_TEXT : SIMULATION_TEXT}
    </div>
  );
}
