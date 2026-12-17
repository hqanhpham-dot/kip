import type React from "react";
import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { notFound } from "next/navigation";
import Link from "next/link";
import { SimulationBanner } from "@/components/simulation-banner";
import { simulationText } from "@/lib/banner-text";
import { DemoBar } from "@/components/demo-bar";
import { LangProvider } from "@/components/lang-provider";
import { tagline } from "@/lib/brand";
import { LANGS, type Lang, isLang, tFor } from "@/lib/i18n";
import "../globals.css";

// Tự lưu font, không gọi Google Fonts lúc chạy (riêng tư và nhanh trên 4G).
const beVietnamPro = localFont({
  variable: "--font-be-vietnam-pro",
  display: "swap",
  src: [
    { path: "../fonts/be-vietnam-pro-vietnamese-400-normal.woff2", weight: "400" },
    { path: "../fonts/be-vietnam-pro-latin-400-normal.woff2", weight: "400" },
    { path: "../fonts/be-vietnam-pro-vietnamese-500-normal.woff2", weight: "500" },
    { path: "../fonts/be-vietnam-pro-latin-500-normal.woff2", weight: "500" },
    { path: "../fonts/be-vietnam-pro-vietnamese-600-normal.woff2", weight: "600" },
    { path: "../fonts/be-vietnam-pro-latin-600-normal.woff2", weight: "600" },
  ],
});

export function generateStaticParams() {
  return LANGS.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  const t = tFor(isLang(lang) ? lang : "en");
  const description = t(
    `${tagline("en")} A portfolio demo that helps people who just sent money to a scammer record what happened and follow how their bank handles it. Fake data, simulated banks.`,
    `${tagline("vi")} Bản demo portfolio giúp người vừa chuyển tiền cho kẻ lừa đảo ghi lại vụ việc và theo dõi ngân hàng xử lý. Dữ liệu giả, ngân hàng mô phỏng.`,
  );
  const title = t("Kip · Simulation", "Kip · Bản mô phỏng");
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://kip-navy.vercel.app"),
    title: { default: title, template: t("%s · Kip (simulation)", "%s · Kip (mô phỏng)") },
    description,
    applicationName: "Kip",
    // Không cho máy tìm kiếm lập chỉ mục: người thật vừa bị lừa không nên tìm thấy bản demo thay cho ngân hàng của họ.
    robots: { index: false, follow: false },
    openGraph: { type: "website", locale: t("en_US", "vi_VN"), siteName: "Kip", title, description, images: [{ url: "/og.png", width: 1200, height: 630, alt: "Kip: report early, tell it all, track it clearly" }] },
    twitter: { card: "summary_large_image", title, description, images: ["/og.png"] },
  };
}

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children, params }: { children: React.ReactNode; params: Promise<{ lang: string }> }) {
  const { lang: raw } = await params;
  if (!isLang(raw)) notFound();
  const lang: Lang = raw;
  const t = tFor(lang);
  return (
    <html lang={lang} className={`${beVietnamPro.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-paper text-ink">
        <LangProvider lang={lang}>
          <Suspense fallback={<div role="note" aria-label={t("Simulation notice", "Thông báo mô phỏng")} className="w-full border-b border-line bg-caution-soft px-4 py-2 text-center text-sm font-medium text-caution-ink">{simulationText(lang)}</div>}><SimulationBanner /></Suspense>
          <Suspense fallback={<div className="h-[45px] border-b border-line bg-surface print:hidden" />}><DemoBar /></Suspense>
          {children}
          <footer className="mt-auto border-t border-line px-5 py-6 text-sm text-ink-muted print:hidden">
            <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2">
              <span>{t(<>Kip is a portfolio project by <Maker />. It cannot help with a real case: call your bank and the police.</>, <>Kip là dự án portfolio của <Maker />. Kip không thể xử lý vụ việc thật. Hãy gọi ngân hàng và báo công an.</>)}</span>
              <span className="flex flex-wrap gap-x-5">
                <Link href="/after" className="inline-flex min-h-11 items-center font-medium text-primary-ink">{t("After you report", "Sau khi báo ngân hàng")}</Link>
                <Link href="/about" className="inline-flex min-h-11 items-center font-medium text-primary-ink">{t("About the demo and privacy", "Về bản demo và dữ liệu")}</Link>
              </span>
            </div>
          </footer>
        </LangProvider>
      </body>
    </html>
  );
}

function Maker() {
  return <a href="https://pham-hoang-quynh-anh.pages.dev" className="font-medium text-primary-ink underline-offset-2 hover:underline">Phạm Hoàng Quỳnh Anh</a>;
}
