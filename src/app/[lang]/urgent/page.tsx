"use client";
import { useEffect, useState } from "react";
import { ButtonLink, SectionTitle, card } from "@/components/ui";
import { CALLED_KEY } from "@/app/[lang]/report/draft";
import { CheckIcon, IconDot, PhoneIcon, ShieldIcon } from "@/components/icons";
import { HotlineList } from "@/components/hotline-list";
import Link from "next/link";
import { useLang } from "@/components/lang-provider";
import { type T, tFor } from "@/lib/i18n";

const EVIDENCE = (t: T) => [
  t("Screenshot of the transaction in your banking app (amount, time, receiving account)", "Ảnh chụp giao dịch trong ứng dụng ngân hàng (số tiền, thời gian, tài khoản nhận)"),
  t("Messages or chats with the scammer (Zalo, Messenger, SMS)", "Tin nhắn với người lừa đảo (Zalo, Messenger, SMS)"),
  t("The scammer's phone number and social media account names", "Số điện thoại và tên tài khoản mạng xã hội của người lừa đảo"),
  t("Links, websites or apps they told you to open", "Đường link, trang web hoặc ứng dụng họ bảo bạn mở"),
  t("Transfer receipt or confirmation email", "Biên lai chuyển khoản hoặc email xác nhận"),
];
const EVIDENCE_COUNT = 5;
const EV_KEY = "kip.khan.evidence";


/** Nói gì khi gọi: đúng các mục ngân hàng cần để tra giao dịch (trường của Mẫu 01). */
const SAY = (t: T) => [
  t("You were just tricked into sending money and want to report it now", "Bạn vừa bị lừa chuyển tiền và muốn báo ngay"),
  t("The amount, date and time of the transfer (an estimate is fine)", "Số tiền, ngày và giờ chuyển (nhớ gần đúng cũng được)"),
  t("The receiving account and bank, if they are on the receipt", "Số tài khoản và ngân hàng nhận tiền, nếu có trên biên lai"),
  t("What the scammer said to get you to pay", "Người lừa đảo đã nói gì để bạn chuyển tiền"),
  t("If you read an OTP or password to a stranger, say so, so the hotline can help you lock your services", "Nếu bạn đã đọc mã OTP hay mật khẩu cho người lạ, hãy nói rõ để tổng đài giúp bạn khóa dịch vụ"),
];
/** Ghi lại sau cuộc gọi. Không phải tổng đài nào cũng cho mã; có thì ghi. */
const NOTE = (t: T) => [
  t("The time you called", "Giờ bạn gọi"),
  t("The call reference number, if the hotline gives one", "Mã tham chiếu cuộc gọi, nếu tổng đài đưa"),
  t("What the bank told you to do next", "Ngân hàng dặn bạn làm gì tiếp theo"),
];

/** Lộ thêm thông tin: việc cần làm ngay (theo khuyến nghị của Bộ Công an được báo chí dẫn lại, 11/2026). */
const LEAK = (t: T) => [
  t("Read an OTP, password or card number to someone: tell the hotline and ask them to lock those services.", "Đã đọc mã OTP, mật khẩu hoặc số thẻ cho người khác: báo tổng đài và nhờ họ khóa các dịch vụ đó."),
  t("Installed an app they sent you: turn off Wi-Fi and mobile data on that phone, and use another device for banking.", "Đã cài ứng dụng họ gửi: tắt Wi-Fi và dữ liệu di động trên điện thoại đó, dùng máy khác để vào ngân hàng."),
  t("Change your email password first, from a device you trust, then your other passwords.", "Đổi mật khẩu email trước, trên một thiết bị bạn tin tưởng, rồi mới đổi các mật khẩu khác."),
  t("Phone suddenly has no signal, or you got a SIM change message you did not ask for: call your mobile carrier.", "Điện thoại bỗng mất sóng, hoặc có tin nhắn đổi SIM mà bạn không yêu cầu: gọi ngay nhà mạng."),
  t("Your social media account was taken over: warn friends and family through another channel.", "Tài khoản mạng xã hội bị chiếm: báo cho bạn bè và người thân qua một kênh khác."),
];

