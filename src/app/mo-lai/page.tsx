"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDemoSession } from "@/lib/demo-session";
import { Back, Button, ErrorBox, Field, Loading, inputCls } from "@/components/ui";

/** Mở lại hồ sơ trên trình duyệt khác bằng mã hồ sơ + mã khôi phục (dùng một lần). */
export default function MoLai() {
  const router = useRouter();
  const { session, error } = useDemoSession();
  const [caseCode, setCaseCode] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (error) return <ErrorBox>Could not open the demo session: {error}</ErrorBox>;
  if (!session) return <Loading />;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    if (!caseCode.trim() || code.replace(/[^0-9a-z]/gi, "").length !== 12) { setErr("Enter the case code and all 12 characters of the recovery code."); return; }
    setBusy(true); setErr(null);
    const { data, error: e2 } = await session.sb.rpc("redeem_recovery_code", { p_case_code: caseCode.trim(), p_code: code });
    setBusy(false);
    if (e2) {
      setErr(e2.message.includes("locked")
        ? "Too many wrong tries, so this code is locked. Open the case in your old browser and create a new code."
        : "The case code or recovery code is not correct.");
      return;
    }
    if (!data) { setErr("The case code or recovery code is not correct."); return; }
    router.push(`/ho-so/${data as string}`);
  }

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-6">
      <Back href="/">Home</Back>
      <h1 className="mt-4 px-1 text-[26px] font-medium tracking-tight">Reopen a case on this device</h1>
      <p className="mt-2 text-ink-body">Use the recovery code you created on your case page. Each code works once. After that, the case opens only in this browser and no longer in the old one.</p>
      <form onSubmit={submit} noValidate>
        <Field id="case-code" label="Case code" hint="for example: KIP-DEMO-1234">
          <input id="case-code" className={inputCls()} autoCapitalize="characters" autoComplete="off" value={caseCode} onChange={(e) => setCaseCode(e.target.value)} />
        </Field>
        <Field id="rcode" label="Recovery code" hint="12 characters, like XXXX-XXXX-XXXX" error={err}>
          <input id="rcode" className={`${inputCls(err ? "error" : "default")} font-mono tracking-widest`} autoCapitalize="characters" autoComplete="off" spellCheck={false}
            aria-describedby={err ? "rcode-err" : "rcode-hint"} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </Field>
        <Button type="submit" className="mt-6 w-full" disabled={busy}>{busy ? "Opening…" : "Open case"}</Button>
      </form>
      <p className="mt-6 text-sm text-ink-muted">Kịp will never ask for this code by phone or message. Do not give it to anyone, even someone who says they work for a bank.</p>
    </main>
  );
}
