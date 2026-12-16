import type { Metadata } from "next";
import { ButtonLink, card } from "@/components/ui";
import { ResetDemo } from "@/components/reset-demo";

export const metadata: Metadata = { title: "About the demo and privacy" };

const DOES = [
  "Tells you what to do right after sending money to a scammer.",
  "Helps you record the transaction, the receiving account, what happened and your evidence, in the fields banks usually ask for.",
  "Lets the bank (here, a simulated bank) review the case, ask for more and record each step. You see those steps on your case page.",
];
const DOESNT = [
  "Does not freeze accounts, hold money or promise to get money back. Only banks can do those things.",
  "Does not connect to any real bank. Bank A and Bank B in the demo are made up.",
  "Does not send real email. The 6-digit code and notices go to the simulated inbox.",
  "Does not ask for passwords, PINs, OTPs or full card numbers.",
];
const DATA = [
  { t: "How you enter the demo", d: "Each browser gets an anonymous session, with no account needed. That session has its own simulated bank, so other visitors cannot see your cases." },
  { t: "What is stored, and where", d: "What you send (cases, messages, evidence files) is stored on Supabase, with servers in Singapore. Files must be JPG, PNG or PDF, up to 10 MB, 5 per case, kept in private storage; file links expire after 10 minutes. Unsent drafts stay only on your device, without your name or email, and are deleted after 24 hours without use; choose \u201cShared device\u201d to save no draft." },
  { t: "When it is deleted", d: "Demo data is deleted 30 days after the session was last active. You can reset the demo below." },
  { t: "Who can see it", d: "Only your own browser session. In the demo the bank staff role is also you, in the same session. Other visitors, real banks and the police cannot see it. The maker can reach the database to keep it running, does not read or share cases, and the 30-day deletion still applies." },
  { t: "Shared with a bank or the police?", d: "No. Kip sends nothing to any bank, the police or any other organisation. If you were really scammed, contact them yourself." },
  { t: "Third parties", d: "The site runs on Vercel. Cloudflare Turnstile checks for bots when a new session opens. Kip does not send your content or files to any AI service." },
  { t: "Email", d: "Your email is only used to receive the code in the simulated inbox. It does not verify your identity. Use a fake address such as name@example.invalid." },
];

export default function VeBanDemo() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-8">
      <h1 className="text-3xl font-medium tracking-tight">About the demo</h1>
      <p className="mt-3 leading-relaxed text-ink-body">
        Kip is a portfolio project. It simulates how someone who just sent money to a scammer reports it to their bank and follows the case.
        <b className="font-medium text-ink"> Do not enter real information.</b> If you really were just scammed, call your bank’s official hotline now.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <ButtonLink href="/urgent" variant="secondary">Official bank hotlines</ButtonLink>
        <ButtonLink href="/after" variant="secondary">Reporting to the police</ButtonLink>
        <ButtonLink href="/#try-demo" variant="secondary">See the demo guide</ButtonLink>
      </div>

      <section aria-labelledby="lam" className={`${card} mt-8 p-6`}>
        <h2 id="lam" className="text-lg font-medium">What Kip does</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink-body">{DOES.map((x) => <li key={x}>{x}</li>)}</ul>
        <h2 className="mt-6 text-lg font-medium">What Kip does not do</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink-body">{DOESNT.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <section aria-labelledby="privacy" className="mt-10">
        <h2 id="privacy" className="text-2xl font-medium tracking-tight">Privacy</h2>
        <dl className="mt-4 divide-y divide-line">
          {DATA.map((x) => (
            <div key={x.t} className="py-4">
              <dt className="font-medium">{x.t}</dt>
              <dd className="mt-1 leading-relaxed text-ink-body">{x.d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="limits" className="mt-8">
        <h2 id="limits" className="text-2xl font-medium tracking-tight">Limits of the demo</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed text-ink-body">
          <li>The bank’s steps are the ones you click in the staff role. No real person handles the case.</li>
          <li>Kip does not compute any official handling deadline. The times staff see are the demo’s internal thresholds.</li>
          <li>Cases are only matched with other cases in the same simulated bank. No outside data is checked.</li>
          <li>Kip has not had a legal compliance review, and no bank has agreed to integrate it.</li>
        </ul>
      </section>

      <section aria-labelledby="maker" className="mt-8">
        <h2 id="maker" className="text-2xl font-medium tracking-tight">Who made Kip</h2>
        <p className="mt-3 leading-relaxed text-ink-body">
          Kip is a portfolio project by Phạm Hoàng Quỳnh Anh, who designed it to practise business and product analysis for fintech. It is not a company and has no partner bank.
          Questions about the project: see the contact details on <a href="https://pham-hoang-quynh-anh.pages.dev" className="font-medium text-primary-ink underline underline-offset-2">pham-hoang-quynh-anh.pages.dev</a>. I cannot help with a real case: please call your bank and the police.
        </p>
      </section>

      <section aria-labelledby="reset" className={`${card} mt-10 p-6`}>
        <h2 id="reset" className="text-lg font-medium">Reset the demo</h2>
        <p className="mt-2 mb-4 leading-relaxed text-ink-body">Want to start over, or let someone else use this device? Reset to get a new session.</p>
        <ResetDemo />
      </section>
    </main>
  );
}
