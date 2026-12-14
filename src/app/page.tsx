import { ButtonLink, card } from "@/components/ui";
import { IconDot } from "@/components/icons";
import { TAGLINE } from "@/lib/brand";
import { MyCases } from "@/components/my-cases";

/** Ba bên và việc của từng bên. Chỉ nói những gì bản demo thật sự làm. */
const FLOW = [
  { who: "You", what: "Call your own bank first. Then tell Kip the amount, when it happened, which account you paid, and what happened.", tag: "about 5 minutes" },
  { who: "Kip", what: "Puts your information into the fields the bank needs, flags what is missing, and keeps a timeline of the case.", tag: "does not hold or freeze money" },
  { who: "Your bank", what: "Staff review the case, accept it or ask for more, then send their own request to the receiving bank. Each step shows up for you.", tag: "in the demo: Bank A (simulated)" },
];

const DEMO_STEPS = [
  { t: "File a case (customer)", d: "Click through 6 steps with sample data already filled in." },
  { t: "Get the 6-digit code", d: "The code is in the simulated inbox, not a real email." },
  { t: "Accept it (bank staff)", d: "Press “Switch to bank staff” in the top bar, open the case, then accept it or ask for more." },
  { t: "Check back (customer)", d: "Go back to the case to see the new milestone, who acts next, and download the summary." },
];

const STATUSES = [
  { s: "Sent to Kip", m: "Kip has your case. The bank has not confirmed anything yet." },
  { s: "Accepted by bank", m: "Bank staff accepted your case. This does not mean any money is being held." },
  { s: "In progress", m: "The bank recorded sending a request to the receiving bank." },
];

export default function Home() {
  return (
    <main className="w-full flex-1">
      <section className="mx-auto grid max-w-5xl gap-10 px-5 pb-12 pt-10 sm:pt-16 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div>
        <p className="inline-flex rounded-full bg-container px-3 py-1 text-sm font-medium text-primary-ink">Kip · {TAGLINE}</p>
        <h1 className="mt-4 max-w-2xl text-[32px] font-medium leading-[1.15] tracking-tight text-balance sm:text-5xl">Just sent money to a scammer? Tell your bank first, then let Kip record the full story.</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-body">
          Kip helps you describe what happened in the way your bank needs it, and shows you which step your case is at. Kip is not a bank or the police, and it never asks for your password or OTP.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/urgent" className="min-h-14 px-7 text-lg">I just sent money to a scammer</ButtonLink>
          <ButtonLink href="#how-it-works" variant="secondary" className="min-h-14 px-6">See how Kip works</ButtonLink>
        </div>
        <div className="max-w-md"><MyCases /></div>
        </div>

        {/* Xem trước trang hồ sơ: cho người mới thấy họ sẽ nhận được gì, thay cho khối giải thích mốc ở cuối trang. */}
        <figure className={`${card} p-5 lg:mt-12`}>
          <figcaption className="text-xs font-medium uppercase tracking-wide text-ink-muted">What your case page shows</figcaption>
          <p className="mt-3 text-sm text-ink-muted">Case <span className="font-medium text-ink">KIP-DEMO-1110</span></p>
          <p className="mt-0.5 font-medium">Sent to Kip, waiting for the bank to accept</p>
          <ol className="mt-4 space-y-3">
            {STATUSES.map((x, i) => (
              <li key={x.s} className="flex gap-3">
                <span aria-hidden="true" className={`mt-1.5 size-2.5 flex-none rounded-full ${i === 0 ? "bg-primary-ink" : i === 1 ? "bg-caution" : "bg-container-high"}`} />
                <span>
                  <span className={`block text-sm font-medium ${i > 1 ? "text-ink-muted" : "text-ink"}`}>{x.s}{i === 0 ? " · done" : i === 1 ? " · waiting" : ""}</span>
                  <span className="block text-sm leading-relaxed text-ink-muted">{x.m}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-ink-muted">A milestone changes only when the person responsible confirms it. Kip does not guess.</p>
        </figure>
      </section>

      <section id="try-demo" className="mx-auto max-w-5xl scroll-mt-4 px-5">
        <div className={`${card} p-6 sm:p-8`}>
          <h2 className="text-2xl font-medium tracking-tight">Try the demo in 3 minutes</h2>
          <p className="mt-2 max-w-2xl text-ink-body">You play both roles: the <b className="font-medium">customer</b> who was just scammed, and a <b className="font-medium">staff member</b> at Bank A (simulated). Sample story: Lan (a made-up persona) paid a 12,500,000&nbsp;VND deposit to a fake online seller. All data is fake, so no real details are needed.</p>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {DEMO_STEPS.map((x, i) => (
              <li key={x.t} className="rounded-xl bg-container p-5">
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

      <section id="how-it-works" className="scroll-mt-4">
        <div className="mx-auto max-w-5xl px-5 py-10 sm:py-14">
          <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">Three parties, one job each</h2>
          <p className="mt-2 max-w-xl text-ink-body">Kip sits in the middle so the information is passed on once, correctly. The bank makes the decisions.</p>

          <ol className="mt-8 grid gap-3 sm:grid-cols-3">
            {FLOW.map((f, i) => (
              <li key={f.who} className={`${card} p-6`}>
                <IconDot tone={i === 1 ? "solid" : "primary"} size={40}><span className="font-medium tabular-nums">{i + 1}</span></IconDot>
                <h3 className="mt-4 text-xl font-medium">{f.who}</h3>
                <p className="mt-2 leading-relaxed text-ink-body">{f.what}</p>
                <p className="mt-4 inline-flex rounded-full bg-container px-3 py-1 text-sm text-ink-muted">{f.tag}</p>
              </li>
            ))}
          </ol>

        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-14 text-sm leading-relaxed text-ink-body">
        <div className="grid gap-3">
          <div className={`${card} p-6`}>
            <h2 className="text-base font-medium text-ink">What Kip does not do</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Freeze accounts or hold money. Only banks can do that.</li>
              <li>Promise to get your money back.</li>
              <li>Ask for your password, PIN or OTP.</li>
              <li>Connect to real banks. This is a simulation.</li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}
