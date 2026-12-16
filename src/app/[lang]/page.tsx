import Link from "next/link";
import { ButtonLink, card } from "@/components/ui";
import { IconDot } from "@/components/icons";
import { MyCases } from "@/components/my-cases";
import { HotlineList } from "@/components/hotline-list";
import { type T, isLang, tFor } from "@/lib/i18n";

/** 30 phút đầu: lời khuyên thật, theo thứ tự. Chi tiết ở /urgent. */
const FIRST = (t: T) => [
  { t: t("Call your bank now", "Gọi ngân hàng ngay"), d: t("The bank you sent the money from. Ask them to review the transfer and contact the receiving bank. Have the amount, time and receiving account ready.", "Gọi ngân hàng bạn đã dùng để chuyển tiền. Nhờ họ kiểm tra giao dịch và liên hệ ngân hàng nhận tiền. Chuẩn bị sẵn số tiền, thời gian chuyển và số tài khoản nhận.") },
  { t: t("Stop contact and lock what leaked", "Ngừng liên lạc và bảo vệ tài khoản"), d: t("Do not reply to the scammer. If you shared an OTP, password or card details, tell the hotline so they can lock those services.", "Đừng trả lời hay làm theo người lừa đảo nữa. Nếu bạn đã để lộ mã OTP, mật khẩu hoặc thông tin thẻ, hãy báo tổng đài để họ khóa các dịch vụ đó.") },
  { t: t("Save evidence", "Lưu lại bằng chứng"), d: t("Screenshot the transaction, chats, phone numbers and links before anything is deleted.", "Chụp màn hình giao dịch, tin nhắn, số điện thoại và đường link trước khi chúng bị xóa.") },
  { t: t("Report to the police", "Báo công an"), d: t("At your local police station or through the VNeID app. Earlier is better.", "Đến công an phường, xã nơi bạn ở hoặc gửi qua ứng dụng VNeID. Báo càng sớm càng tốt.") },
];

/** Kip giúp gì sau cuộc gọi. Đây là giả thuyết sản phẩm, chưa thử với người dùng thật. */
const HELPS = (t: T) => [
  { t: t("Tell the story once", "Chỉ cần kể một lần"), d: t("One form in the fields banks ask for (Form 01), so you do not have to retell it to the bank, the police and your family.", "Một mẫu điền theo đúng các mục ngân hàng hỏi (Mẫu 01), để bạn không phải kể lại từ đầu cho ngân hàng, công an và người nhà.") },
  { t: t("A summary to bring to the police", "Bản tóm tắt mang theo khi báo công an"), d: t("Print or download your case summary with the transaction, timeline and evidence list.", "In hoặc tải bản tóm tắt vụ việc, có giao dịch, các mốc thời gian và danh sách bằng chứng.") },
  { t: t("Nothing important gets lost", "Không sót thông tin quan trọng"), d: t("A checklist of what to save, and a place to note the hotline call reference.", "Danh sách những gì cần lưu, và chỗ ghi lại mã tham chiếu cuộc gọi với tổng đài.") },
  { t: t("Your own timeline", "Mốc của riêng bạn"), d: t("Record what you have done yourself (called the bank, reported to the police), even if no bank replies on Kip.", "Ghi lại những việc bạn đã tự làm (đã gọi ngân hàng, đã báo công an), kể cả khi chưa ngân hàng nào trả lời trên Kip.") },
];

const DEMO_STEPS = (t: T) => [
  { t: t("File a case (customer)", "Gửi vụ việc (khách hàng)"), d: t("Click through 6 steps with sample data already filled in.", "Bấm qua 6 bước, dữ liệu mẫu đã điền sẵn.") },
  { t: t("Get the 6-digit code", "Lấy mã 6 số"), d: t("The code is in the simulated inbox, not a real email.", "Mã nằm trong hộp thư mô phỏng, không phải email thật.") },
  { t: t("Accept it (bank staff)", "Tiếp nhận (nhân viên ngân hàng)"), d: t("Press “Switch to bank staff” in the top bar, open the case, then accept it or ask for more.", "Bấm “Đổi vai” ở thanh trên cùng, mở vụ việc, rồi tiếp nhận hoặc hỏi thêm thông tin.") },
  { t: t("Check back (customer)", "Xem lại (khách hàng)"), d: t("Go back to the case to see the new milestone, who acts next, and download the summary.", "Quay lại vụ việc để xem mốc mới, ai làm bước tiếp theo, và tải bản tóm tắt.") },
];

