import type { Metadata } from "next";
import type React from "react";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return { title: lang === "vi" ? "Cài đặt (nhân viên)" : "Settings (staff)" };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
