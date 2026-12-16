import Link from "next/link";
import { ButtonLink, card } from "@/components/ui";
import { IconDot } from "@/components/icons";
import { MyCases } from "@/components/my-cases";
import { HotlineList } from "@/components/hotline-list";

/** 30 phút đầu: lời khuyên thật, theo thứ tự. Chi tiết ở /urgent. */
const FIRST = [
  { t: "Call your bank now", d: "The bank you sent the money from. Ask them to review the transfer and contact the receiving bank. Have the amount, time and receiving account ready." },
  { t: "Stop contact and lock what leaked", d: "Do not reply to the scammer. If you shared an OTP, password or card details, tell the hotline so they can lock those services." },
  { t: "Save evidence", d: "Screenshot the transaction, chats, phone numbers and links before anything is deleted." },
  { t: "Report to the police", d: "At your local police station or through the VNeID app. Earlier is better." },
];

/** Kip giúp gì sau cuộc gọi. Đây là giả thuyết sản phẩm, chưa thử với người dùng thật. */
const HELPS = [
  { t: "Tell the story once", d: "One form in the fields banks ask for (Form 01), so you do not have to retell it to the bank, the police and your family." },
  { t: "A summary to bring to the police", d: "Print or download your case summary with the transaction, timeline and evidence list." },
  { t: "Nothing important gets lost", d: "A checklist of what to save, and a place to note the hotline call reference." },
  { t: "Your own timeline", d: "Record what you have done yourself (called the bank, reported to the police), even if no bank replies on Kip." },
];

const DEMO_STEPS = [
  { t: "File a case (customer)", d: "Click through 6 steps with sample data already filled in." },
  { t: "Get the 6-digit code", d: "The code is in the simulated inbox, not a real email." },
  { t: "Accept it (bank staff)", d: "Press “Switch to bank staff” in the top bar, open the case, then accept it or ask for more." },
  { t: "Check back (customer)", d: "Go back to the case to see the new milestone, who acts next, and download the summary." },
];

/** Vì sao ngân hàng nhận hồ sơ qua Kip. Giả thuyết, chưa ngân hàng nào xác nhận. */
const FOR_BANKS = [
  "Cases arrive with the Form 01 fields filled in and flagged when something is missing, so fewer call-backs.",
  "Evidence is attached to the case instead of sent in pieces over chat apps.",
  "The customer's call reference lets staff match the case to the hotline call.",
  "The customer sees each confirmed step, which may mean fewer “any news?” calls.",
];

