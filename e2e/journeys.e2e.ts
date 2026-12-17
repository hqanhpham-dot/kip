import { expect, test, type Page } from "@playwright/test";

// Dữ liệu giả hoàn toàn. Email dùng tên miền .invalid; mã 6 số lấy từ hộp thư mô phỏng.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

// Mọi test: CSP không được chặn gì của chính app (Supabase, Turnstile, ảnh bằng chứng).
const cspViolations = new WeakMap<Page, string[]>();
// Trình duyệt vi-VN mặc định thấy tiếng Việt; bộ test này kiểm tra bản tiếng Anh nên đặt sẵn cookie ngôn ngữ.
test.beforeEach(async ({ page, baseURL }) => {
  await page.context().addCookies([{ name: "kip_lang", value: "en", url: baseURL! }]);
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
  await page.goto("/report");
  await page.getByLabel("Amount").fill("7000000");
  await page.getByRole("button", { name: "E-wallet" }).click();
  await page.locator("#date0").fill("2026-12-08");
  await page.getByLabel("Time", { exact: true }).fill("14:05");
  await page.getByLabel("Last 4 digits of your account").fill("1234");
  await page.getByRole("button", { name: "Next: where the money went" }).click();
  await page.locator("#acc0").fill(account);
  await page.locator("#bank0").fill("Bank B (simulated)");
  await page.getByRole("button", { name: "Next: what happened" }).click();
  await page.getByRole("button", { name: "Investment with promised high returns" }).click();
  await page.locator("#desc").fill("An online group invited me to invest, promised high returns, then blocked me when I tried to withdraw.");
  await page.getByRole("button", { name: "Phone" }).click();
  await page.locator("#ind0").fill("0999 000 111");
  await page.getByRole("button", { name: "Next: you and your bank" }).click();
  await expect(page.getByRole("heading", { name: "You and your bank" })).toBeVisible();
  if (callRef) {
    await page.getByRole("button", { name: "Yes", exact: true }).first().click();
    await page.locator("#callref").fill(callRef);
  }
  await noHorizontalScroll(page);
  await page.getByRole("button", { name: "Review your information" }).click();
  await expect(page.getByRole("heading", { name: "You have enough to call" })).toBeVisible();
  await expect(page.getByText("Paid by")).toBeVisible();
  await page.getByRole("button", { name: "Send to Kip for the bank to review" }).click();
  await page.locator("#name").fill("Test Customer");
  await page.locator("#email").fill("khach@example.invalid");
  await page.getByRole("button", { name: "My own device" }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Send code to my email" }).click();
  await expect(page.getByRole("heading", { name: "Enter the 6-digit code" })).toBeVisible();
  const box = await page.context().newPage();
  await box.goto("/inbox");
  const code = (await box.locator("b").filter({ hasText: /^\d{6}$/ }).first().textContent())!;
  await box.close();
  await page.locator("#code").fill(code);
  await page.getByRole("button", { name: "Verify and send case" }).click();
  await page.waitForURL(/\/case\//);
  await expect(page.getByRole("heading", { name: "Sent to Kip, waiting for the bank to accept" })).toBeVisible();
  return page.url().split("/case/")[1].split("?")[0];
}

test("khách khai, nhắn kèm tệp; nhân viên tiếp nhận, yêu cầu bổ sung theo mục, đóng với kết quả", async ({ page }) => {
  const account = String(1_000_000_000 + Math.floor(Math.random() * 8_000_000_000));
  const caseId = await fileCase(page, account);
  const code = (await page.locator("p", { hasText: /^Case KIP-/ }).locator("span").first().textContent())!.trim();

  // Khách nhắn kèm tệp; số thẻ bị chặn ngay trên trình duyệt.
  const box = page.locator("#msg-customer");
  await box.fill("Card number 4111 1111 1111 1111");
  await expect(page.getByText("This looks like a full card number")).toBeVisible();
  await box.fill("Here is another transaction screenshot.");
  await page.locator("label", { hasText: "+ Attach file" }).locator("input[type=file]").setInputFiles({ name: "giao-dich.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Here is another transaction screenshot.")).toBeVisible();
  await expect(page.getByText(/Attachment:/)).toBeVisible();
  await noHorizontalScroll(page);

  // Nhân viên: hàng chờ, tìm kiếm, việc tiếp theo.
  await page.goto("/staff");
  await page.getByLabel("Search cases").fill(code);
  await expect(page.getByText("Reply to the customer's message").filter({ visible: true }).first()).toBeVisible();
  await noHorizontalScroll(page);
  await page.goto(`/staff/${caseId}`);
  await expect(page.getByText("Here is another transaction screenshot.")).toBeVisible();
  await page.locator("#msg-staff").fill("The account has been frozen");
  await expect(page.getByText(/This phrase is not allowed/)).toBeVisible();
  await page.locator("#msg-staff").fill("The bank got your message and is reviewing the case.");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("The bank got your message and is reviewing the case.")).toBeVisible();
  await page.getByRole("button", { name: "Take case", exact: true }).click();
  await expect(page.getByText("Owner: You")).toBeVisible();
  await page.getByRole("button", { name: "Accept case…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Accept case" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Ask customer for more…" }).click();
  await page.locator("#items").fill("Receipt photo\nChat screenshot");
  await page.locator("#due").fill("2026-12-31");
  await page.getByRole("dialog").getByRole("button", { name: "Ask customer for more" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await noHorizontalScroll(page);

  // Khách trả lời từng mục.
  await page.goto(`/case/${caseId}`);
  await expect(page.getByRole("heading", { name: "The bank needs more from you" })).toBeVisible();
  await page.locator("#ans-0").fill("Here is the receipt.");
  await page.getByRole("button", { name: "Send answers" }).click();
  await expect(page.getByText(/Item 2 has no answer/)).toBeVisible();
  await page.locator("#ans-1").fill("The chat was deleted, sorry.");
  await page.getByRole("button", { name: "Send answers" }).click();
  await expect(page.getByRole("heading", { name: "Information sent, waiting for the bank to review" })).toBeVisible();

  // Nhân viên: xác nhận đủ, ghi nhận các bước, đóng với kết quả.
  await page.goto(`/staff/${caseId}`);
  await expect(page.getByText("Answer to: Receipt photo")).toBeVisible();
  for (const [btn, fill] of [
    ["Confirm info received", null],
    ["Record support request sent", async () => { await page.locator("#dayt").fill("2026-12-09"); }],
    ["Record receiving bank's response", async () => { await page.locator("#text").fill("The receiving bank has replied; the outcome is still pending."); }],
    ["Close with outcome", async () => {
      await page.locator("#outcome").selectOption("refunded_partial");
      await page.locator("#refunded").fill("1000000");
      await page.locator("#text").fill("The bank recorded a partial refund in its records.");
    }],
  ] as const) {
    await page.getByRole("button", { name: `${btn}…` }).click();
    if (fill) await fill();
    await page.getByRole("dialog").getByRole("button", { name: btn }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
  }

  // Khách thấy kết quả do ngân hàng ghi nhận, không thấy gì nội bộ.
  await page.goto(`/case/${caseId}`);
  await expect(page.getByRole("heading", { name: "Case closed" })).toBeVisible();
  await expect(page.getByText(/Bank recorded a partial refund/).first()).toBeVisible();
  await noHorizontalScroll(page);

  // Khách tự ghi việc đã làm: lên dòng thời gian, không đổi trạng thái.
  await page.getByRole("button", { name: "I reported it to the police" }).click();
  await page.locator("#self-note").fill("Ward police station, ref 77");
  await page.getByRole("button", { name: "Save to my timeline" }).click();
  await expect(page.getByText("You reported it to the police: Ward police station, ref 77")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Case closed" })).toBeVisible();

  // Bản tóm tắt: đủ phần, nói rõ không phải văn bản ngân hàng, tải được.
  await page.getByRole("link", { name: /Download case summary/ }).click();
  await expect(page.getByRole("heading", { name: /^Case summary KIP-/ })).toBeVisible();
  await expect(page.getByText(/not a bank document or confirmation/)).toBeVisible();
  for (const h of ["Transaction", "What you reported", "Evidence uploaded", "Timeline"]) {
    await expect(page.getByRole("heading", { name: h, exact: true })).toBeVisible();
  }
  const dl = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .txt" }).click();
  expect((await dl).suggestedFilename()).toMatch(/^case-summary-KIP-.*\.txt$/);
  await noHorizontalScroll(page);
});

test("trang khẩn cấp có tổng đài chính thức; trang sau khi gửi; banner hai lớp; kịch bản demo điền sẵn dữ liệu giả", async ({ page }) => {
  await page.goto("/urgent");
  await expect(page.getByRole("note", { name: "About Kip" })).toContainText("real advice");
  const cta = page.getByRole("button", { name: "Show official hotlines" });
  await cta.click();
  await expect(page.getByText("Official hotlines", { exact: true })).toBeVisible();
  await expect(page.locator('a[href="tel:1900545413"]').first()).toBeVisible();
  await expect(page.getByText(/Never call a number a stranger sent you/).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "If you shared more than money" })).toBeVisible();
  await noHorizontalScroll(page);

  await page.goto("/after");
  await expect(page.getByRole("heading", { name: "Report to the police" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /Avoid a second scam/ })).toBeVisible();
  await expect(page.getByText(/does not notify your bank or the police/).first()).toBeVisible();
  await noHorizontalScroll(page);

  await page.goto("/report");
  await expect(page.getByRole("note", { name: "Simulation notice" })).toContainText("no bank or police");

  await page.goto("/");
  await page.getByRole("link", { name: "Start with sample data" }).click();
  await expect(page.getByText(/Sample data is filled in, and all of it is fake/)).toBeVisible();
  await expect(page.getByLabel("Last 4 digits of your account")).toHaveValue("4821");
  // Không nhớ 4 số cuối: vẫn đi tiếp được, ngân hàng tra sau.
  await page.getByRole("button", { name: "I don’t remember", exact: true }).click();
  await expect(page.getByLabel("Last 4 digits of your account")).toBeDisabled();
  await page.getByRole("button", { name: "Next: where the money went" }).click();
  await expect(page.locator("#acc0")).toBeVisible();
});

test("hồ sơ trùng tài khoản nhận được gợi ý; trang không tìm thấy; mã khôi phục sai bị báo lỗi", async ({ page }) => {
  const account = String(1_000_000_000 + Math.floor(Math.random() * 8_000_000_000));
  await fileCase(page, account);
  const second = await fileCase(page, account);
  await page.goto(`/staff/${second}`);
  await expect(page.getByText(/^Same receiving account/).first()).toBeVisible();
  await page.getByRole("button", { name: "Related", exact: true }).first().click();
  await expect(page.getByText("Marked: Related").first()).toBeVisible();

  await page.goto("/staff/00000000-0000-4000-8000-000000000000");
  await expect(page.getByText(/This case was not found/)).toBeVisible();

  await page.goto("/reopen");
  await page.locator("#case-code").fill("KIP-DEMO-0000");
  await page.locator("#rcode").fill("AAAA-BBBB-CCCC");
  await page.getByRole("button", { name: "Open case" }).click();
  await expect(page.getByText("The case code or recovery code is not correct.")).toBeVisible();
});

test("trang về demo có quyền riêng tư; đặt lại demo cho phiên mới, hồ sơ cũ không mở lại được từ máy này", async ({ page }) => {
  const id = await fileCase(page, String(1_000_000_000 + Math.floor(Math.random() * 8_000_000_000)));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Your cases" })).toBeVisible();
  await page.getByRole("link", { name: "About the demo and privacy" }).click();
  await expect(page.getByRole("heading", { name: "Privacy" })).toBeVisible();
  await expect(page.getByText(/deleted 30 days/)).toBeVisible();
  await noHorizontalScroll(page);
  await page.getByRole("button", { name: "Reset the demo" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Reset the demo" }).click();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.getByText("The demo was reset.")).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("kip.")))).toEqual([]);
  await page.goto(`/case/${id}`);
  await expect(page.getByText(/not found/)).toBeVisible();
  // Phiên mới vẫn có ngân hàng mô phỏng với hồ sơ mẫu.
  await page.goto("/staff");
  await expect(page.locator("a:visible", { hasText: /KIP-DEMO-/ }).first()).toBeVisible();
});

test("khách đã gọi tổng đài và ghi mã; yêu cầu rút sau bước liên ngân hàng hiện ở hàng chờ, nhân viên đóng sớm theo yêu cầu", async ({ page }) => {
  // Trang khẩn cấp có thẻ "nói gì khi gọi".
  await page.goto("/urgent");
  await expect(page.getByRole("heading", { name: "When the hotline answers, tell them" })).toBeVisible();
  await noHorizontalScroll(page);

  const account = String(1_000_000_000 + Math.floor(Math.random() * 8_000_000_000));
  const caseId = await fileCase(page, account, "HT-0042");
  const code = (await page.locator("p", { hasText: /^Case KIP-/ }).locator("span").first().textContent())!.trim();

  // Nhân viên thấy khách đã gọi kèm mã, tiếp nhận rồi ghi nhận bước liên ngân hàng.
  await page.goto(`/staff/${caseId}`);
  await expect(page.getByText("call reference")).toBeVisible();
  await expect(page.getByText("HT-0042")).toBeVisible();
  await page.getByRole("button", { name: "Accept case…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Accept case" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await page.getByRole("button", { name: "Record support request sent…" }).click();
  await page.locator("#dayt").fill("2026-12-09");
  await page.getByRole("dialog").getByRole("button", { name: "Record support request sent" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  // Khách yêu cầu rút: trang hồ sơ nói rõ việc tiếp theo là của ngân hàng.
  await page.goto(`/case/${caseId}`);
  await page.getByRole("button", { name: "Ask to withdraw" }).click();
  await page.getByRole("button", { name: "Send withdrawal request" }).click();
  await expect(page.getByText(/review your request to withdraw/)).toBeVisible();

  // Hàng chờ: hồ sơ về "Cần bạn xử lý" với việc tiếp theo đúng.
  await page.goto("/staff");
  await page.getByLabel("Search cases").fill(code);
  await expect(page.getByText("Handle the withdrawal request").filter({ visible: true }).first()).toBeVisible();
  await noHorizontalScroll(page);

  // Hồ sơ: thông báo yêu cầu rút, đóng sớm ngay từ bước liên ngân hàng.
  await page.goto(`/staff/${caseId}`);
  await expect(page.getByText(/^Customer asked to withdraw at/)).toBeVisible();
  await page.getByRole("button", { name: "Close early at customer’s request…" }).click();
  await expect(page.locator("#reason9")).toHaveValue("customer_withdrew");
  await page.locator("#text").fill("The simulated bank closed the case at your request.");
  await page.getByRole("dialog").getByRole("button", { name: "Close early" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.goto(`/case/${caseId}`);
  await expect(page.getByRole("heading", { name: "Case closed" })).toBeVisible();
  await expect(page.getByText("Customer withdrew the case").first()).toBeVisible();
});

test("báo trưởng nhóm: nhân viên báo kèm lý do, hàng chờ lọc được, trưởng nhóm ghi nhận đã xử lý; khách không thấy", async ({ page }) => {
  const account = `55${Date.now().toString().slice(-8)}`;
  const caseId = await fileCase(page, account);
  const code = (await page.locator("p", { hasText: /^Case KIP-/ }).locator("span").first().textContent())!.trim();

  await page.goto(`/staff/${caseId}`);
  await page.getByRole("button", { name: "Escalate to team lead…" }).click();
  await page.getByRole("button", { name: "Escalate", exact: true }).click();
  await expect(page.getByText(/Say why the team lead needs to look/)).toBeVisible();
  await page.locator("#esc-text").fill("Second complaint from the customer; decide whether to call back");
  await page.getByRole("button", { name: "Escalate", exact: true }).click();
  await expect(page.getByText(/^Escalated to team lead at/)).toBeVisible();

  // Hàng chờ: lọc "Đã báo trưởng nhóm" ra đúng hồ sơ này, có nhãn.
  await page.goto("/staff");
  await page.getByRole("button", { name: "Escalated to lead" }).click();
  await page.getByLabel("Search cases").fill(code);
  await expect(page.getByText("Escalated", { exact: true }).filter({ visible: true }).first()).toBeVisible();
  await noHorizontalScroll(page);

  // Vai mặc định của bản demo là trưởng nhóm: ghi nhận đã xử lý.
  await page.goto(`/staff/${caseId}`);
  await page.getByRole("button", { name: "Record as resolved…" }).click();
  await page.locator("#esc-text").fill("Called the customer back, keeping the same priority");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(/Team lead resolved at .*Called the customer back/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Escalate to team lead…" })).toBeVisible();

  // Khách không thấy lý do nội bộ.
  await page.goto(`/case/${caseId}`);
  await expect(page.getByText("Second complaint from the customer")).toHaveCount(0);
  await expect(page.getByText("team lead")).toHaveCount(0);
});

test("trang khẩn cấp: đánh dấu đã gọi, form khai báo điền sẵn; màn nhân viên chia bốn phần, việc tiếp theo lên đầu", async ({ page }) => {
  await page.goto("/urgent");
  await expect(page.getByRole("heading", { name: "Do these in order" })).toBeVisible();
  await page.getByRole("button", { name: "I’ve made the call" }).click();
  await expect(page.getByText(/^You called at/)).toBeVisible();
  await expect(page.getByText(/^Called at/)).toBeVisible();
  await noHorizontalScroll(page);

  // Khai báo: bước "Bạn và ngân hàng" đã chọn sẵn "Rồi".
  await page.goto("/report?sample=1");
  await page.getByRole("button", { name: "Next: where the money went" }).click();
  await page.getByRole("button", { name: "Next: what happened" }).click();
  await page.getByRole("button", { name: "Next: you and your bank" }).click();
  await expect(page.locator("#callref")).toBeVisible();
  await page.getByRole("button", { name: "Review your information" }).click();
  await page.getByRole("button", { name: "Send to Kip for the bank to review" }).click();
  await expect(page.getByRole("list", { name: "Steps to send your case" })).toBeVisible();

  // Màn nhân viên: bốn phần và việc tiếp theo.
  await page.goto("/staff");
  await expect(page.getByRole("tab", { name: /Needs you/ })).toBeVisible();
  await expect.poll(() => page.$$eval('a[href^="/staff/"]', (as) => as.some((a) => /\/staff\/[0-9a-f-]{36}$/.test(a.getAttribute("href") ?? "")))).toBe(true);
  const href = await page.$$eval('a[href^="/staff/"]', (as) => as.map((a) => a.getAttribute("href") ?? "").find((h) => /\/staff\/[0-9a-f-]{36}$/.test(h)));
  await page.goto(href!);
  const nav = page.getByRole("navigation", { name: "Case sections" });
  for (const n of ["1. Overview", "2. Check", "3. Evidence", "4. Act"]) await expect(nav.getByRole("link", { name: n })).toBeVisible();
  await expect(page.getByText("Next action", { exact: true }).first()).toBeVisible();
  for (const h of ["Update status", "Record an event", "Messages with the customer"]) await expect(page.getByRole("heading", { name: h })).toBeVisible();
  await expect(page.getByRole("list", { name: "Case milestones" })).toBeVisible();
  await noHorizontalScroll(page);
});
