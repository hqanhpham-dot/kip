import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/ui";
import { View } from "./view";

export const metadata: Metadata = { title: "Chi tiết hồ sơ (nhân viên)" };

export default function Page() {
  return <Suspense fallback={<Loading />}><View /></Suspense>;
}
