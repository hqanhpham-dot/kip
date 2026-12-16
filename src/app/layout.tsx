import type React from "react";
import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SIMULATION_TEXT, SimulationBanner } from "@/components/simulation-banner";
import { DemoBar } from "@/components/demo-bar";
import Link from "next/link";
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

const DESCRIPTION = `${TAGLINE} A portfolio demo that helps people who just sent money to a scammer record what happened and follow how their bank handles it. Fake data, simulated banks.`;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://kip-navy.vercel.app"),
  title: { default: "Kip · Simulation", template: "%s · Kip (simulation)" },
  description: DESCRIPTION,
  applicationName: "Kip",
  // Không cho máy tìm kiếm lập chỉ mục: người thật vừa bị lừa không nên tìm thấy bản demo thay cho ngân hàng của họ.
  robots: { index: false, follow: false },
  openGraph: { type: "website", locale: "en_US", siteName: "Kip", title: "Kip · Simulation", description: DESCRIPTION, images: [{ url: "/og.png", width: 1200, height: 630, alt: "Kip: report early, tell it all, track it clearly" }] },
  twitter: { card: "summary_large_image", title: "Kip · Simulation", description: DESCRIPTION, images: ["/og.png"] },
};

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${beVietnamPro.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-paper text-ink">
        <Suspense fallback={<div role="note" aria-label="Simulation notice" className="w-full border-b border-line bg-caution-soft px-4 py-2 text-center text-sm font-medium text-caution-ink">{SIMULATION_TEXT}</div>}><SimulationBanner /></Suspense>
        <Suspense fallback={<div className="h-[45px] border-b border-line bg-surface print:hidden" />}><DemoBar /></Suspense>
        {children}
        <footer className="mt-auto border-t border-line px-5 py-6 text-sm text-ink-muted print:hidden">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <span>Kip is a portfolio project by <a href="https://pham-hoang-quynh-anh.pages.dev" className="font-medium text-primary-ink underline-offset-2 hover:underline">Phạm Hoàng Quỳnh Anh</a>. It cannot help with a real case: call your bank and the police.</span>
            <span className="flex flex-wrap gap-x-5">
              <Link href="/after" className="inline-flex min-h-11 items-center font-medium text-primary-ink">After you report</Link>
              <Link href="/about" className="inline-flex min-h-11 items-center font-medium text-primary-ink">About the demo and privacy</Link>
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
