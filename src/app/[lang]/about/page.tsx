import type { Metadata } from "next";
import { ButtonLink, card } from "@/components/ui";
import { ResetDemo } from "@/components/reset-demo";
import { type T, isLang, tFor } from "@/lib/i18n";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return { title: tFor(isLang(lang) ? lang : "en")("About the demo and privacy", "Về bản demo và dữ liệu") };
}

const DOES = (t: T) => [
  t("Tells you what to do right after sending money to a scammer.", "Hướng dẫn bạn cần làm gì ngay sau khi chuyển tiền cho kẻ lừa đảo."),
  t("Helps you record the transaction, the receiving account, what happened and your evidence, in the fields banks usually ask for.", "Giúp bạn ghi lại giao dịch, tài khoản nhận, diễn biến và bằng chứng, theo đúng các mục ngân hàng thường hỏi."),
  t("Lets the bank (here, a simulated bank) review the case, ask for more and record each step. You see those steps on your case page.", "Cho ngân hàng (ở đây là ngân hàng mô phỏng) xem vụ việc, hỏi thêm thông tin và ghi lại từng bước xử lý. Bạn thấy các bước đó trên trang vụ việc của mình."),
];
const DOESNT = (t: T) => [
  t("Does not freeze accounts, hold money or promise to get money back. Only banks can do those things.", "Không phong tỏa tài khoản, không giữ tiền và không hứa lấy lại tiền. Chỉ ngân hàng mới làm được những việc này."),
  t("Does not connect to any real bank. Bank A and Bank B in the demo are made up.", "Không kết nối với ngân hàng thật nào. Ngân hàng A và Ngân hàng B trong bản demo là giả định."),
  t("Does not send real email. The 6-digit code and notices go to the simulated inbox.", "Không gửi email thật. Mã 6 số và các thông báo đều vào hộp thư mô phỏng."),
  t("Does not ask for passwords, PINs, OTPs or full card numbers.", "Không hỏi mật khẩu, mã PIN, mã OTP hay số thẻ đầy đủ."),
];
const DATA = (t: T) => [
  { t: t("How you enter the demo", "Cách bạn vào bản demo"), d: t("Each browser gets an anonymous session, with no account needed. That session has its own simulated bank, so other visitors cannot see your cases.", "Mỗi trình duyệt có một phiên ẩn danh riêng, không cần tạo tài khoản. Phiên đó có một ngân hàng mô phỏng riêng, nên người xem khác không thấy vụ việc của bạn.") },
  { t: t("What is stored, and where", "Kip lưu gì và lưu ở đâu"), d: t("What you send (cases, messages, evidence files) is stored on Supabase, with servers in Singapore. Files must be JPG, PNG or PDF, up to 10 MB, 5 per case, kept in private storage; file links expire after 10 minutes. Unsent drafts stay only on your device, without your name or email, and are deleted after 24 hours without use; choose \u201cShared device\u201d to save no draft.", "Những gì bạn gửi (vụ việc, tin nhắn, tệp bằng chứng) được lưu trên Supabase, máy chủ đặt tại Singapore. Tệp phải là JPG, PNG hoặc PDF, tối đa 10 MB, mỗi vụ việc tối đa 5 tệp, lưu ở kho riêng tư. Đường link xem tệp hết hạn sau 10 phút. Bản nháp chưa gửi chỉ nằm trên máy của bạn, không kèm tên hay email, và tự xóa sau 24 giờ không dùng. Chọn \u201cMáy dùng chung\u201d nếu không muốn lưu nháp.") },
  { t: t("When it is deleted", "Khi nào dữ liệu bị xóa"), d: t("Demo data is deleted 30 days after the session was last active. You can reset the demo below.", "Dữ liệu demo tự xóa 30 ngày sau lần cuối phiên được dùng. Bạn cũng có thể đặt lại bản demo ở cuối trang.") },
  { t: t("Who can see it", "Ai xem được"), d: t("Only your own browser session. In the demo the bank staff role is also you, in the same session. Other visitors, real banks and the police cannot see it. The maker can reach the database to keep it running, does not read or share cases, and the 30-day deletion still applies.", "Chỉ phiên trình duyệt của bạn. Trong bản demo, vai nhân viên ngân hàng cũng là bạn, trong cùng phiên đó. Người xem khác, ngân hàng thật và công an đều không xem được. Người làm Kip có quyền vào cơ sở dữ liệu để duy trì hệ thống, không đọc hay chia sẻ vụ việc, và dữ liệu vẫn tự xóa sau 30 ngày.") },
  { t: t("Shared with a bank or the police?", "Có chia sẻ với ngân hàng hay công an không?"), d: t("No. Kip sends nothing to any bank, the police or any other organisation. If you were really scammed, contact them yourself.", "Không. Kip không gửi gì cho ngân hàng, công an hay tổ chức nào khác. Nếu bạn thật sự bị lừa, hãy tự liên hệ với họ.") },
  { t: t("Third parties", "Bên thứ ba"), d: t("The site runs on Vercel. Cloudflare Turnstile checks for bots when a new session opens. Kip does not send your content or files to any AI service.", "Trang web chạy trên Vercel. Cloudflare Turnstile kiểm tra chống bot khi mở phiên mới. Kip không gửi nội dung hay tệp của bạn cho dịch vụ AI nào.") },
  { t: t("Email", "Email"), d: t("Your email is only used to receive the code in the simulated inbox. It does not verify your identity. Use a fake address such as name@example.invalid.", "Email chỉ dùng để nhận mã trong hộp thư mô phỏng, không dùng để xác minh danh tính. Hãy dùng địa chỉ giả, ví dụ ten@example.invalid.") },
];

