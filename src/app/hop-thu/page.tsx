"use client";
import { useEffect, useState } from "react";
import { useDemoSession } from "@/lib/demo-session";
import { ErrorBox, Loading } from "@/components/ui";
import { formatDateTime } from "@/lib/format";

interface Mail { id: number; to_email: string; subject: string; body: string; created_at: string }

export default function HopThu() {
  const { session, error } = useDemoSession();
  const [mails, setMails] = useState<Mail[] | null>(null);
  useEffect(() => {
    if (!session) return;
    const load = () => session.sb.from("demo_mailbox").select("*").order("id", { ascending: false }).limit(20)
      .then(({ data }) => setMails((data as Mail[]) ?? []));
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [session]);

  if (error) return <ErrorBox>Không mở được hộp thư mô phỏng: {error}</ErrorBox>;
  if (!session || !mails) return <Loading />;
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-6">
      <h1 className="px-1 text-[26px] font-medium tracking-tight">Hộp thư mô phỏng</h1>
      <p className="mt-2 px-1 text-ink-body">Bản demo không gửi email thật. Thư Kịp &ldquo;gửi&rdquo; cho bạn nằm ở đây, chỉ bạn thấy trên trình duyệt này.</p>
      {mails.length === 0 ? <p className="mt-6 rounded-[28px] bg-container px-5 py-8 text-center text-ink-muted">Chưa có thư nào.</p> : (
        <ul className="mt-6 space-y-3">
          {mails.map((m) => (
            <li key={m.id} className="rounded-[28px] bg-container p-5">
              <p className="text-sm text-ink-muted">Tới {m.to_email} · {formatDateTime(m.created_at)}</p>
              <p className="mt-1 font-medium">{m.subject}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-body">
                {m.body.split(/(\b\d{6}\b)/).map((part, i) => /^\d{6}$/.test(part)
                  ? <b key={i} className="rounded-lg bg-surface px-2 py-0.5 text-lg tracking-widest text-primary-ink">{part}</b> : part)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
