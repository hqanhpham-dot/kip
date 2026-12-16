"use client";
import { useEffect, useState } from "react";
import { useDemoSession } from "@/lib/demo-session";
import { ErrorBox, Loading } from "@/components/ui";
import { formatDateTime } from "@/lib/format";
import { useT, useLang } from "@/components/lang-provider";

interface Mail { id: number; to_email: string; subject: string; body: string; created_at: string }

export default function HopThu() {
  const { session, error } = useDemoSession();
  const lang = useLang();
  const t = useT();
  const [mails, setMails] = useState<Mail[] | null>(null);
  useEffect(() => {
    if (!session) return;
    const load = () => session.sb.from("demo_mailbox").select("*").order("id", { ascending: false }).limit(20)
      .then(({ data }) => setMails((data as Mail[]) ?? []));
    load();
    const timer = setInterval(load, 4000);
    return () => clearInterval(timer);
  }, [session]);

  if (error) return <ErrorBox>{t("Could not open the simulated inbox:", "Chưa mở được hộp thư mô phỏng:")} {error}</ErrorBox>;
  if (!session || !mails) return <Loading />;
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-6">
      <h1 className="px-1 text-[26px] font-medium tracking-tight">{t("Simulated inbox", "Hộp thư mô phỏng")}</h1>
      <p className="mt-2 px-1 text-ink-body">{t("The demo sends no real email. Mail that Kip “sends” you appears here, visible only to you in this browser.", "Bản demo không gửi email thật. Thư Kip “gửi” cho bạn sẽ hiện ở đây, chỉ bạn thấy trên trình duyệt này.")}</p>
      {mails.length === 0 ? <p className="mt-6 rounded-2xl bg-surface ring-1 ring-line px-5 py-8 text-center text-ink-muted">{t("No mail yet.", "Chưa có thư.")}</p> : (
        <ul className="mt-6 space-y-3">
          {mails.map((m) => (
            <li key={m.id} className="rounded-2xl bg-surface p-5 ring-1 ring-line">
              <p className="text-sm text-ink-muted">{t("To", "Gửi tới")} {m.to_email} · {formatDateTime(m.created_at, lang)}</p>
              <p className="mt-1 font-medium">{m.subject}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-body">
                {m.body.split(/(\b\d{6}\b)/).map((part, i) => /^\d{6}$/.test(part)
                  ? <b key={i} className="rounded-lg bg-primary-soft px-2 py-0.5 text-lg tracking-widest text-primary-ink">{part}</b> : part)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