export default async function VeBanDemo({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const t = tFor(isLang(lang) ? lang : "en");
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-8">
      <h1 className="text-3xl font-medium tracking-tight">{t("About the demo", "Về bản demo")}</h1>
      <p className="mt-3 leading-relaxed text-ink-body">
        {t(
          <>Kip is a portfolio project. It simulates how someone who just sent money to a scammer reports it to their bank and follows the case.
          <b className="font-medium text-ink"> Do not enter real information.</b> If you really were just scammed, call your bank’s official hotline now.</>,
          <>Kip là dự án portfolio. Kip mô phỏng cách một người vừa chuyển tiền cho kẻ lừa đảo báo cho ngân hàng và theo dõi vụ việc.
          <b className="font-medium text-ink"> Đừng nhập thông tin thật.</b> Nếu bạn thật sự vừa bị lừa, hãy gọi ngay tổng đài chính thức của ngân hàng.</>,
        )}
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        <ButtonLink href="/urgent" variant="secondary">{t("Official bank hotlines", "Tổng đài chính thức của ngân hàng")}</ButtonLink>
        <ButtonLink href="/after" variant="secondary">{t("Reporting to the police", "Cách báo công an")}</ButtonLink>
        <ButtonLink href="/#try-demo" variant="secondary">{t("See the demo guide", "Xem hướng dẫn dùng bản demo")}</ButtonLink>
      </div>

      <section aria-labelledby="lam" className={`${card} mt-8 p-6`}>
        <h2 id="lam" className="text-lg font-medium">{t("What Kip does", "Kip làm gì")}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink-body">{DOES(t).map((x) => <li key={x}>{x}</li>)}</ul>
        <h2 className="mt-6 text-lg font-medium">{t("What Kip does not do", "Những việc Kip không làm")}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-ink-body">{DOESNT(t).map((x) => <li key={x}>{x}</li>)}</ul>
      </section>

      <section aria-labelledby="privacy" className="mt-10">
        <h2 id="privacy" className="text-2xl font-medium tracking-tight">{t("Privacy", "Dữ liệu của bạn")}</h2>
        <dl className="mt-4 divide-y divide-line">
          {DATA(t).map((x) => (
            <div key={x.t} className="py-4">
              <dt className="font-medium">{x.t}</dt>
              <dd className="mt-1 leading-relaxed text-ink-body">{x.d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="limits" className="mt-8">
        <h2 id="limits" className="text-2xl font-medium tracking-tight">{t("Limits of the demo", "Giới hạn của bản demo")}</h2>
        <ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed text-ink-body">
          <li>{t("The bank’s steps are the ones you click in the staff role. No real person handles the case.", "Các bước của ngân hàng là do chính bạn bấm trong vai nhân viên. Không có người thật nào xử lý vụ việc.")}</li>
          <li>{t("Kip does not compute any official handling deadline. The times staff see are the demo’s internal thresholds.", "Kip không tính thời hạn xử lý chính thức nào. Các mốc thời gian nhân viên thấy là ngưỡng nội bộ của bản demo.")}</li>
          <li>{t("Cases are only matched with other cases in the same simulated bank. No outside data is checked.", "Vụ việc chỉ được đối chiếu với các vụ việc khác trong cùng ngân hàng mô phỏng. Kip không tra dữ liệu bên ngoài.")}</li>
          <li>{t("Kip has not had a legal compliance review, and no bank has agreed to integrate it.", "Kip chưa được rà soát về tuân thủ pháp lý, và chưa ngân hàng nào đồng ý tích hợp.")}</li>
        </ul>
      </section>

      <section aria-labelledby="maker" className="mt-8">
        <h2 id="maker" className="text-2xl font-medium tracking-tight">{t("Who made Kip", "Ai làm Kip")}</h2>
        <p className="mt-3 leading-relaxed text-ink-body">
          {t(
            <>Kip is a portfolio project by Phạm Hoàng Quỳnh Anh, who designed it to practise business and product analysis for fintech. It is not a company and has no partner bank.
            Questions about the project: see the contact details on <Site />. I cannot help with a real case: please call your bank and the police.</>,
            <>Kip là dự án portfolio của Phạm Hoàng Quỳnh Anh, làm ra để luyện phân tích nghiệp vụ và sản phẩm trong lĩnh vực fintech. Kip không phải công ty và không có ngân hàng đối tác.
            Nếu có câu hỏi về dự án, xem thông tin liên hệ tại <Site />. Mình không thể giúp xử lý vụ việc thật. Hãy gọi ngân hàng và báo công an.</>,
          )}
        </p>
      </section>

      <section aria-labelledby="reset" className={`${card} mt-10 p-6`}>
        <h2 id="reset" className="text-lg font-medium">{t("Reset the demo", "Đặt lại bản demo")}</h2>
        <p className="mt-2 mb-4 leading-relaxed text-ink-body">{t("Want to start over, or let someone else use this device? Reset to get a new session.", "Muốn làm lại từ đầu, hoặc để người khác dùng máy này? Đặt lại để có phiên mới.")}</p>
        <ResetDemo />
      </section>
    </main>
  );
}

function Site() {
  return <a href="https://pham-hoang-quynh-anh.pages.dev" className="font-medium text-primary-ink underline underline-offset-2">pham-hoang-quynh-anh.pages.dev</a>;
}