/** Việc làm sau khi đã gọi ngân hàng. Không bắt buộc, không gấp bằng cuộc gọi. */
const AFTER = (t: T) => [
  { n: 2, title: t("Save evidence", "Lưu lại bằng chứng"), body: t("Take screenshots of the transaction, messages, phone numbers and links. Do not delete your chat with the scammer.", "Chụp màn hình giao dịch, tin nhắn, số điện thoại và đường link. Đừng xóa đoạn chat với người lừa đảo.") },
  { n: 3, title: t("Report to the police", "Báo công an"), body: t("At your local police station, or in the VNeID app. Bring your transaction record and screenshots. Reporting early does not guarantee the money comes back, but waiting gives the money more time to move.", "Đến công an phường, xã nơi bạn ở, hoặc gửi qua ứng dụng VNeID. Mang theo giao dịch và ảnh chụp màn hình. Báo sớm không chắc lấy lại được tiền, nhưng càng chờ lâu thì tiền càng có thêm thời gian bị chuyển đi.") },
  { n: 4, title: t("Write it down once (Kip demo)", "Ghi lại một lần (bản demo Kip)"), body: t("Kip shows how one written record could save you retelling the story. In this demo, filing reaches no bank or police.", "Kip cho thấy một bản ghi duy nhất có thể giúp bạn khỏi phải kể lại nhiều lần. Trong bản demo này, vụ việc bạn gửi không đến ngân hàng hay công an nào.") },
];

