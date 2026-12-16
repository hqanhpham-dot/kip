import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, card } from "@/components/ui";
import { ShieldIcon } from "@/components/icons";

export const metadata: Metadata = { title: "After you report: the first 24 hours" };

/** Lời khuyên thật (không phải dữ liệu demo). Nguồn: khuyến nghị của Bộ Công an được Báo Văn Hóa dẫn lại (10/11/2026). */
const POLICE_STATION = [
  "Go to the police station of your ward or commune (công an xã, phường).",
  "Bring your ID card, the transaction record from your banking app or a bank statement, and screenshots of the chats.",
  "Tell them the call reference your bank gave you, if any.",
  "A printed case summary helps you tell the story in order. In the Kip demo you can print one from your case page.",
];
const POLICE_VNEID = [
  "Open the VNeID app and sign in.",
  "Go to Other services (Dịch vụ khác), then Petitions and reports on security and order (Kiến nghị, phản ánh về an ninh, trật tự).",
  "Tap Create new request (Tạo mới yêu cầu), describe what happened and attach your screenshots.",
  "Track the request in the same section. Menu names can change between app versions.",
];
const DO = [
  "Keep the hotline call reference and the time you called.",
  "If someone calls saying they are from your bank, hang up and call the official hotline yourself.",
  "Watch your other accounts and cards for payments you did not make.",
  "Keep every chat, number and link. Do not reset your phone before the evidence is saved.",
  "Tell family and friends, so the scammer cannot use your name to trick them.",
];
const AVOID = [
  "Paying anyone who promises to get your money back, for a fee, a deposit or a “release charge”.",
  "Moving money to a “safe account”. Police and banks never ask for this.",
  "Reading an OTP, password or PIN to anyone, including people who say they are police or bank staff.",
  "Installing apps or opening links that a caller sends you.",
  "Arguing with or threatening the scammer. It can make them move the money faster.",
];

export default function After() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-8">
      <h1 className="text-3xl font-medium tracking-tight">After you report: the first 24 hours</h1>
      <p className="mt-3 leading-relaxed text-ink-body">
        Have you called your bank yet? If not, <Link href="/urgent" className="font-medium text-primary-ink underline underline-offset-2">do that first</Link>. Filing a case on Kip does not notify your bank or the police.
      </p>

      <section id="police" aria-labelledby="police-h" className="mt-8 scroll-mt-4">
        <h2 id="police-h" className="text-2xl font-medium tracking-tight">Report to the police</h2>
        <p className="mt-2 leading-relaxed text-ink-body">Do it today. Reporting early does not guarantee the money comes back, but waiting gives it more time to move. If you are in danger right now, call 113.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className={`${card} p-5`}>
            <h3 className="font-medium">At the police station</h3>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-body">{POLICE_STATION.map((x) => <li key={x}>{x}</li>)}</ol>
          </div>
          <div className={`${card} p-5`}>
            <h3 className="font-medium">In the VNeID app</h3>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-body">{POLICE_VNEID.map((x) => <li key={x}>{x}</li>)}</ol>
          </div>
        </div>
      </section>

      <section aria-labelledby="do-h" className={`${card} mt-8 p-6`}>
        <h2 id="do-h" className="text-lg font-medium">Do in the first 24 hours</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-ink-body">{DO.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <section aria-labelledby="avoid-h" className="mt-4 rounded-2xl bg-caution-soft p-6 text-caution-ink">
        <h2 id="avoid-h" className="flex items-center gap-2 text-lg font-medium"><ShieldIcon /> Avoid a second scam</h2>
        <p className="mt-2 text-sm leading-relaxed">People who just lost money are often targeted again by fake “recovery” services, fake lawyers and callers posing as the police.</p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed">{AVOID.map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/urgent" variant="secondary">Bank hotlines and call checklist</ButtonLink>
        <ButtonLink href="/about" variant="secondary">About Kip and privacy</ButtonLink>
      </div>
      <p className="mt-6 text-xs leading-relaxed text-ink-muted">
        Based on Ministry of Public Security advice as reported by <a href="https://baovanhoa.vn/nghi-vua-bi-lua-qua-tin-nhan-30-phut-dau-can-lam-gi-de-giu-tien.html" className="underline underline-offset-2" rel="noopener noreferrer">Báo Văn Hóa (10 Nov 2026)</a>. Kip is a portfolio project, not legal advice.
      </p>
    </main>
  );
}
