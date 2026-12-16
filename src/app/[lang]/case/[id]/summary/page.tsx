import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { View } from "./view";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return { title: lang === "vi" ? "Bản tóm tắt vụ việc" : "Case summary" };
}

export default function Page() {
  return <Suspense fallback={<Loading />}><View /></Suspense>;
}
