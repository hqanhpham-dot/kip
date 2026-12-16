"use client";
import { useEffect, useState } from "react";
import { ButtonLink, SectionTitle, card } from "@/components/ui";
import { CALLED_KEY } from "@/app/report/draft";
import { CheckIcon, IconDot, PhoneIcon, ShieldIcon } from "@/components/icons";
import { HotlineList } from "@/components/hotline-list";
import Link from "next/link";

const EVIDENCE = [
  "Screenshot of the transaction in your banking app (amount, time, receiving account)",
  "Messages or chats with the scammer (Zalo, Messenger, SMS)",
  "The scammer's phone number and social media account names",
  "Links, websites or apps they told you to open",
  "Transfer receipt or confirmation email",
];
const EV_KEY = "kip.khan.evidence";


/** Nói gì khi gọi: đúng các mục ngân hàng cần để tra giao dịch (trường của Mẫu 01). */
const SAY = [
  "You were just tricked into sending money and want to report it now",
  "The amount, date and time of the transfer (an estimate is fine)",
  "The receiving account and bank, if they are on the receipt",
  "What the scammer said to get you to pay",
  "If you read an OTP or password to a stranger, say so, so the hotline can help you lock your services",
];
/** Ghi lại sau cuộc gọi. Không phải tổng đài nào cũng cho mã; có thì ghi. */
const NOTE = [
  "The time you called",
  "The call reference number, if the hotline gives one",
  "What the bank told you to do next",
];

/** Lộ thêm thông tin: việc cần làm ngay (theo khuyến nghị của Bộ Công an được báo chí dẫn lại, 11/2026). */
const LEAK = [
  "Read an OTP, password or card number to someone: tell the hotline and ask them to lock those services.",
  "Installed an app they sent you: turn off Wi-Fi and mobile data on that phone, and use another device for banking.",
  "Change your email password first, from a device you trust, then your other passwords.",
  "Phone suddenly has no signal, or you got a SIM change message you did not ask for: call your mobile carrier.",
  "Your social media account was taken over: warn friends and family through another channel.",
];

/** Việc làm sau khi đã gọi ngân hàng. Không bắt buộc, không gấp bằng cuộc gọi. */
const AFTER = [
  { n: 2, title: "Save evidence", body: "Take screenshots of the transaction, messages, phone numbers and links. Do not delete your chat with the scammer." },
  { n: 3, title: "Report to the police", body: "At your local police station, or in the VNeID app. Bring your transaction record and screenshots. Reporting early does not guarantee the money comes back, but waiting gives the money more time to move." },
  { n: 4, title: "Write it down once (Kip demo)", body: "Kip shows how one written record could save you retelling the story. In this demo, filing reaches no bank or police." },
];

