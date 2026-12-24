import { expect, type Page, test } from "@playwright/test";

const openWithTwoTasks = async (page: Page) => {
  await page.addInitScript(() => {
    const tasks = [1, 2].map((n) => ({
      id: `task-${n}`,
      content: `Task ${n}`,
      completedAt: new Date(Date.now() - n * 1000).toISOString(),
      originalLine: `- [x] Task ${n}`,
      taskIdentifier: `task-${n}`,
    }));
    localStorage.setItem("ephe:completed-tasks", JSON.stringify(tasks));
  });
  await page.goto("/");
  await page.locator(".cm-editor").waitFor();
  await page.getByRole("button", { name: "System" }).click();
  await page.getByRole("button", { name: /^Closed today/ }).click();
};

test("puts a deleted task back with Undo, without leaving the dialog", async ({ page }) => {
  await openWithTwoTasks(page);
  const rows = page.getByRole("dialog").getByRole("listitem");

  await rows.first().hover();
  await page.getByRole("button", { name: 'Delete "Task 1"' }).click();
  await expect(rows).toHaveCount(1);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("Task 1");
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0);
});

test("keeps Undo when the task cannot be saved", async ({ page }) => {
  await openWithTwoTasks(page);
  const rows = page.getByRole("dialog").getByRole("listitem");

  await rows.first().hover();
  await page.getByRole("button", { name: 'Delete "Task 1"' }).click();
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Full", "QuotaExceededError");
    };
  });

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Failed to restore task")).toBeVisible();
  await expect(rows).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
});
