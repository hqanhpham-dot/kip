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

  if (error) return <ErrorBox>Không mở được phiên demo: {error}</ErrorBox>;
  if (!session) return <Loading />;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    if (!caseCode.trim() || code.replace(/[^0-9a-z]/gi, "").length !== 12) { setErr("Nhập mã hồ sơ và đủ 12 ký tự của mã khôi phục."); return; }
    setBusy(true); setErr(null);
    const { data, error: e2 } = await session.sb.rpc("redeem_recovery_code", { p_case_code: caseCode.trim(), p_code: code });
    setBusy(false);
    if (e2) {
      setErr(e2.message.includes("locked")
        ? "Đã nhập sai quá nhiều lần, mã này bị khoá. Mở hồ sơ trên trình duyệt cũ và tạo mã mới."
        : "Mã hồ sơ hoặc mã khôi phục không đúng.");
      return;
    }
    if (!data) { setErr("Mã hồ sơ hoặc mã khôi phục không đúng."); return; }
    router.push(`/ho-so/${data as string}`);
  }

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-6">
      <Back href="/">Trang chủ</Back>
      <h1 className="mt-4 px-1 text-[26px] font-medium tracking-tight">Mở lại hồ sơ trên máy này</h1>
      <p className="mt-2 text-ink-body">Dùng mã khôi phục bạn đã tạo trong trang hồ sơ. Mỗi mã chỉ dùng được một lần. Sau khi mở, hồ sơ chỉ xem được trên trình duyệt này, trình duyệt cũ không xem được nữa.</p>
      <form onSubmit={submit} noValidate>
        <Field id="case-code" label="Mã hồ sơ" hint="ví dụ: KIP-DEMO-1234">
          <input id="case-code" className={inputCls()} autoCapitalize="characters" autoComplete="off" value={caseCode} onChange={(e) => setCaseCode(e.target.value)} />
        </Field>
        <Field id="rcode" label="Mã khôi phục" hint="12 ký tự, dạng XXXX-XXXX-XXXX" error={err}>
          <input id="rcode" className={`${inputCls(err ? "error" : "default")} font-mono tracking-widest`} autoCapitalize="characters" autoComplete="off" spellCheck={false}
            aria-describedby={err ? "rcode-err" : "rcode-hint"} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </Field>
        <Button type="submit" className="mt-6 w-full" disabled={busy}>{busy ? "Đang mở…" : "Mở hồ sơ"}</Button>
      </form>
      <p className="mt-6 text-sm text-ink-muted">Kịp không bao giờ hỏi mã này qua điện thoại hay tin nhắn. Không đưa mã cho ai, kể cả người tự xưng nhân viên ngân hàng.</p>
    </main>
  );
}