/** Vì sao ngân hàng nhận hồ sơ qua Kip. Giả thuyết, chưa ngân hàng nào xác nhận. */
const FOR_BANKS = (t: T) => [
  t("Cases arrive with the Form 01 fields filled in and flagged when something is missing, so fewer call-backs.", "Vụ việc đến nơi đã điền đủ các mục của Mẫu 01, mục nào thiếu đều được đánh dấu, nên ít phải gọi lại hỏi."),
  t("Evidence is attached to the case instead of sent in pieces over chat apps.", "Bằng chứng gắn liền với vụ việc, không bị gửi rời rạc qua các ứng dụng nhắn tin."),
  t("The customer's call reference lets staff match the case to the hotline call.", "Mã tham chiếu cuộc gọi giúp nhân viên khớp vụ việc với cuộc gọi đến tổng đài."),
  t("The customer sees each confirmed step, which may mean fewer “any news?” calls.", "Khách thấy từng bước đã được xác nhận, nên có thể bớt những cuộc gọi hỏi “có tin gì chưa?”."),
];

export default async function Home({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const t = tFor(isLang(lang) ? lang : "en");
  return (
    <main className="w-full flex-1">
      <section className="mx-auto max-w-5xl px-5 pb-10 pt-10 sm:pt-14">
        <p className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-3 py-1 text-sm font-medium text-danger-ink">
          <span className="size-1.5 rounded-full bg-danger" /> {t("If you were just scammed", "Nếu bạn vừa bị lừa")}
        </p>
        <h1 className="mt-4 max-w-3xl text-[32px] font-medium leading-[1.15] tracking-tight text-balance sm:text-5xl">{t("Just sent money to a scammer? Call your bank now.", "Vừa chuyển tiền cho kẻ lừa đảo? Gọi ngân hàng ngay.")}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-body">
          {t("Only the bank you paid from can ask the receiving bank to act, and the first minutes matter most. Kip is not a bank or the police, cannot freeze accounts and never asks for your password or OTP.", "Chỉ ngân hàng bạn dùng để chuyển tiền mới có thể nhận yêu cầu và liên hệ ngân hàng nhận tiền. Những phút đầu rất quan trọng. Kip không phải ngân hàng hay công an, không thể phong tỏa tài khoản và không bao giờ hỏi mật khẩu hay mã OTP của bạn.")}
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/urgent" className="min-h-14 px-7 text-lg">{t("What to do in the first 30 minutes", "Cần làm gì trong 30 phút đầu")}</ButtonLink>
          <ButtonLink href="#hotlines" variant="secondary" className="min-h-14 px-6">{t("Bank hotlines", "Tổng đài ngân hàng")}</ButtonLink>
        </div>
        <div className="max-w-md"><MyCases /></div>
      </section>

      <section aria-labelledby="first" className="mx-auto grid max-w-5xl gap-4 px-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className={`${card} p-6`}>
          <h2 id="first" className="text-xl font-medium tracking-tight">{t("The first 30 minutes", "30 phút đầu")}</h2>
          <ol className="mt-4 space-y-4">
            {FIRST(t).map((x, i) => (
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
            <Link href="/urgent" className="inline-flex min-h-11 items-center font-medium text-primary-ink">{t("Full checklist and what to say on the call", "Danh sách đầy đủ và những gì cần nói khi gọi")}</Link>
            <Link href="/after" className="inline-flex min-h-11 items-center font-medium text-primary-ink">{t("Reporting to the police, first 24 hours", "Báo công an và 24 giờ đầu")}</Link>
          </div>
        </div>
        <div id="hotlines" className={`${card} scroll-mt-4 p-6`}>
          <h2 className="text-xl font-medium tracking-tight">{t("Official bank hotlines", "Tổng đài chính thức của ngân hàng")}</h2>
          <div className="mt-3"><HotlineList compact /></div>
        </div>
      </section>

      <section aria-labelledby="helps" className="mx-auto max-w-5xl px-5 py-12">
        <h2 id="helps" className="text-2xl font-medium tracking-tight sm:text-3xl">{t("Where Kip fits: after the call", "Kip giúp gì: sau cuộc gọi")}</h2>
        <p className="mt-2 max-w-2xl text-ink-body">{t("You do not need Kip to call your bank. Kip is meant for the hours after, when you have to explain the same thing to several people and keep track of what happened.", "Bạn không cần Kip để gọi ngân hàng. Hãy gọi ngân hàng trước. Kip dành cho những giờ sau đó, khi bạn phải kể cùng một chuyện cho nhiều người và cần theo dõi mọi việc đã đến đâu.")}</p>
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {HELPS(t).map((x) => (
            <li key={x.t} className={`${card} p-5`}>
              <p className="font-medium">{x.t}</p>
              <p className="mt-1 text-[15px] leading-relaxed text-ink-body">{x.d}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink-muted">
          {t("Sending a case to Kip does not notify your bank or the police. You still need to call your bank and report to the police yourself.", "Gửi vụ việc lên Kip không có nghĩa là ngân hàng hay công an đã nhận được thông báo. Bạn vẫn cần tự gọi ngân hàng và báo công an.")}
        </p>
      </section>

      <section id="try-demo" aria-labelledby="demo-h" className="mx-auto max-w-5xl scroll-mt-4 px-5">
        <div className="rounded-2xl bg-container p-6 ring-1 ring-line sm:p-8">
          <p className="inline-flex rounded-full bg-caution-soft px-3 py-1 text-sm font-medium text-caution-ink">{t("Portfolio demo", "Bản demo portfolio")}</p>
          <h2 id="demo-h" className="mt-3 text-2xl font-medium tracking-tight">{t("Try the demo in 3 minutes", "Thử bản demo trong 3 phút")}</h2>
          <p className="mt-2 max-w-2xl text-ink-body">
            {t(
              <>No bank uses Kip today, so the bank side is simulated. In the demo you play both roles: the <b className="font-medium">customer</b>, and a <b className="font-medium">staff member</b> at a made-up bank. Sample story: Lan (a made-up persona) paid a 12,500,000&nbsp;VND deposit to a fake online seller. Do not enter real information.</>,
              <>Hiện chưa ngân hàng nào dùng Kip, nên phía ngân hàng là mô phỏng. Trong bản demo, bạn đóng cả hai vai: <b className="font-medium">khách hàng</b> và <b className="font-medium">nhân viên</b> của một ngân hàng giả định. Câu chuyện mẫu: Lan (nhân vật giả định) đặt cọc 12.500.000&nbsp;đ cho một người bán hàng online giả mạo. Đừng nhập thông tin thật.</>,
            )}
          </p>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {DEMO_STEPS(t).map((x, i) => (
              <li key={x.t} className="rounded-xl bg-surface p-5 ring-1 ring-line">
                <IconDot tone={i === 0 ? "solid" : "neutral"} size={32}><span className="text-sm font-medium">{i + 1}</span></IconDot>
                <p className="mt-3 font-medium">{x.t}</p>
                <p className="mt-1 text-sm leading-relaxed text-ink-body">{x.d}</p>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/report?sample=1">{t("Start with sample data", "Bắt đầu với dữ liệu mẫu")}</ButtonLink>
            <ButtonLink href="/staff" variant="secondary">{t("Preview the bank staff view", "Xem màn hình của nhân viên ngân hàng")}</ButtonLink>
          </div>
          <p className="mt-4 text-sm text-ink-muted">{t("The demo sends no real email, makes no calls and connects to no bank. Each browser gets its own simulated bank with a few sample cases, deleted after 30 days without use.", "Bản demo không gửi email thật, không gọi điện và không kết nối với ngân hàng nào. Mỗi trình duyệt có một ngân hàng mô phỏng riêng với vài vụ việc mẫu, tự xóa sau 30 ngày không dùng.")}</p>
        </div>
      </section>

      <section aria-labelledby="banks" className="mx-auto max-w-5xl px-5 py-12">
        <h2 id="banks" className="text-2xl font-medium tracking-tight sm:text-3xl">{t("For banks: why receive cases through Kip", "Với ngân hàng: vì sao nên nhận vụ việc qua Kip")}</h2>
        <p className="mt-2 max-w-2xl text-ink-body">{t("The bank still makes every decision. Kip only prepares the information. These are design assumptions; no bank has tested them yet.", "Mọi quyết định vẫn do ngân hàng đưa ra. Kip chỉ chuẩn bị thông tin. Đây là giả định khi thiết kế, chưa ngân hàng nào thử.")}</p>
        <ul className={`${card} mt-6 list-disc space-y-2 py-5 pl-10 pr-6 leading-relaxed text-ink-body`}>
          {FOR_BANKS(t).map((x) => <li key={x}>{x}</li>)}
        </ul>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-14 text-sm leading-relaxed text-ink-body">
        <div className={`${card} p-6`}>
          <h2 className="text-base font-medium text-ink">{t("What Kip does not do", "Những việc Kip không làm")}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>{t("Send your case to your bank or the police. You contact them yourself.", "Chuyển vụ việc của bạn cho ngân hàng hay công an. Bạn cần tự liên hệ với họ.")}</li>
            <li>{t("Freeze accounts or hold money. Only banks can do that.", "Phong tỏa tài khoản hay giữ tiền. Chỉ ngân hàng mới làm được việc này.")}</li>
            <li>{t("Promise to get your money back.", "Hứa lấy lại tiền cho bạn.")}</li>
            <li>{t("Ask for your password, PIN or OTP.", "Hỏi mật khẩu, mã PIN hay mã OTP của bạn.")}</li>
          </ul>
        </div>
      </section>
    </main>
  );
}
