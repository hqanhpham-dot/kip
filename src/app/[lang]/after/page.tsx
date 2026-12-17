import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, card } from "@/components/ui";
import { ShieldIcon } from "@/components/icons";
import { type T, isLang, tFor } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return { title: tFor(isLang(lang) ? lang : "en")("After you report: the first 24 hours", "Sau khi báo ngân hàng: 24 giờ đầu") };
}

/** Lời khuyên thật (không phải dữ liệu demo). Nguồn: khuyến nghị của Bộ Công an được Báo Văn Hóa dẫn lại (10/11/2026). */
const POLICE_STATION = (t: T) => [
  t("Go to the police station of your ward or commune (công an xã, phường).", "Đến công an phường, xã nơi bạn ở."),
  t("Bring your ID card, the transaction record from your banking app or a bank statement, and screenshots of the chats.", "Mang theo căn cước, giao dịch trong ứng dụng ngân hàng hoặc sao kê, và ảnh chụp các đoạn tin nhắn."),
  t("Tell them the call reference your bank gave you, if any.", "Đưa mã tham chiếu cuộc gọi mà ngân hàng đã cho bạn, nếu có."),
  t("A printed case summary helps you tell the story in order. In the Kip demo you can print one from your case page.", "Một bản tóm tắt vụ việc in sẵn giúp bạn kể lại mọi chuyện theo đúng thứ tự. Trong bản demo Kip, bạn có thể in bản này từ trang vụ việc."),
];
const POLICE_VNEID = (t: T) => [
  t("Open the VNeID app and sign in.", "Mở ứng dụng VNeID và đăng nhập."),
  t("Go to Other services (Dịch vụ khác), then Petitions and reports on security and order (Kiến nghị, phản ánh về an ninh, trật tự).", "Vào Dịch vụ khác, chọn Kiến nghị, phản ánh về an ninh, trật tự."),
  t("Tap Create new request (Tạo mới yêu cầu), describe what happened and attach your screenshots.", "Bấm Tạo mới yêu cầu, kể lại sự việc và đính kèm ảnh chụp màn hình."),
  t("Track the request in the same section. Menu names can change between app versions.", "Theo dõi yêu cầu ngay trong mục đó. Tên các mục có thể khác đi ở phiên bản ứng dụng mới."),
];
const DO = (t: T) => [
  t("Keep the hotline call reference and the time you called.", "Giữ lại mã tham chiếu cuộc gọi và giờ bạn gọi tổng đài."),
  t("If someone calls saying they are from your bank, hang up and call the official hotline yourself.", "Nếu có người gọi đến và nói là nhân viên ngân hàng, hãy cúp máy rồi tự gọi lại tổng đài chính thức."),
  t("Watch your other accounts and cards for payments you did not make.", "Theo dõi các tài khoản và thẻ khác xem có giao dịch lạ không."),
  t("Keep every chat, number and link. Do not reset your phone before the evidence is saved.", "Giữ lại mọi tin nhắn, số điện thoại và đường link. Đừng cài đặt lại điện thoại khi chưa lưu bằng chứng."),
  t("Tell family and friends, so the scammer cannot use your name to trick them.", "Báo cho người thân và bạn bè, để kẻ lừa đảo không mượn tên bạn lừa họ."),
];
const AVOID = (t: T) => [
  t("Paying anyone who promises to get your money back, for a fee, a deposit or a “release charge”.", "Trả tiền cho người hứa lấy lại tiền giúp bạn, dù gọi là phí dịch vụ, tiền đặt cọc hay “phí giải ngân”."),
  t("Moving money to a “safe account”. Police and banks never ask for this.", "Chuyển tiền vào “tài khoản an toàn”. Công an và ngân hàng không bao giờ yêu cầu việc này."),
  t("Reading an OTP, password or PIN to anyone, including people who say they are police or bank staff.", "Đọc mã OTP, mật khẩu hay mã PIN cho bất kỳ ai, kể cả người tự nhận là công an hay nhân viên ngân hàng."),
  t("Installing apps or opening links that a caller sends you.", "Cài ứng dụng hoặc mở đường link do người gọi đến gửi cho bạn."),
  t("Arguing with or threatening the scammer. It can make them move the money faster.", "Cãi nhau hay đe dọa kẻ lừa đảo. Việc này có thể khiến họ chuyển tiền đi nhanh hơn."),
];

