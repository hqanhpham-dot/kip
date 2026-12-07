/**
 * Banner mô phỏng: bắt buộc trên mọi trang (PRD F9). Không có cách tắt.
 * Câu chữ cố định, có test.
 */
export const SIMULATION_TEXT = "Bản mô phỏng: không có ngân hàng thật nào nhận hồ sơ này.";

export function SimulationBanner() {
  return (
    <div role="note" aria-label="Thông báo bản mô phỏng"
      className="w-full bg-caution-soft text-caution-ink text-sm font-medium px-4 py-2 text-center border-b border-line">
      {SIMULATION_TEXT}
    </div>
  );
}
