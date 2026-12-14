import { ButtonLink, card } from "@/components/ui";
import { IconDot } from "@/components/icons";
import { TAGLINE } from "@/lib/brand";
import { MyCases } from "@/components/my-cases";

/** Ba bên và việc của từng bên. Chỉ nói những gì bản demo thật sự làm. */
const FLOW = [
  { who: "You", what: "Call your own bank first. Then tell Kịp the amount, when it happened, which account you paid, and what happened.", tag: "about 5 minutes" },
  { who: "Kịp", what: "Puts your information into the fields the bank needs, flags what is missing, and keeps a timeline of the case.", tag: "does not hold or freeze money" },
  { who: "Your bank", what: "Staff review the case, accept it or ask for more, then send their own request to the receiving bank. Each step shows up for you.", tag: "in the demo: Bank A (simulated)" },
];

const DEMO_STEPS = [
  { t: "File a case (customer)", d: "Click through 6 steps with sample data already filled in." },
  { t: "Get the 6-digit code", d: "The code is in the simulated inbox, not a real email." },
  { t: "Accept it (bank staff)", d: "Press “Switch to bank staff” in the top bar, open the case, then accept it or ask for more." },
  { t: "Check back (customer)", d: "Go back to the case to see the new milestone, who acts next, and download the summary." },
];

const STATUSES = [
  { s: "Sent to Kịp", m: "Kịp has your case. The bank has not confirmed anything yet." },
  { s: "Accepted by bank", m: "Bank staff accepted your case. This does not mean any money is being held." },
  { s: "In progress", m: "The bank recorded sending a request to the receiving bank." },
];

export default function Home() {
  return (
    <main className="w-full flex-1">
      <section className="mx-auto max-w-5xl px-5 pb-12 pt-10 sm:pt-16">
        <p className="inline-flex rounded-full bg-container px-3 py-1 text-sm font-medium text-primary-ink">Kịp · {TAGLINE}</p>
        <h1 className="mt-4 max-w-2xl text-[32px] font-medium leading-[1.15] tracking-tight text-balance sm:text-5xl">Just sent money to a scammer? Tell your bank first, then let Kịp record the full story.</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-body">
          Kịp helps you describe what happened in the way your bank needs it, and shows you which step your case is at. Kịp is not a bank or the police, and it never asks for your password or OTP.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/khan" className="min-h-14 px-7 text-lg">I just sent money to a scammer</ButtonLink>
          <ButtonLink href="#cach-hoat-dong" variant="secondary" className="min-h-14 px-6">See how Kịp works</ButtonLink>
        </div>
        <div className="max-w-md"><MyCases /></div>
      </section>

      <section id="thu-demo" className="mx-auto max-w-5xl scroll-mt-4 px-5">
        <div className={`${card} p-6 sm:p-8`}>
          <h2 className="text-2xl font-medium tracking-tight">Try the demo in 3 minutes</h2>
          <p className="mt-2 max-w-2xl text-ink-body">You play both roles: the <b className="font-medium">customer</b> who was just scammed, and a <b className="font-medium">staff member</b> at Bank A (simulated). Sample story: Lan (a made-up persona) paid a 12,500,000&nbsp;VND deposit to a fake online seller. All data is fake, so no real details are needed.</p>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {DEMO_STEPS.map((x, i) => (
              <li key={x.t} className="rounded-[20px] bg-surface p-5">
                <IconDot tone={i === 0 ? "solid" : "neutral"} size={32}><span className="text-sm font-medium">{i + 1}</span></IconDot>
                <p className="mt-3 font-medium">{x.t}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-body">{x.d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/khai-bao?mau=1">Start with sample data</ButtonLink>
            <ButtonLink href="/nhan-vien" variant="secondary">Preview the bank staff view</ButtonLink>
          </div>
          <p className="mt-4 text-sm text-ink-muted">The demo sends no real email, makes no calls and connects to no bank. Each browser gets its own simulated bank with a few sample cases, deleted after 30 days without use.</p>
        </div>
      </section>

      <section id="cach-hoat-dong" className="scroll-mt-4">
        <div className="mx-auto max-w-5xl px-5 py-10 sm:py-14">
          <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">Three parties, one job each</h2>
          <p className="mt-2 max-w-xl text-ink-body">Kịp sits in the middle so the information is passed on once, correctly. The bank makes the decisions.</p>

          <ol className="mt-8 grid gap-3 sm:grid-cols-3">
            {FLOW.map((f, i) => (
              <li key={f.who} className={`${card} p-6`}>
                <IconDot tone={i === 1 ? "solid" : "primary"} size={40}><span className="font-medium tabular-nums">{i + 1}</span></IconDot>
                <h3 className="mt-4 text-xl font-medium">{f.who}</h3>
                <p className="mt-2 leading-relaxed text-ink-body">{f.what}</p>
                <p className="mt-4 inline-flex rounded-full bg-surface px-3 py-1 text-sm text-ink-muted">{f.tag}</p>
              </li>
            ))}
          </ol>

          <h3 className="mt-12 text-lg font-medium">You will see your case pass three milestones</h3>
          <p className="mt-1 text-sm text-ink-muted">A milestone changes only when the person responsible confirms it. Kịp does not guess. In the demo, &ldquo;the bank&rdquo; is Bank A (simulated), not a real bank.</p>
          <dl className="mt-5 grid gap-3 sm:grid-cols-3">
            {STATUSES.map((x, i) => (
              <div key={x.s} className={`${card} p-6`}>
                <div className="flex gap-1.5" aria-hidden="true">{STATUSES.map((_, j) => <span key={j} className={`h-1.5 w-8 rounded-full ${j <= i ? "bg-primary" : "bg-container-high"}`} />)}</div>
                <dt className="mt-4 font-medium">{x.s}</dt>
                <dd className="mt-1 text-sm leading-relaxed text-ink-body">{x.m}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-14 text-sm leading-relaxed text-ink-body">
        <div className="grid gap-3">
          <div className={`${card} p-6`}>
            <h2 className="text-base font-medium text-ink">What Kịp does not do</h2>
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