export default function Khan() {
  const lang = useLang();
  const t = tFor(lang);
  const [howOpen, setHowOpen] = useState(false);
  const [checked, setChecked] = useState<boolean[]>(() => Array.from({ length: EVIDENCE_COUNT }, () => false));
  const [calledAt, setCalledAt] = useState<string | null>(null);
  useEffect(() => {
    // Chỉ lưu dấu tích trên máy này, không gửi đi đâu.
    try {
      const v = JSON.parse(localStorage.getItem(EV_KEY) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(v) && v.length === EVIDENCE_COUNT) setChecked(v.map(Boolean));
      setCalledAt(localStorage.getItem(CALLED_KEY));
    } catch { /* bỏ qua */ }
  }, []);
  const toggle = (i: number) => setChecked((c) => {
    const n = c.map((x, j) => (j === i ? !x : x));
    try { localStorage.setItem(EV_KEY, JSON.stringify(n)); } catch { /* bỏ qua */ }
    return n;
  });
  const done = checked.filter(Boolean).length;
  const markCalled = (on: boolean) => {
    const v = on ? new Date().toISOString() : null;
    setCalledAt(v);
    try { if (v) localStorage.setItem(CALLED_KEY, v); else localStorage.removeItem(CALLED_KEY); } catch { /* bỏ qua */ }
  };
  const calledTime = calledAt ? new Intl.DateTimeFormat(lang === "vi" ? "vi-VN" : "en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date(calledAt)) : null;
  // Việc đang ở: chưa gọi thì là gọi; gọi rồi thì lưu bằng chứng và khai báo.
  const STEPS = [
    { n: 1, label: t("Call your bank's hotline", "Gọi tổng đài ngân hàng"), status: calledTime ? t(`Called at ${calledTime}`, `Đã gọi lúc ${calledTime}`) : t("Do it now", "Làm ngay"), done: !!calledTime, href: "#goi" },
    { n: 2, label: t("Save evidence", "Lưu lại bằng chứng"), status: t(`${done}/${EVIDENCE_COUNT} saved`, `Đã lưu ${done}/${EVIDENCE_COUNT}`), done: done === EVIDENCE_COUNT, href: "#ev" },
    { n: 3, label: t("Report to the police", "Báo công an"), status: t("Today, at the station or in VNeID", "Trong hôm nay, tại công an phường, xã hoặc qua VNeID"), done: false, href: "/after#police" },
    { n: 4, label: t("Write it down on Kip (demo)", "Ghi lại trên Kip (bản demo)"), status: calledTime ? t("When you are ready", "Khi bạn sẵn sàng") : t("After the call", "Sau cuộc gọi"), done: false, href: "/report" },
  ];
  const openHow = () => { setHowOpen(true); document.getElementById("goi")?.scrollIntoView({ behavior: "smooth", block: "start" }); };

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 pb-36 pt-6">
      <p className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-3 py-1 text-sm font-medium text-danger-ink">
        <span className="size-1.5 rounded-full bg-danger" /> {t("You think you just sent money to a scammer", "Bạn nghĩ mình vừa chuyển tiền cho kẻ lừa đảo")}
      </p>
      <h1 className="mt-4 px-1 text-[30px] font-medium leading-[1.2] tracking-tight text-balance">{t("Call your bank now", "Gọi ngân hàng ngay")}</h1>
      <p className="mt-3 px-1 leading-relaxed text-ink-body">{t("Your bank needs to know as soon as possible. Kip is not a bank or the police and cannot freeze accounts.", "Ngân hàng cần biết càng sớm càng tốt. Kip không phải ngân hàng hay công an và không thể phong tỏa tài khoản.")}</p>

      <nav aria-labelledby="order" className={`${card} mt-6 p-5`}>
        <h2 id="order" className="font-medium">{t("Do these in order", "Làm lần lượt theo thứ tự")}</h2>
        <ol className="mt-3 space-y-1">
          {STEPS.map((x) => {
            const current = !x.done && STEPS.find((y) => !y.done)?.n === x.n;
            return (
              <li key={x.n}>
                <a href={x.href} aria-current={current ? "step" : undefined} className={`flex min-h-12 items-center gap-3 rounded-[16px] px-3 py-2 ${current ? "bg-primary-soft" : ""}`}>
                  <span className={`flex size-7 flex-none items-center justify-center rounded-full text-sm font-medium ${x.done ? "bg-primary-ink text-white" : current ? "bg-primary text-on-primary" : "bg-container-high text-ink-body"}`}>{x.done ? <CheckIcon size={16} /> : x.n}</span>
                  <span className="min-w-0 flex-1"><span className="block font-medium leading-snug">{x.label}</span><span className="block text-sm text-ink-muted">{x.status}</span></span>
                </a>
              </li>
            );
          })}
        </ol>
      </nav>

      <div id="goi" className={`${card} mt-4 scroll-mt-4 p-5`}>
        <div className="flex items-center gap-4">
          <IconDot tone="danger" size={52}><span className="text-lg font-medium">1</span></IconDot>
          <div>
            <p className="font-medium">{t("Now: call your bank", "Ngay bây giờ: gọi ngân hàng")}</p>
            <p className="text-sm text-ink-muted">{t("The bank you sent the money from. Tell them the amount, when, and to which account.", "Gọi ngân hàng bạn đã dùng để chuyển tiền. Nói rõ số tiền, thời gian và tài khoản nhận.")}</p>
          </div>
        </div>
        <button type="button" onClick={() => setHowOpen((o) => !o)} aria-expanded={howOpen} aria-controls="call-how"
          className="mt-5 flex min-h-14 w-full items-center justify-center gap-2.5 rounded-full bg-primary px-4 text-base font-medium text-on-primary transition active:scale-[0.99]">
          <PhoneIcon /> <span className="text-left">{howOpen ? t("Hide hotlines", "Ẩn số tổng đài") : t("Show official hotlines", "Xem số tổng đài chính thức")}</span>
        </button>
        {howOpen && (
          <div id="call-how" className="mt-4 rounded-xl bg-container p-4">
            <p className="font-medium">{t("Official hotlines", "Tổng đài chính thức")}</p>
            <div className="mt-2"><HotlineList /></div>
            <p className="mt-4 font-medium">{t("Bank not listed?", "Không thấy ngân hàng của bạn?")}</p>
            <div className="mt-2 flex gap-3 text-sm leading-relaxed text-ink-body">
              <svg width="72" height="46" viewBox="0 0 72 46" aria-hidden="true" className="flex-none">
                <rect x="0.5" y="0.5" width="71" height="45" rx="7" fill="var(--container)" stroke="var(--line)" />
                <rect x="0" y="7" width="72" height="9" fill="var(--ink-body)" />
                <rect x="6" y="24" width="38" height="7" rx="3" fill="var(--caution)" />
              </svg>
              <ol className="list-decimal space-y-1 pl-4">
                <li>{t("Open your banking app and find Support or Contact. The call button there dials the real hotline.", "Mở ứng dụng ngân hàng, tìm mục Hỗ trợ hoặc Liên hệ. Nút gọi ở đó sẽ gọi đúng tổng đài thật.")}</li>
                <li>{t("Or turn your card over: the official number is printed near the signature strip.", "Hoặc lật mặt sau thẻ: số chính thức được in gần ô chữ ký.")}</li>
              </ol>
            </div>
            <p className="mt-2 text-xs text-ink-muted">{t("Kip does not call for you. You call from your own phone.", "Kip không gọi thay bạn. Bạn gọi bằng điện thoại của mình.")}</p>
          </div>
        )}
        {calledTime ? (
          <div className="mt-4 rounded-[16px] bg-primary-soft px-4 py-3 text-sm text-primary-ink">
            <p className="font-medium">{t(`You called at ${calledTime}.`, `Bạn đã gọi lúc ${calledTime}.`)}</p>
            <p className="mt-0.5">{t("Next: save your evidence below, then report it to the police.", "Tiếp theo: lưu lại bằng chứng ở bên dưới, rồi báo công an.")}</p>
            <button type="button" onClick={() => markCalled(false)} className="mt-1 min-h-11 font-medium underline">{t("Couldn’t get through, undo", "Chưa gọi được, bỏ đánh dấu")}</button>
          </div>
        ) : (
          <button type="button" onClick={() => markCalled(true)}
            className="mt-3 flex min-h-12 w-full items-center justify-center rounded-full bg-surface px-4 font-medium text-primary-ink ring-1 ring-line-strong">{t("I’ve made the call", "Tôi đã gọi xong")}</button>
        )}
      </div>

      <section aria-labelledby="say" className={`${card} mt-4 p-5`}>
        <h2 id="say" className="font-medium">{t("When the hotline answers, tell them", "Khi tổng đài nghe máy, hãy nói")}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-ink-body">{SAY(t).map((x) => <li key={x}>{x}</li>)}</ul>
        <h3 className="mt-4 font-medium">{t("After the call, write down", "Sau cuộc gọi, ghi lại")}</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-ink-body">{NOTE(t).map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="mt-3 text-sm text-ink-muted">{t("Keep the call reference. The bank and the police may ask for it.", "Giữ lại mã tham chiếu cuộc gọi. Ngân hàng và công an có thể sẽ hỏi.")}</p>
      </section>

      <div className="mt-4 flex gap-3 rounded-2xl bg-caution-soft px-5 py-4 text-sm leading-relaxed text-caution-ink">
        <span className="mt-0.5"><ShieldIcon /></span>
        <p>{t(<>Do not send more money to anyone who promises to get it back for you, including people who say they are police, lawyers or a &ldquo;recovery service&rdquo;. Kip and banks never ask for your password or OTP.</>, <>Đừng chuyển thêm tiền cho bất kỳ ai hứa lấy lại tiền giúp bạn, kể cả người tự nhận là công an, luật sư hay “dịch vụ thu hồi tiền”. Kip và ngân hàng không bao giờ hỏi mật khẩu hay mã OTP của bạn.</>)}</p>
      </div>

      <section aria-labelledby="leak" className={`${card} mt-4 p-5`}>
        <h2 id="leak" className="font-medium">{t("If you shared more than money", "Nếu bạn đã để lộ thêm thông tin")}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-ink-body">{LEAK(t).map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <SectionTitle>{t("Once you have called", "Sau khi đã gọi")}</SectionTitle>
      <p className="mt-1 px-1 text-sm text-ink-muted">{t("Less urgent than the call. Do it when you are ready.", "Không gấp bằng cuộc gọi. Làm khi bạn sẵn sàng.")}</p>
      <ol className={`${card} mt-3 overflow-hidden`}>
        {AFTER(t).map((s, i) => (
          <li key={s.n} className={`flex gap-4 px-5 py-5 ${i > 0 ? "border-t border-line" : ""}`}>
            <IconDot size={40}><span className="text-base font-medium tabular-nums">{s.n}</span></IconDot>
            <div className="min-w-0">
              <h3 className="font-medium">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-body">{s.body}</p>
              {s.n === 3 && <Link href="/after#police" className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-primary-ink">{t("How to report to the police", "Cách báo công an")}</Link>}
            </div>
          </li>
        ))}
      </ol>

      <section id="ev" aria-labelledby="ev-h" className="scroll-mt-4">
        <div className="flex items-baseline justify-between">
          <SectionTitle id="ev-h">{t("Evidence to save", "Bằng chứng cần lưu")}</SectionTitle>
          <span className="rounded-full bg-container px-3 py-1 text-sm font-medium tabular-nums text-primary-ink">{done}/{EVIDENCE_COUNT}</span>
        </div>
        <p className="mt-1 px-1 text-sm text-ink-muted">{t("Tick items to remember what you have saved. Ticks stay on this device only.", "Đánh dấu để nhớ mình đã lưu những gì. Dấu tích chỉ lưu trên máy này.")}</p>
        <ul className={`${card} mt-3 overflow-hidden`}>
          {EVIDENCE(t).map((e, i) => (
            <li key={e} className={i > 0 ? "border-t border-line" : ""}>
              <label className="flex min-h-14 cursor-pointer items-center gap-4 px-5 py-4 text-[15px] leading-snug">
                <input type="checkbox" checked={checked[i]} onChange={() => toggle(i)} className="peer sr-only" />
                <span className={`flex size-6 flex-none items-center justify-center rounded-full ring-2 transition peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-ink ${checked[i] ? "bg-primary-ink text-white ring-primary-ink" : "bg-surface ring-line-strong"}`}>
                  {checked[i] && <CheckIcon size={16} />}
                </span>
                <span className={checked[i] ? "text-ink-muted line-through decoration-ink-faint" : ""}>{e}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>


      <div className="fixed inset-x-0 bottom-0 z-20 bg-surface/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_16px_rgba(9,9,9,0.06)] backdrop-blur">
        <div className="mx-auto flex max-w-md gap-2">
          {calledTime ? (
            <>
              <button type="button" onClick={openHow} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-surface font-medium text-primary-ink ring-1 ring-line-strong">
                <PhoneIcon size={20} /> {t("Hotline", "Tổng đài")}
              </button>
              <ButtonLink href="/after" className="min-h-12 flex-1 px-4">{t("Next steps", "Bước tiếp theo")}</ButtonLink>
            </>
          ) : (
            <>
              <button type="button" onClick={openHow} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary font-medium text-on-primary">
                <PhoneIcon size={20} /> {t("Find hotline", "Tìm tổng đài")}
              </button>
              <ButtonLink href="/after" variant="secondary" className="min-h-12 flex-1 px-4">{t("Next steps", "Bước tiếp theo")}</ButtonLink>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
