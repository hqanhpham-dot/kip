"use client";
import { LogoMark } from "@/components/logo";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { getDemoSession } from "@/lib/demo-session";
import { ROLE_LABEL, ROLE_LABEL_VI, useStaffMe, type Role } from "@/lib/staff-role";
import { useLang } from "@/components/lang-provider";
import { bankName, stripLang, tFor } from "@/lib/i18n";

export function Badge({ tone, children }: { tone: "ok" | "lookup" | "missing" | "neutral" | "danger"; children: ReactNode }) {
  const cls = { ok: "bg-primary-soft text-primary-ink", lookup: "bg-caution-soft text-caution-ink", missing: "bg-danger-soft text-danger-ink",
    neutral: "bg-sunk text-ink-body", danger: "bg-danger-soft text-danger-ink" }[tone];
  return <span className={`inline-block whitespace-nowrap rounded-[6px] px-2 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>;
}

/** Chỉ có trong bản demo: đổi vai của chính mình để xem mỗi vai thấy và làm được gì. */
function DemoRoleSwitch({ role, id = "demo-role" }: { role: Role; id?: string }) {
  const lang = useLang();
  const t = tFor(lang);
  const RL = lang === "vi" ? ROLE_LABEL_VI : ROLE_LABEL;
  const [busy, setBusy] = useState(false);
  async function change(r: Role) {
    setBusy(true);
    const { sb } = await getDemoSession();
    const { error } = await sb.rpc("demo_set_role", { p_role: r });
    if (error) { setBusy(false); return; }
    window.location.reload();
  }
  return (
    <div>
      <label htmlFor={id} className="text-xs text-ink-muted">{t("Switch role to preview (demo only)", "Đổi vai để xem thử (chỉ có trong bản demo)")}</label>
      <select id={id} disabled={busy} value={role} onChange={(e) => change(e.target.value as Role)}
        className="mt-1 min-h-11 w-full rounded-[6px] bg-surface px-2 text-sm ring-1 ring-line-strong">
        {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{RL[r]}</option>)}
      </select>
    </div>
  );
}

/** Khung màn nhân viên: dày thông tin, bo góc 6px, bảng thật (Phase 4). */
export function StaffShell({ children }: { children: ReactNode }) {
  const path = stripLang(usePathname());
  const lang = useLang();
  const t = tFor(lang);
  const { me } = useStaffMe();
  const nav = [{ href: "/staff", label: t("Cases", "Vụ việc") }, { href: "/staff/metrics", label: t("Metrics", "Số liệu") }, { href: "/staff/settings", label: t("Wait thresholds and team", "Ngưỡng chờ và nhóm") }];
  const active = (h: string) => h === "/staff" ? path === h || (path.startsWith("/staff/") && !path.startsWith("/staff/settings") && !path.startsWith("/staff/metrics")) : path.startsWith(h);
  return (
    <div className="staff flex flex-1 flex-col bg-[#f6f8f8] lg:flex-row">
      <aside className="hidden w-56 flex-none border-r border-line bg-surface px-4 py-5 lg:block">
        <p className="flex items-center gap-2 font-semibold"><LogoMark size={24} />Kip</p>
        <p className="text-sm text-ink-muted">{bankName("Bank A (simulated)", lang)}</p>
        <nav className="mt-6 space-y-1 text-sm">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className={`block rounded-md px-3 py-2 font-medium ${active(n.href) ? "bg-primary-soft text-primary-ink" : "text-ink-body hover:bg-sunk"}`}>{n.label}</Link>
          ))}
        </nav>
        <div className="mt-10 space-y-3 border-t border-line pt-4 text-sm">
          <div>
            <p className="font-medium">{me?.display_name ?? "…"}</p>
            <p className="text-ink-muted">{me ? (lang === "vi" ? ROLE_LABEL_VI : ROLE_LABEL)[me.role] : ""}</p>
          </div>
          {me && <DemoRoleSwitch role={me.role} />}
          <Link href="/" className="block text-primary-ink underline">{t("Back to customer view", "Về màn hình khách hàng")}</Link>
        </div>
      </aside>
      {/* Màn hẹp: thanh trên thay cho cột trái */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface px-4 py-2 text-sm lg:hidden">
        {nav.map((n) => <Link key={n.href} href={n.href} className={`flex min-h-11 items-center font-medium ${active(n.href) ? "text-primary-ink underline underline-offset-4" : "text-ink-body"}`}>{n.label}</Link>)}
        {me && <div className="w-full sm:ml-auto sm:w-56"><DemoRoleSwitch role={me.role} id="demo-role-m" /></div>}
      </div>
      <main className="min-w-0 flex-1 px-4 py-5 lg:px-8">{children}</main>
    </div>
  );
}
