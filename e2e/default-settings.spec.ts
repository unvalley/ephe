import { expect, type Page, test } from "@playwright/test";

const openSystemMenu = async (page: Page) => {
  await page.locator("footer").getByRole("button", { name: "System" }).first().click();
  return page.locator(".cosmos-menu-panel");
};

const closeTask = async (page: Page, task: string) => {
  const editor = page.getByTestId("code-mirror-editor");
  await editor.focus();
  // The editor completes "- [ " to "- [ ] "
  await page.keyboard.type(`- [ ${task}`);
  await expect(page.locator(".cm-content")).toContainText(task);
  await page.locator(".cm-content .cursor-pointer").first().click();
};

const storedDocument = (page: Page) =>
  page.evaluate(() => {
    const documents = JSON.parse(localStorage.getItem("ephe:documents") ?? "[]") as Array<{ content: string }>;
    return documents[0]?.content ?? "";
  });

test("starts with dotted paper, a cyan cursor and closed tasks cleared", async ({ page }) => {
  await page.goto("/");

  await closeTask(page, "water the plants");
  await expect(page.locator(".cm-content")).not.toContainText("water the plants");
  await expect.poll(() => storedDocument(page)).not.toContain("water the plants");
  const closed = await page.evaluate(() => localStorage.getItem("ephe:completed-tasks"));
  expect(closed).toContain("water the plants");

  const menu = await openSystemMenu(page);
  await expect(menu.getByRole("button", { name: "Dots" })).toHaveAttribute("aria-pressed", "true");
  await expect(menu.getByRole("button", { name: "Cyan" })).toHaveAttribute("aria-pressed", "true");
  await expect(menu.getByTitle("Clear closed tasks").getByRole("button", { name: "On" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("keeps the settings someone already chose", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("ephe:paper-mode", JSON.stringify("normal"));
    localStorage.setItem("ephe:cursor-color", JSON.stringify("ink"));
    localStorage.setItem("ephe:task-auto-flush-mode", JSON.stringify("off"));
  });
  await page.goto("/");

  await closeTask(page, "water the plants");
  await expect.poll(() => storedDocument(page)).toContain("- [x] water the plants");

  const menu = await openSystemMenu(page);
  await expect(menu.getByRole("button", { name: "Plain" })).toHaveAttribute("aria-pressed", "true");
  await expect(menu.getByRole("button", { name: "Ink" })).toHaveAttribute("aria-pressed", "true");
});
