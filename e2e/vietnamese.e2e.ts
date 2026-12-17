import { expect, test } from "@playwright/test";

// Trình duyệt tiếng Việt thấy giao diện tiếng Việt; nút VI | EN đổi ngôn ngữ mà không đổi đường dẫn.
// Không đặt cookie: trình duyệt locale vi-VN (playwright.config) gửi Accept-Language tiếng Việt.

test("trình duyệt tiếng Việt thấy bản tiếng Việt; nút EN đổi sang tiếng Anh và giữ lựa chọn", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Vừa chuyển tiền cho kẻ lừa đảo? Gọi ngân hàng ngay.");
  await expect(page.getByRole("note", { name: "Về Kip" })).toContainText("lời khuyên thật");

  await page.goto("/urgent");
  await expect(page.getByRole("heading", { name: "Gọi ngân hàng ngay", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Xem số tổng đài chính thức" }).click();
  await expect(page.locator('a[href="tel:1900545413"]').first()).toBeVisible();
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over, "trang không được tràn ngang").toBeLessThanOrEqual(1);

  await page.getByRole("group", { name: "Ngôn ngữ" }).getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("heading", { name: "Call your bank now", level: 1 })).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/urgent");
  await page.goto("/about");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await page.goto("/about?lang=vi");
  await expect(page.locator("html")).toHaveAttribute("lang", "vi");
});

test("khai vụ việc bằng tiếng Việt: trang khai và trang nhân viên hiện đúng nhãn", async ({ page }) => {
  await page.goto("/report");
  await expect(page.getByLabel("Số tiền")).toBeVisible();
  await page.goto("/staff");
  await expect(page.getByRole("note", { name: "Thông báo mô phỏng" })).toBeVisible();
});
