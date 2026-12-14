import { expect, test, type Page } from "@playwright/test";

// Dữ liệu giả hoàn toàn. Email dùng tên miền .invalid; mã 6 số lấy từ hộp thư mô phỏng.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

// Mọi test: CSP không được chặn gì của chính app (Supabase, Turnstile, ảnh bằng chứng).
const cspViolations = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const seen: string[] = [];
  cspViolations.set(page, seen);
  page.on("console", (m) => { if (/Content Security Policy|Refused to (load|connect|frame|execute)/i.test(m.text())) seen.push(m.text().slice(0, 200)); });
});
test.afterEach(({ page }) => {
  expect(cspViolations.get(page) ?? [], "CSP chặn tài nguyên của app").toEqual([]);
});

async function noHorizontalScroll(page: Page) {
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over, "trang không được tràn ngang").toBeLessThanOrEqual(1);
}

async function fileCase(page: Page, account: string, callRef?: string): Promise<string> {
  await page.goto("/khai-bao");
  await page.getByLabel("Số tiền").fill("7000000");
  await page.getByRole("button", { name: "Ví điện tử" }).click();
  await page.locator("#date0").fill("2026-12-08");
  await page.getByLabel("Giờ").fill("14:05");
  await page.getByLabel("4 số cuối tài khoản của bạn").fill("1234");
  await page.getByRole("button", { name: "Tiếp: tiền đã chuyển tới đâu" }).click();
  await page.locator("#acc0").fill(account);
  await page.locator("#bank0").fill("Ngân hàng B (mô phỏng)");
  await page.getByRole("button", { name: "Tiếp: chuyện gì đã xảy ra" }).click();
  await page.getByRole("button", { name: "Đầu tư, hứa lãi cao" }).click();
  await page.locator("#desc").fill("Một nhóm trên mạng mời đầu tư, hứa lãi cao rồi chặn liên lạc khi tôi muốn rút tiền.");
  await page.getByRole("button", { name: "Điện thoại" }).click();
  await page.locator("#ind0").fill("0999 000 111");
  await page.getByRole("button", { name: "Tiếp: bạn và ngân hàng" }).click();
  await expect(page.getByRole("heading", { name: "Bạn và ngân hàng" })).toBeVisible();
  if (callRef) {
    await page.getByRole("button", { name: "Rồi", exact: true }).first().click();
    await page.locator("#callref").fill(callRef);
  }
  await noHorizontalScroll(page);
  await page.getByRole("button", { name: "Xem lại thông tin" }).click();
  await expect(page.getByRole("heading", { name: "Thông tin đã đủ để gọi" })).toBeVisible();
  await expect(page.getByText("Chuyển bằng")).toBeVisible();
  await page.getByRole("button", { name: "Gửi lên Kịp cho ngân hàng xem" }).click();
  await page.locator("#name").fill("Khách Thử");
  await page.locator("#email").fill("khach@example.invalid");
  await page.getByRole("button", { name: "Máy của tôi" }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Gửi mã tới email" }).click();
  await expect(page.getByRole("heading", { name: "Nhập mã 6 số" })).toBeVisible();
  const box = await page.context().newPage();
  await box.goto("/hop-thu");
  const code = (await box.locator("b").filter({ hasText: /^\d{6}$/ }).first().textContent())!;
  await box.close();
  await page.locator("#code").fill(code);
  await page.getByRole("button", { name: "Xác minh và gửi hồ sơ" }).click();
  await page.waitForURL(/\/ho-so\//);
  await expect(page.getByRole("heading", { name: "Đã gửi lên Kịp, chờ ngân hàng tiếp nhận" })).toBeVisible();
  return page.url().split("/ho-so/")[1].split("?")[0];
}

test("khách khai, nhắn kèm tệp; nhân viên tiếp nhận, yêu cầu bổ sung theo mục, đóng với kết quả", async ({ page }) => {
  const account = String(1_000_000_000 + Math.floor(Math.random() * 8_000_000_000));
  const caseId = await fileCase(page, account);
  const code = (await page.locator("p", { hasText: "Hồ sơ" }).locator("span").first().textContent())!.trim();

  // Khách nhắn kèm tệp; số thẻ bị chặn ngay trên trình duyệt.
  const box = page.locator("#msg-customer");
  await box.fill("Số thẻ 4111 1111 1111 1111");
  await expect(page.getByText("Có dãy số giống số thẻ đầy đủ")).toBeVisible();
  await box.fill("Tôi gửi thêm ảnh chụp giao dịch.");
  await page.locator("label", { hasText: "+ Đính kèm tệp" }).locator("input[type=file]").setInputFiles({ name: "giao-dich.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Gửi tin" }).click();
  await expect(page.getByText("Tôi gửi thêm ảnh chụp giao dịch.")).toBeVisible();
  await expect(page.getByText(/Tệp đính kèm:/)).toBeVisible();
  await noHorizontalScroll(page);

  // Nhân viên: hàng chờ, tìm kiếm, việc tiếp theo.
  await page.goto("/nhan-vien");
  await page.getByLabel("Tìm hồ sơ").fill(code);
  await expect(page.getByText("Trả lời tin nhắn của khách").filter({ visible: true }).first()).toBeVisible();
  await noHorizontalScroll(page);
  await page.goto(`/nhan-vien/${caseId}`);
  await expect(page.getByText("Tôi gửi thêm ảnh chụp giao dịch.")).toBeVisible();
  await page.locator("#msg-staff").fill("Tài khoản đã được phong toả");
  await expect(page.getByText(/Có cụm từ không được dùng/)).toBeVisible();
  await page.locator("#msg-staff").fill("Ngân hàng đã nhận tin, đang xem hồ sơ.");
  await page.getByRole("button", { name: "Gửi tin" }).click();
  await expect(page.getByText("Ngân hàng đã nhận tin, đang xem hồ sơ.")).toBeVisible();
  await page.getByRole("button", { name: "Nhận hồ sơ", exact: true }).click();
  await expect(page.getByText("Người xử lý: Bạn")).toBeVisible();
  await page.getByRole("button", { name: "Tiếp nhận hồ sơ…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Tiếp nhận hồ sơ" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Yêu cầu khách bổ sung…" }).click();
  await page.locator("#items").fill("Ảnh biên lai\nẢnh đoạn chat");
  await page.locator("#due").fill("2026-12-31");
  await page.getByRole("dialog").getByRole("button", { name: "Yêu cầu khách bổ sung" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await noHorizontalScroll(page);

  // Khách trả lời từng mục.
  await page.goto(`/ho-so/${caseId}`);
  await expect(page.getByRole("heading", { name: "Ngân hàng cần bạn bổ sung" })).toBeVisible();
  await page.locator("#ans-0").fill("Đây là biên lai.");
  await page.getByRole("button", { name: "Gửi phần bổ sung" }).click();
  await expect(page.getByText(/Mục 2 chưa có câu trả lời/)).toBeVisible();
  await page.locator("#ans-1").fill("Tôi không còn đoạn chat.");
  await page.getByRole("button", { name: "Gửi phần bổ sung" }).click();
  await expect(page.getByRole("heading", { name: "Đã gửi phần bổ sung, chờ ngân hàng xem" })).toBeVisible();

  // Nhân viên: xác nhận đủ, ghi nhận các bước, đóng với kết quả.
  await page.goto(`/nhan-vien/${caseId}`);
  await expect(page.getByText("Trả lời mục: Ảnh biên lai")).toBeVisible();
  for (const [btn, fill] of [
    ["Xác nhận đã đủ phần bổ sung", null],
    ["Ghi nhận bước gửi yêu cầu hỗ trợ", async () => { await page.locator("#dayt").fill("2026-12-09"); }],
    ["Ghi nhận phản hồi từ ngân hàng nhận tiền", async () => { await page.locator("#text").fill("Ngân hàng nhận tiền đã phản hồi, đang chờ kết quả."); }],
    ["Đóng hồ sơ với kết quả", async () => {
      await page.locator("#outcome").selectOption("refunded_partial");
      await page.locator("#refunded").fill("1000000");
      await page.locator("#text").fill("Ngân hàng ghi nhận đã hoàn một phần theo chứng từ.");
    }],
  ] as const) {
    await page.getByRole("button", { name: `${btn}…` }).click();
    if (fill) await fill();
    await page.getByRole("dialog").getByRole("button", { name: btn }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
  }

  // Khách thấy kết quả do ngân hàng ghi nhận, không thấy gì nội bộ.
  await page.goto(`/ho-so/${caseId}`);
  await expect(page.getByRole("heading", { name: "Hồ sơ đã đóng" })).toBeVisible();
  await expect(page.getByText(/Ngân hàng ghi nhận đã hoàn một phần/).first()).toBeVisible();
  await noHorizontalScroll(page);

  // Bản tóm tắt: đủ phần, nói rõ không phải văn bản ngân hàng, tải được.
  await page.getByRole("link", { name: /Tải bản tóm tắt hồ sơ/ }).click();
  await expect(page.getByRole("heading", { name: /^Tóm tắt hồ sơ KIP-/ })).toBeVisible();
  await expect(page.getByText(/không phải văn bản hay xác nhận của ngân hàng/)).toBeVisible();
  for (const h of ["Giao dịch", "Thông tin đã khai", "Bằng chứng đã tải lên", "Dòng thời gian"]) {
    await expect(page.getByRole("heading", { name: h, exact: true })).toBeVisible();
  }
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải tệp .txt" }).click();
  expect((await dl).suggestedFilename()).toMatch(/^tom-tat-KIP-.*\.txt$/);
  await noHorizontalScroll(page);
});

test("trang khẩn cấp: nút chỉ mở cách tìm số, không gọi; kịch bản demo điền sẵn dữ liệu giả", async ({ page }) => {
  await page.goto("/khan");
  const cta = page.getByRole("button", { name: "Cách tìm số tổng đài chính thức" });
  await cta.click();
  await expect(page.getByText("Tìm đúng số của ngân hàng bạn")).toBeVisible();
  await expect(page.getByText("Kịp không hiện số và không tự gọi điện.")).toBeVisible();
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
  await noHorizontalScroll(page);

  await page.goto("/");
  await page.getByRole("link", { name: "Bắt đầu với dữ liệu mẫu" }).click();
  await expect(page.getByText(/Đã điền sẵn dữ liệu mẫu, toàn bộ là giả/)).toBeVisible();
  await expect(page.getByLabel("4 số cuối tài khoản của bạn")).toHaveValue("4821");
  // Không nhớ 4 số cuối: vẫn đi tiếp được, ngân hàng tra sau.
  await page.getByRole("button", { name: "Không nhớ", exact: true }).click();
  await expect(page.getByLabel("4 số cuối tài khoản của bạn")).toBeDisabled();
  await page.getByRole("button", { name: "Tiếp: tiền đã chuyển tới đâu" }).click();
  await expect(page.locator("#acc0")).toBeVisible();
});

test("hồ sơ trùng tài khoản nhận được gợi ý; trang không tìm thấy; mã khôi phục sai bị báo lỗi", async ({ page }) => {
  const account = String(1_000_000_000 + Math.floor(Math.random() * 8_000_000_000));
  await fileCase(page, account);
  const second = await fileCase(page, account);
  await page.goto(`/nhan-vien/${second}`);
  await expect(page.getByText(/^Cùng tài khoản nhận/).first()).toBeVisible();
  await page.getByRole("button", { name: "Liên quan", exact: true }).first().click();
  await expect(page.getByText("Đã đánh dấu: Liên quan").first()).toBeVisible();

  await page.goto("/nhan-vien/00000000-0000-4000-8000-000000000000");
  await expect(page.getByText(/Không tìm thấy hồ sơ này/)).toBeVisible();

  await page.goto("/mo-lai");
  await page.locator("#case-code").fill("KIP-DEMO-0000");
  await page.locator("#rcode").fill("AAAA-BBBB-CCCC");
  await page.getByRole("button", { name: "Mở hồ sơ" }).click();
  await expect(page.getByText("Mã hồ sơ hoặc mã khôi phục không đúng.")).toBeVisible();
});

test("trang về demo có quyền riêng tư; đặt lại demo cho phiên mới, hồ sơ cũ không mở lại được từ máy này", async ({ page }) => {
  const id = await fileCase(page, String(1_000_000_000 + Math.floor(Math.random() * 8_000_000_000)));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Hồ sơ của bạn" })).toBeVisible();
  await page.getByRole("link", { name: "Về bản demo và quyền riêng tư" }).click();
  await expect(page.getByRole("heading", { name: "Quyền riêng tư" })).toBeVisible();
  await expect(page.getByText(/tự xoá 30 ngày/)).toBeVisible();
  await noHorizontalScroll(page);
  await page.getByRole("button", { name: "Đặt lại bản demo" }).click();
  await page.getByRole("button", { name: "Thôi" }).click();
  await page.getByRole("button", { name: "Đặt lại bản demo" }).click();
  await page.getByRole("button", { name: "Đặt lại", exact: true }).click();
  await expect(page.getByText("Đã đặt lại bản demo.")).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("kip.")))).toEqual([]);
  await page.goto(`/ho-so/${id}`);
  await expect(page.getByText(/Không tìm thấy/)).toBeVisible();
  // Phiên mới vẫn có ngân hàng mô phỏng với hồ sơ mẫu.
  await page.goto("/nhan-vien");
  await expect(page.locator("a:visible", { hasText: /KIP-DEMO-/ }).first()).toBeVisible();
});

test("khách đã gọi tổng đài và ghi mã; yêu cầu rút sau bước liên ngân hàng hiện ở hàng chờ, nhân viên đóng sớm theo yêu cầu", async ({ page }) => {
  // Trang khẩn cấp có thẻ "nói gì khi gọi".
  await page.goto("/khan");
  await expect(page.getByRole("heading", { name: "Khi tổng đài nghe máy, nói rõ" })).toBeVisible();
  await noHorizontalScroll(page);

  const account = String(1_000_000_000 + Math.floor(Math.random() * 8_000_000_000));
  const caseId = await fileCase(page, account, "HT-0042");
  const code = (await page.locator("p", { hasText: "Hồ sơ" }).locator("span").first().textContent())!.trim();

  // Nhân viên thấy khách đã gọi kèm mã, tiếp nhận rồi ghi nhận bước liên ngân hàng.
  await page.goto(`/nhan-vien/${caseId}`);
  await expect(page.getByText("mã tiếp nhận cuộc gọi")).toBeVisible();
  await expect(page.getByText("HT-0042")).toBeVisible();
  await page.getByRole("button", { name: "Tiếp nhận hồ sơ…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Tiếp nhận hồ sơ" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Ghi nhận bước gửi yêu cầu hỗ trợ…" }).click();
  await page.locator("#dayt").fill("2026-12-09");
  await page.getByRole("dialog").getByRole("button", { name: "Ghi nhận bước gửi yêu cầu hỗ trợ" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  // Khách yêu cầu rút: trang hồ sơ nói rõ việc tiếp theo là của ngân hàng.
  await page.goto(`/ho-so/${caseId}`);
  await page.getByRole("button", { name: "Yêu cầu rút" }).click();
  await page.getByRole("button", { name: "Gửi yêu cầu rút" }).click();
  await expect(page.getByText(/xem yêu cầu rút hồ sơ của bạn/)).toBeVisible();

  // Hàng chờ: hồ sơ về "Cần bạn xử lý" với việc tiếp theo đúng.
  await page.goto("/nhan-vien");
  await page.getByLabel("Tìm hồ sơ").fill(code);
  await expect(page.getByText("Xử lý yêu cầu rút hồ sơ").filter({ visible: true }).first()).toBeVisible();
  await noHorizontalScroll(page);

  // Hồ sơ: thông báo yêu cầu rút, đóng sớm ngay từ bước liên ngân hàng.
  await page.goto(`/nhan-vien/${caseId}`);
  await expect(page.getByText(/^Khách yêu cầu rút hồ sơ lúc/)).toBeVisible();
  await page.getByRole("button", { name: "Đóng sớm theo yêu cầu của khách…" }).click();
  await expect(page.locator("#reason9")).toHaveValue("customer_withdrew");
  await page.locator("#text").fill("Ngân hàng mô phỏng đã đóng hồ sơ theo yêu cầu của bạn.");
  await page.getByRole("dialog").getByRole("button", { name: "Đóng sớm" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.goto(`/ho-so/${caseId}`);
  await expect(page.getByRole("heading", { name: "Hồ sơ đã đóng" })).toBeVisible();
  await expect(page.getByText("Khách rút hồ sơ").first()).toBeVisible();
});

test("báo trưởng nhóm: nhân viên báo kèm lý do, hàng chờ lọc được, trưởng nhóm ghi nhận đã xử lý; khách không thấy", async ({ page }) => {
  const account = `55${Date.now().toString().slice(-8)}`;
  const caseId = await fileCase(page, account);
  const code = (await page.locator("p", { hasText: "Hồ sơ" }).locator("span").first().textContent())!.trim();

  await page.goto(`/nhan-vien/${caseId}`);
  await page.getByRole("button", { name: "Báo trưởng nhóm…" }).click();
  await page.getByRole("button", { name: "Báo trưởng nhóm", exact: true }).click();
  await expect(page.getByText(/Ghi lý do cần trưởng nhóm xem/)).toBeVisible();
  await page.locator("#esc-text").fill("Khách khiếu nại lần hai, cần quyết định có gọi lại không");
  await page.getByRole("button", { name: "Báo trưởng nhóm", exact: true }).click();
  await expect(page.getByText(/^Đã báo trưởng nhóm lúc/)).toBeVisible();

  // Hàng chờ: lọc "Đã báo trưởng nhóm" ra đúng hồ sơ này, có nhãn.
  await page.goto("/nhan-vien");
  await page.getByRole("button", { name: "Đã báo trưởng nhóm" }).click();
  await page.getByLabel("Tìm hồ sơ").fill(code);
  await expect(page.getByText("Báo trưởng nhóm", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await noHorizontalScroll(page);

  // Vai mặc định của bản demo là trưởng nhóm: ghi nhận đã xử lý.
  await page.goto(`/nhan-vien/${caseId}`);
  await page.getByRole("button", { name: "Ghi nhận đã xử lý…" }).click();
  await page.locator("#esc-text").fill("Đã gọi lại khách, giữ nguyên mức ưu tiên");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.getByText(/Trưởng nhóm đã xử lý lúc .*Đã gọi lại khách/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Báo trưởng nhóm…" })).toBeVisible();

  // Khách không thấy lý do nội bộ.
  await page.goto(`/ho-so/${caseId}`);
  await expect(page.getByText("Khách khiếu nại lần hai")).toHaveCount(0);
  await expect(page.getByText("trưởng nhóm")).toHaveCount(0);
});

test("trang khẩn cấp: đánh dấu đã gọi, form khai báo điền sẵn; màn nhân viên chia bốn phần, việc tiếp theo lên đầu", async ({ page }) => {
  await page.goto("/khan");
  await expect(page.getByRole("heading", { name: "Làm theo thứ tự này" })).toBeVisible();
  await page.getByRole("button", { name: "Tôi đã gọi xong" }).click();
  await expect(page.getByText(/^Bạn đã gọi lúc/)).toBeVisible();
  await expect(page.getByText(/^Đã gọi lúc/)).toBeVisible();
  await noHorizontalScroll(page);

  // Khai báo: bước "Bạn và ngân hàng" đã chọn sẵn "Rồi".
  await page.goto("/khai-bao?mau=1");
  await page.getByRole("button", { name: "Tiếp: tiền đã chuyển tới đâu" }).click();
  await page.getByRole("button", { name: "Tiếp: chuyện gì đã xảy ra" }).click();
  await page.getByRole("button", { name: "Tiếp: bạn và ngân hàng" }).click();
  await expect(page.locator("#callref")).toBeVisible();
  await page.getByRole("button", { name: "Xem lại thông tin" }).click();
  await page.getByRole("button", { name: "Gửi lên Kịp cho ngân hàng xem" }).click();
  await expect(page.getByRole("list", { name: "Các bước gửi hồ sơ" })).toBeVisible();

  // Màn nhân viên: bốn phần và việc tiếp theo.
  await page.goto("/nhan-vien");
  await expect(page.getByRole("tab", { name: /Cần bạn xử lý/ })).toBeVisible();
  await expect.poll(() => page.$$eval('a[href^="/nhan-vien/"]', (as) => as.some((a) => /\/nhan-vien\/[0-9a-f-]{36}$/.test(a.getAttribute("href") ?? "")))).toBe(true);
  const href = await page.$$eval('a[href^="/nhan-vien/"]', (as) => as.map((a) => a.getAttribute("href") ?? "").find((h) => /\/nhan-vien\/[0-9a-f-]{36}$/.test(h)));
  await page.goto(href!);
  const nav = page.getByRole("navigation", { name: "Các phần của hồ sơ" });
  for (const n of ["1. Tổng quan", "2. Đối chiếu", "3. Chứng cứ", "4. Xử lý"]) await expect(nav.getByRole("link", { name: n })).toBeVisible();
  await expect(page.getByText("Việc tiếp theo", { exact: true }).first()).toBeVisible();
  for (const h of ["Cập nhật trạng thái", "Ghi nhận sự kiện", "Nhắn khách"]) await expect(page.getByRole("heading", { name: h })).toBeVisible();
  await expect(page.getByRole("list", { name: "Các mốc của hồ sơ" })).toBeVisible();
  await noHorizontalScroll(page);
});
