import type { Metadata } from "next";
import type React from "react";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return { title: lang === "vi" ? "Vừa chuyển tiền cho kẻ lừa đảo: cần làm gì ngay" : "Just sent money to a scammer: what to do now" };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