export default function Home() {
  return (
    <main className="w-full flex-1">
      <section className="mx-auto max-w-5xl px-5 pb-10 pt-10 sm:pt-14">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-3 py-1 text-sm font-medium text-danger-ink">
          <span className="size-1.5 rounded-full bg-danger" /> If you were just scammed
        </p>
        <h1 className="mt-4 max-w-3xl text-[32px] font-medium leading-[1.15] tracking-tight text-balance sm:text-5xl">Just sent money to a scammer? Call your bank now.</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-body">
          Only the bank you paid from can ask the receiving bank to act, and the first minutes matter most. Kip is not a bank or the police, cannot freeze accounts and never asks for your password or OTP.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/urgent" className="min-h-14 px-7 text-lg">What to do in the first 30 minutes</ButtonLink>
          <ButtonLink href="#hotlines" variant="secondary" className="min-h-14 px-6">Bank hotlines</ButtonLink>
        </div>
        <div className="max-w-md"><MyCases /></div>
      </section>

      <section aria-labelledby="first" className="mx-auto grid max-w-5xl gap-4 px-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className={`${card} p-6`}>
          <h2 id="first" className="text-xl font-medium tracking-tight">The first 30 minutes</h2>
          <ol className="mt-4 space-y-4">
            {FIRST.map((x, i) => (
              <li key={x.t} className="flex gap-3">
                <IconDot tone={i === 0 ? "danger" : "neutral"} size={32}><span className="text-sm font-medium">{i + 1}</span></IconDot>
                <span className="min-w-0">
                  <span className="block font-medium">{x.t}</span>
                  <span className="mt-0.5 block text-[15px] leading-relaxed text-ink-body">{x.d}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1">
            <Link href="/urgent" className="inline-flex min-h-11 items-center font-medium text-primary-ink">Full checklist and what to say on the call</Link>
            <Link href="/after" className="inline-flex min-h-11 items-center font-medium text-primary-ink">Reporting to the police, first 24 hours</Link>
          </div>
        </div>
        <div id="hotlines" className={`${card} scroll-mt-4 p-6`}>
          <h2 className="text-xl font-medium tracking-tight">Official bank hotlines</h2>
          <div className="mt-3"><HotlineList compact /></div>
        </div>
      </section>

      <section aria-labelledby="helps" className="mx-auto max-w-5xl px-5 py-12">
        <h2 id="helps" className="text-2xl font-medium tracking-tight sm:text-3xl">Where Kip fits: after the call</h2>
        <p className="mt-2 max-w-2xl text-ink-body">You do not need Kip to call your bank. Kip is meant for the hours after, when you have to explain the same thing to several people and keep track of what happened.</p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {HELPS.map((x) => (
            <li key={x.t} className={`${card} p-5`}>
              <p className="font-medium">{x.t}</p>
              <p className="mt-1 text-[15px] leading-relaxed text-ink-body">{x.d}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink-muted">
          Sending a case to Kip does not notify your bank or the police. You still need to call your bank and report to the police yourself.
        </p>
      </section>

      <section id="try-demo" aria-labelledby="demo-h" className="mx-auto max-w-5xl scroll-mt-4 px-5">
        <div className="rounded-2xl bg-container p-6 ring-1 ring-line sm:p-8">
          <p className="inline-flex rounded-full bg-caution-soft px-3 py-1 text-sm font-medium text-caution-ink">Portfolio demo</p>
          <h2 id="demo-h" className="mt-3 text-2xl font-medium tracking-tight">Try the demo in 3 minutes</h2>
          <p className="mt-2 max-w-2xl text-ink-body">
            No bank uses Kip today, so the bank side is simulated. In the demo you play both roles: the <b className="font-medium">customer</b>, and a <b className="font-medium">staff member</b> at a made-up bank. Sample story: Lan (a made-up persona) paid a 12,500,000&nbsp;VND deposit to a fake online seller. Do not enter real information.
          </p>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {DEMO_STEPS.map((x, i) => (
              <li key={x.t} className="rounded-xl bg-surface p-5 ring-1 ring-line">
                <IconDot tone={i === 0 ? "solid" : "neutral"} size={32}><span className="text-sm font-medium">{i + 1}</span></IconDot>
                <p className="mt-3 font-medium">{x.t}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-body">{x.d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/report?sample=1">Start with sample data</ButtonLink>
            <ButtonLink href="/staff" variant="secondary">Preview the bank staff view</ButtonLink>
          </div>
          <p className="mt-4 text-sm text-ink-muted">The demo sends no real email, makes no calls and connects to no bank. Each browser gets its own simulated bank with a few sample cases, deleted after 30 days without use.</p>
        </div>
      </section>

      <section aria-labelledby="banks" className="mx-auto max-w-5xl px-5 py-12">
        <h2 id="banks" className="text-2xl font-medium tracking-tight sm:text-3xl">For banks: why receive cases through Kip</h2>
        <p className="mt-2 max-w-2xl text-ink-body">The bank still makes every decision. Kip only prepares the information. These are design assumptions; no bank has tested them yet.</p>
        <ul className={`${card} mt-6 list-disc space-y-2 py-5 pl-10 pr-6 leading-relaxed text-ink-body`}>
          {FOR_BANKS.map((x) => <li key={x}>{x}</li>)}
        </ul>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-14 text-sm leading-relaxed text-ink-body">
        <div className={`${card} p-6`}>
          <h2 className="text-base font-medium text-ink">What Kip does not do</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Send your case to your bank or the police. You contact them yourself.</li>
            <li>Freeze accounts or hold money. Only banks can do that.</li>
            <li>Promise to get your money back.</li>
            <li>Ask for your password, PIN or OTP.</li>
          </ul>
        </div>
      </section>
    </main>
  );
}
