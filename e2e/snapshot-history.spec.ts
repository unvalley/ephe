import { expect, test } from "@playwright/test";

const snapshots = ["newest", "middle", "oldest"].map((content, index) => ({
  id: content,
  timestamp: new Date(Date.UTC(2026, 0, 3 - index)).toISOString(),
  content: `${content} snapshot`,
  charCount: content.length,
}));

test.beforeEach(async ({ page }) => {
  await page.addInitScript((value) => {
    localStorage.setItem("ephe:snapshots", value);
  }, JSON.stringify(snapshots));
  page.on("dialog", (dialog) => dialog.accept());

  await page.goto("/");
  await expect(page.locator(".cm-editor")).toBeVisible();
  const modifier = await page.evaluate(() => (/mac/i.test(navigator.userAgent) ? "Meta" : "Control"));
  await page.keyboard.press(`${modifier}+k`);
  await page.getByRole("option", { name: "Open snapshot modal" }).click();
  await expect(page.getByText("newest snapshot")).toBeVisible();
});

test("selects the next snapshot after deleting one", async ({ page }) => {
  await page.getByRole("button", { name: "Delete", exact: true }).click();

  await expect(page.getByText("Snapshot deleted")).toBeVisible();
  await expect(page.getByText("middle snapshot")).toBeVisible();
});

for (const { button, message } of [
  { button: "Delete", message: "Failed to delete snapshot" },
  { button: "Delete All", message: "Failed to delete all snapshots" },
]) {
  test(`keeps the selected snapshot when "${button}" fails`, async ({ page }) => {
    await page.getByRole("button", { name: /Jan 2, 2026/ }).click();
    await expect(page.getByText("middle snapshot")).toBeVisible();
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      };
    });

    await page.getByRole("button", { name: button, exact: true }).click();

    await expect(page.getByText(message)).toBeVisible();
    await expect(page.getByText("middle snapshot")).toBeVisible();
  });
}
