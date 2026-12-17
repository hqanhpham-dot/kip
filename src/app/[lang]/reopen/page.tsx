"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDemoSession } from "@/lib/demo-session";
import { Back, Button, ErrorBox, Field, Loading, inputCls } from "@/components/ui";
import { useT } from "@/components/lang-provider";

/** Mở lại hồ sơ trên trình duyệt khác bằng mã hồ sơ + mã khôi phục (dùng một lần). */
export default function MoLai() {
  const router = useRouter();
  const t = useT();
  const { session, error } = useDemoSession();
  const [caseCode, setCaseCode] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (error) return <ErrorBox>{t("Could not open the demo session:", "Chưa mở được phiên demo:")} {error}</ErrorBox>;
  if (!session) return <Loading />;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!session) return;
    if (!caseCode.trim() || code.replace(/[^0-9a-z]/gi, "").length !== 12) { setErr(t("Enter the case code and all 12 characters of the recovery code.", "Nhập mã vụ việc và đủ 12 ký tự của mã mở lại.")); return; }
    setBusy(true); setErr(null);
    const { data, error: e2 } = await session.sb.rpc("redeem_recovery_code", { p_case_code: caseCode.trim(), p_code: code });
    setBusy(false);
    if (e2) {
      setErr(e2.message.includes("locked")
        ? t("Too many wrong tries, so this code is locked. Open the case in your old browser and create a new code.", "Nhập sai quá nhiều lần nên mã đã bị khóa. Hãy mở vụ việc trên trình duyệt cũ và tạo mã mới.")
        : t("The case code or recovery code is not correct.", "Mã vụ việc hoặc mã mở lại chưa đúng."));
      return;
    }
    if (!data) { setErr(t("The case code or recovery code is not correct.", "Mã vụ việc hoặc mã mở lại chưa đúng.")); return; }
    router.push(`/case/${data as string}`);
  }

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-5 py-6">
      <Back href="/">{t("Home", "Trang chủ")}</Back>
      <h1 className="mt-4 px-1 text-[26px] font-medium tracking-tight">{t("Reopen a case on this device", "Mở lại vụ việc trên máy này")}</h1>
      <p className="mt-2 text-ink-body">{t("Use the recovery code you created on your case page. Each code works once. After that, the case opens only in this browser and no longer in the old one.", "Dùng mã mở lại bạn đã tạo ở trang vụ việc. Mỗi mã chỉ dùng được một lần. Sau đó, vụ việc chỉ mở được trên trình duyệt này, không mở được trên trình duyệt cũ nữa.")}</p>
      <form onSubmit={submit} noValidate>
        <Field id="case-code" label={t("Case code", "Mã vụ việc")} hint={t("for example: KIP-DEMO-1234", "ví dụ: KIP-DEMO-1234")}>
          <input id="case-code" className={inputCls()} autoCapitalize="characters" autoComplete="off" value={caseCode} onChange={(e) => setCaseCode(e.target.value)} />
        </Field>
        <Field id="rcode" label={t("Recovery code", "Mã mở lại")} hint={t("12 characters, like XXXX-XXXX-XXXX", "12 ký tự, dạng XXXX-XXXX-XXXX")} error={err}>
          <input id="rcode" className={`${inputCls(err ? "error" : "default")} font-mono tracking-widest`} autoCapitalize="characters" autoComplete="off" spellCheck={false}
            aria-describedby={err ? "rcode-err" : "rcode-hint"} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
        </Field>
        <Button type="submit" className="mt-6 w-full" disabled={busy}>{busy ? t("Opening…", "Đang mở…") : t("Open case", "Mở vụ việc")}</Button>
      </form>
      <p className="mt-6 text-sm text-ink-muted">{t("Kip will never ask for this code by phone or message. Do not give it to anyone, even someone who says they work for a bank.", "Kip không bao giờ hỏi mã này qua điện thoại hay tin nhắn. Đừng đưa mã cho ai, kể cả người tự nhận là nhân viên ngân hàng.")}</p>
    </main>
  );
}
