/** Icon nét tròn kiểu Material, vẽ tay, không dùng thư viện ngoài. */
import type { ReactNode } from "react";

function I({ size = 22, children }: { size?: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
export const PhoneIcon = (p: { size?: number }) => (
  <I {...p}><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" /></I>
);
export const ImageIcon = (p: { size?: number }) => (
  <I {...p}><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="9" cy="9" r="1.8" /><path d="m21 15-4.5-4.5L6 21" /></I>
);
export const DocIcon = (p: { size?: number }) => (
  <I {...p}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></I>
);
export const ShieldIcon = (p: { size?: number }) => (
  <I {...p}><path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.3 7.5 9.5 4.4-1.2 7.5-4.9 7.5-9.5V6z" /><path d="M12 8v4.5M12 16h.01" /></I>
);
export const ChatIcon = (p: { size?: number }) => (
  <I {...p}><path d="M20 12a8 8 0 0 1-11.7 7.1L4 20l1-4.1A8 8 0 1 1 20 12z" /></I>
);
export const ClockIcon = (p: { size?: number }) => (
  <I {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></I>
);
export const CheckIcon = (p: { size?: number }) => (<I {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></I>);
export const KeyIcon = (p: { size?: number }) => (
  <I {...p}><circle cx="8" cy="15" r="4" /><path d="m11 12 9-9M17 6l2 2M15 8l2 2" /></I>
);
export const EditIcon = (p: { size?: number }) => (
  <I {...p}><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></I>
);

/** Icon trong hình tròn màu nhạt, như hàng danh sách của ví điện tử. */
export function IconDot({ children, tone = "primary", size = 44 }: { children: ReactNode; tone?: "primary" | "solid" | "danger" | "caution" | "neutral"; size?: number }) {
  const cls = tone === "solid" ? "bg-primary text-on-primary" : tone === "danger" ? "bg-danger-soft text-danger-ink" : tone === "caution" ? "bg-caution-soft text-caution-ink" : tone === "neutral" ? "bg-container-high text-ink-body" : "bg-primary-soft text-primary-ink";
  return <span className={`inline-flex flex-none items-center justify-center rounded-full ${cls}`} style={{ width: size, height: size }}>{children}</span>;
}
