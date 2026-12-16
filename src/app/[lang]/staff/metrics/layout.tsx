import type { Metadata } from "next";
import type React from "react";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return { title: lang === "vi" ? "Số liệu (nhân viên)" : "Metrics (staff)" };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
