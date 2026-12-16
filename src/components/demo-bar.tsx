"use client";
import Link from "next/link";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { sweepExpiredDraft } from "@/app/[lang]/report/draft";
import { LogoMark } from "@/components/logo";
import { useLang } from "@/components/lang-provider";
import { LANG_COOKIE, type Lang, stripLang, tFor } from "@/lib/i18n";

/** Lưu lựa chọn ngôn ngữ rồi tải lại trang (bỏ ?lang trên địa chỉ, nếu không nó sẽ ghi đè lựa chọn mới). */
function switchLang(next: Lang) {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${LANG_COOKIE}=${next}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
  const url = new URL(location.href);
  url.searchParams.delete("lang");
  location.replace(url.toString());
}

/**
 * Thanh nhỏ dưới banner mô phỏng: cho người xem biết đang ở vai nào, đổi vai và đổi ngôn ngữ một chạm.
 * Không thay banner (banner bắt buộc, câu chữ cố định).
 */
export function DemoBar() {
  const path = stripLang(usePathname());
  const lang = useLang();
  const t = tFor(lang);
  const staff = path.startsWith("/staff");
  // Nháp quá 24 giờ bị xoá dù người dùng mở trang nào, không chỉ khi quay lại form.
  useEffect(() => { sweepExpiredDraft(); }, []);
  return (
    <nav aria-label={t("Demo navigation", "Điều hướng bản demo")} className="print:hidden flex w-full items-center justify-between gap-3 border-b border-line bg-surface px-4 py-1.5 text-sm">
      <span className="flex min-w-0 items-center gap-2.5">
        <Link href="/" className="inline-flex min-h-9 flex-none items-center gap-1.5 font-medium text-ink" aria-label={t("Kip, go to home page", "Kip, về trang chủ")}><LogoMark size={26} /><span className="hidden sm:inline">Kip</span></Link>
        <span className="truncate text-ink-muted"><span className="hidden min-[400px]:inline">{t("Role: ", "Vai: ")}</span><b className="font-medium text-ink">{staff ? <>{t("Bank staff", "Nhân viên ngân hàng")}<span className="hidden md:inline">{t(" (simulated)", " (mô phỏng)")}</span></> : t("Customer", "Khách hàng")}</b></span>
      </span>
      <span className="flex flex-none items-center gap-3 sm:gap-4">
        <Link href="/#try-demo" className="hidden min-h-9 items-center font-medium text-primary-ink min-[360px]:inline-flex">{t("Guide", "Hướng dẫn")}</Link>
        <Link href={staff ? "/" : "/staff"} aria-label={staff ? t("Switch to customer", "Đổi sang vai khách hàng") : t("Switch to bank staff", "Đổi sang vai nhân viên ngân hàng")} className="inline-flex min-h-9 items-center font-medium text-primary-ink"><span>{t("Switch", "Đổi vai")}<span className="hidden md:inline">{staff ? t(" to customer", " sang khách hàng") : t(" to bank staff", " sang nhân viên")}</span></span></Link>
        <span role="group" aria-label={t("Language", "Ngôn ngữ")} className="inline-flex flex-none items-center rounded-full ring-1 ring-line-strong">
          {(["vi", "en"] as const).map((l) => (
            <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => { if (l !== lang) switchLang(l); }}
              aria-label={l === "vi" ? "Tiếng Việt" : "English"}
              className={`min-h-9 min-w-10 rounded-full px-2.5 text-xs font-medium ${lang === l ? "bg-primary-soft text-primary-ink" : "text-ink-muted hover:text-ink"}`}>
              {l.toUpperCase()}
            </button>
          ))}
        </span>
      </span>
    </nav>
  );
}
