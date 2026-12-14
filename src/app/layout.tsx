import type React from "react";
import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SimulationBanner } from "@/components/simulation-banner";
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
  title: { default: "Kịp · Simulation", template: "%s · Kịp (simulation)" },
  description: DESCRIPTION,
  applicationName: "Kịp",
  // Không cho máy tìm kiếm lập chỉ mục: người thật vừa bị lừa không nên tìm thấy bản demo thay cho ngân hàng của họ.
  robots: { index: false, follow: false },
  openGraph: { type: "website", locale: "en_US", siteName: "Kịp", title: "Kịp · Simulation", description: DESCRIPTION, images: [{ url: "/og.png", width: 1200, height: 630, alt: "Kịp: report early, tell it all, track it clearly" }] },
  twitter: { card: "summary_large_image", title: "Kịp · Simulation", description: DESCRIPTION, images: ["/og.png"] },
};

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${beVietnamPro.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-paper text-ink">
        <SimulationBanner />
        <Suspense fallback={<div className="h-[45px] border-b border-line bg-surface print:hidden" />}><DemoBar /></Suspense>
        {children}
        <footer className="mt-auto border-t border-line px-5 py-6 text-sm text-ink-muted print:hidden">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <span>Kịp · portfolio project, fake data</span>
            <Link href="/ve-ban-demo" className="inline-flex min-h-11 items-center font-medium text-primary-ink">About the demo and privacy</Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