export default function Khan() {
  const [howOpen, setHowOpen] = useState(false);
  const [checked, setChecked] = useState<boolean[]>(() => EVIDENCE.map(() => false));
  const [calledAt, setCalledAt] = useState<string | null>(null);
  useEffect(() => {
    // Chỉ lưu dấu tích trên máy này, không gửi đi đâu.
    try {
      const v = JSON.parse(localStorage.getItem(EV_KEY) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(v) && v.length === EVIDENCE.length) setChecked(v.map(Boolean));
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
  const calledTime = calledAt ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" }).format(new Date(calledAt)) : null;
  // Việc đang ở: chưa gọi thì là gọi; gọi rồi thì lưu bằng chứng và khai báo.
  const STEPS = [
    { n: 1, label: "Call your bank's hotline", status: calledTime ? `Called at ${calledTime}` : "Do it now", done: !!calledTime, href: "#goi" },
    { n: 2, label: "Save evidence", status: `${done}/${EVIDENCE.length} saved`, done: done === EVIDENCE.length, href: "#ev" },
    { n: 3, label: "Report to the police", status: "Today, at the station or in VNeID", done: false, href: "/after#police" },
    { n: 4, label: "Write it down on Kip (demo)", status: calledTime ? "When you are ready" : "After the call", done: false, href: "/report" },
  ];
  const openHow = () => { setHowOpen(true); document.getElementById("goi")?.scrollIntoView({ behavior: "smooth", block: "start" }); };

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 pb-36 pt-6">
      <p className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-3 py-1 text-sm font-medium text-danger-ink">
        <span className="size-1.5 rounded-full bg-danger" /> You think you just sent money to a scammer
      </p>
      <h1 className="mt-4 px-1 text-[30px] font-medium leading-[1.2] tracking-tight text-balance">Call your bank now</h1>
      <p className="mt-3 px-1 leading-relaxed text-ink-body">Your bank needs to know as soon as possible. Kip is not a bank or the police and cannot freeze accounts.</p>

      <nav aria-labelledby="order" className={`${card} mt-6 p-5`}>
        <h2 id="order" className="font-medium">Do these in order</h2>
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
            <p className="font-medium">Now: call your bank</p>
            <p className="text-sm text-ink-muted">The bank you sent the money from. Tell them the amount, when, and to which account.</p>
          </div>
        </div>
        <button type="button" onClick={() => setHowOpen((o) => !o)} aria-expanded={howOpen} aria-controls="call-how"
          className="mt-5 flex min-h-14 w-full items-center justify-center gap-2.5 rounded-full bg-primary px-4 text-base font-medium text-on-primary transition active:scale-[0.99]">
          <PhoneIcon /> <span className="text-left">{howOpen ? "Hide hotlines" : "Show official hotlines"}</span>
        </button>
        {howOpen && (
          <div id="call-how" className="mt-4 rounded-xl bg-container p-4">
            <p className="font-medium">Official hotlines</p>
            <div className="mt-2"><HotlineList /></div>
            <p className="mt-4 font-medium">Bank not listed?</p>
            <div className="mt-2 flex gap-3 text-sm leading-relaxed text-ink-body">
              <svg width="72" height="46" viewBox="0 0 72 46" aria-hidden="true" className="flex-none">
                <rect x="0.5" y="0.5" width="71" height="45" rx="7" fill="var(--container)" stroke="var(--line)" />
                <rect x="0" y="7" width="72" height="9" fill="var(--ink-body)" />
                <rect x="6" y="24" width="38" height="7" rx="3" fill="var(--caution)" />
              </svg>
              <ol className="list-decimal space-y-1 pl-4">
                <li>Open your banking app and find Support or Contact. The call button there dials the real hotline.</li>
                <li>Or turn your card over: the official number is printed near the signature strip.</li>
              </ol>
            </div>
            <p className="mt-2 text-xs text-ink-muted">Kip does not call for you. You call from your own phone.</p>
          </div>
        )}
        {calledTime ? (
          <div className="mt-4 rounded-[16px] bg-primary-soft px-4 py-3 text-sm text-primary-ink">
            <p className="font-medium">You called at {calledTime}.</p>
            <p className="mt-0.5">Next: save your evidence below, then report it to the police.</p>
            <button type="button" onClick={() => markCalled(false)} className="mt-1 min-h-11 font-medium underline">Couldn’t get through, undo</button>
          </div>
        ) : (
          <button type="button" onClick={() => markCalled(true)}
            className="mt-3 flex min-h-12 w-full items-center justify-center rounded-full bg-surface px-4 font-medium text-primary-ink ring-1 ring-line-strong">I’ve made the call</button>
        )}
      </div>

      <section aria-labelledby="say" className={`${card} mt-4 p-5`}>
        <h2 id="say" className="font-medium">When the hotline answers, tell them</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-ink-body">{SAY.map((x) => <li key={x}>{x}</li>)}</ul>
        <h3 className="mt-4 font-medium">After the call, write down</h3>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-ink-body">{NOTE.map((x) => <li key={x}>{x}</li>)}</ul>
        <p className="mt-3 text-sm text-ink-muted">Keep the call reference. The bank and the police may ask for it.</p>
      </section>

      <div className="mt-4 flex gap-3 rounded-2xl bg-caution-soft px-5 py-4 text-sm leading-relaxed text-caution-ink">
        <span className="mt-0.5"><ShieldIcon /></span>
        <p>Do not send more money to anyone who promises to get it back for you, including people who say they are police, lawyers or a &ldquo;recovery service&rdquo;. Kip and banks never ask for your password or OTP.</p>
      </div>

      <section aria-labelledby="leak" className={`${card} mt-4 p-5`}>
        <h2 id="leak" className="font-medium">If you shared more than money</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-ink-body">{LEAK.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <SectionTitle>Once you have called</SectionTitle>
      <p className="mt-1 px-1 text-sm text-ink-muted">Less urgent than the call. Do it when you are ready.</p>
      <ol className={`${card} mt-3 overflow-hidden`}>
        {AFTER.map((s, i) => (
          <li key={s.n} className={`flex gap-4 px-5 py-5 ${i > 0 ? "border-t border-line" : ""}`}>
            <IconDot size={40}><span className="text-base font-medium tabular-nums">{s.n}</span></IconDot>
            <div className="min-w-0">
              <h3 className="font-medium">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-body">{s.body}</p>
              {s.n === 3 && <Link href="/after#police" className="mt-1 inline-flex min-h-11 items-center text-sm font-medium text-primary-ink">How to report to the police</Link>}
            </div>
          </li>
        ))}
      </ol>

      <section id="ev" aria-labelledby="ev-h" className="scroll-mt-4">
        <div className="flex items-baseline justify-between">
          <SectionTitle id="ev-h">Evidence to save</SectionTitle>
          <span className="rounded-full bg-container px-3 py-1 text-sm font-medium tabular-nums text-primary-ink">{done}/{EVIDENCE.length}</span>
        </div>
        <p className="mt-1 px-1 text-sm text-ink-muted">Tick items to remember what you have saved. Ticks stay on this device only.</p>
        <ul className={`${card} mt-3 overflow-hidden`}>
          {EVIDENCE.map((e, i) => (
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
                <PhoneIcon size={20} /> Hotline
              </button>
              <ButtonLink href="/after" className="min-h-12 flex-1 px-4">Next steps</ButtonLink>
            </>
          ) : (
            <>
              <button type="button" onClick={openHow} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary font-medium text-on-primary">
                <PhoneIcon size={20} /> Find hotline
              </button>
              <ButtonLink href="/after" variant="secondary" className="min-h-12 flex-1 px-4">Next steps</ButtonLink>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