export default async function After({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const t = tFor(isLang(lang) ? lang : "en");
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-8">
      <h1 className="text-3xl font-medium tracking-tight">{t("After you report: the first 24 hours", "Sau khi báo ngân hàng: 24 giờ đầu")}</h1>
      <p className="mt-3 leading-relaxed text-ink-body">
        {t(
          <>Have you called your bank yet? If not, <Link href="/urgent" className="font-medium text-primary-ink underline underline-offset-2">do that first</Link>. Filing a case on Kip does not notify your bank or the police.</>,
          <>Bạn đã gọi ngân hàng chưa? Nếu chưa, <Link href="/urgent" className="font-medium text-primary-ink underline underline-offset-2">hãy gọi trước</Link>. Gửi vụ việc lên Kip không có nghĩa là ngân hàng hay công an đã được báo.</>,
        )}
      </p>

      <section id="police" aria-labelledby="police-h" className="mt-8 scroll-mt-4">
        <h2 id="police-h" className="text-2xl font-medium tracking-tight">{t("Report to the police", "Báo công an")}</h2>
        <p className="mt-2 leading-relaxed text-ink-body">{t("Do it today. Reporting early does not guarantee the money comes back, but waiting gives it more time to move. If you are in danger right now, call 113.", "Hãy báo trong hôm nay. Báo sớm không chắc lấy lại được tiền, nhưng càng chờ lâu thì tiền càng có thêm thời gian bị chuyển đi. Nếu bạn đang gặp nguy hiểm, gọi ngay 113.")}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className={`${card} p-5`}>
            <h3 className="font-medium">{t("At the police station", "Tại trụ sở công an")}</h3>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-body">{POLICE_STATION(t).map((x) => <li key={x}>{x}</li>)}</ol>
          </div>
          <div className={`${card} p-5`}>
            <h3 className="font-medium">{t("In the VNeID app", "Qua ứng dụng VNeID")}</h3>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-ink-body">{POLICE_VNEID(t).map((x) => <li key={x}>{x}</li>)}</ol>
          </div>
        </div>
      </section>

      <section aria-labelledby="do-h" className={`${card} mt-8 p-6`}>
        <h2 id="do-h" className="text-lg font-medium">{t("Do in the first 24 hours", "Nên làm trong 24 giờ đầu")}</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-ink-body">{DO(t).map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <section aria-labelledby="avoid-h" className="mt-4 rounded-2xl bg-caution-soft p-6 text-caution-ink">
        <h2 id="avoid-h" className="flex items-center gap-2 text-lg font-medium"><ShieldIcon /> {t("Avoid a second scam", "Cảnh giác với những lời mời lấy lại tiền")}</h2>
        <p className="mt-2 text-sm leading-relaxed">{t("People who just lost money are often targeted again by fake “recovery” services, fake lawyers and callers posing as the police.", "Sau khi bị lừa, bạn có thể nhận được cuộc gọi hoặc tin nhắn từ những người nói có thể giúp lấy lại tiền: “dịch vụ thu hồi tiền”, luật sư giả, hay người giả danh công an. Họ thường đòi bạn đóng phí trước hoặc chuyển thêm tiền. Đừng vội tin. Hãy tự kiểm tra qua kênh chính thức. Đừng làm những việc sau:")}</p>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed">{AVOID(t).map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href="/urgent" variant="secondary">{t("Bank hotlines and call checklist", "Tổng đài ngân hàng và những gì cần nói")}</ButtonLink>
        <ButtonLink href="/about" variant="secondary">{t("About Kip and privacy", "Về Kip và dữ liệu của bạn")}</ButtonLink>
      </div>
      <p className="mt-6 text-xs leading-relaxed text-ink-muted">
        {t(<>Based on Ministry of Public Security advice as reported by <Source label="Báo Văn Hóa (10 Nov 2026)" />. Kip is a portfolio project, not legal advice.</>, <>Dựa trên khuyến nghị của Bộ Công an được <Source label="Báo Văn Hóa (10/11/2026)" /> dẫn lại. Kip là dự án portfolio, không phải tư vấn pháp lý.</>)}
      </p>
    </main>
  );
}

function Source({ label }: { label: string }) {
  return <a href="https://baovanhoa.vn/nghi-vua-bi-lua-qua-tin-nhan-30-phut-dau-can-lam-gi-de-giu-tien.html" className="underline underline-offset-2" rel="noopener noreferrer">{label}</a>;
}
