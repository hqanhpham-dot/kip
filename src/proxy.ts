import { type NextRequest, NextResponse } from "next/server";
import { LANG_COOKIE, isLang, langFromAcceptLanguage } from "@/lib/i18n";

// Chọn ngôn ngữ mà không đổi đường dẫn: ?lang=vi|en (từ link portfolio), rồi cookie, rồi ngôn ngữ trình duyệt.
// Trang được dựng sẵn ở /vi/... và /en/..., proxy chỉ rewrite nên trang vẫn tĩnh.
export function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  if (/^\/(vi|en)(\/|$)/.test(pathname)) return NextResponse.next();

  const fromQuery = searchParams.get("lang");
  const fromCookie = request.cookies.get(LANG_COOKIE)?.value;
  const lang = isLang(fromQuery) ? fromQuery : isLang(fromCookie) ? fromCookie : langFromAcceptLanguage(request.headers.get("accept-language"));

  const url = request.nextUrl.clone();
  url.pathname = `/${lang}${pathname === "/" ? "" : pathname}`;
  const response = NextResponse.rewrite(url);
  if (isLang(fromQuery) && fromQuery !== fromCookie) {
    response.cookies.set(LANG_COOKIE, fromQuery, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  }
  return response;
}

export const config = {
  // Bỏ qua tệp tĩnh, API và các tệp có đuôi (robots.txt, og.png, icon.svg...).
  matcher: ["/((?!_next/|api/|.*\\.[a-zA-Z0-9]+$).*)"],
};
