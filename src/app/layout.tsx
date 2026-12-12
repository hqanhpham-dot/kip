import type React from "react";
import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SimulationBanner } from "@/components/simulation-banner";
import { DemoBar } from "@/components/demo-bar";
import { TAGLINE } from "@/lib/brand";
import "./globals.css";

// Tự lưu font, không gọi Google Fonts lúc chạy (riêng tư và nhanh trên 4G).
const beVietnamPro = localFont({
  variable: "--font-be-vietnam-pro",
  display: "swap",
  src: [
    { path: "./fonts/be-vietnam-pro-vietnamese-400-normal.woff2", weight: "400" },
    { path: "./fonts/be-vietnam-pro-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/be-vietnam-pro-vietnamese-500-normal.woff2", weight: "500" },
    { path: "./fonts/be-vietnam-pro-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/be-vietnam-pro-vietnamese-600-normal.woff2", weight: "600" },
    { path: "./fonts/be-vietnam-pro-latin-600-normal.woff2", weight: "600" },
  ],
});

export const metadata: Metadata = {
  title: "Kịp · Bản mô phỏng",
  description: `${TAGLINE} Bản demo portfolio: dữ liệu giả, ngân hàng mô phỏng.`,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={`${beVietnamPro.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-paper text-ink">
        <SimulationBanner />
        <Suspense fallback={<div className="h-[45px] border-b border-line bg-surface print:hidden" />}><DemoBar /></Suspense>
        {children}
      </body>
    </html>
  );
}
