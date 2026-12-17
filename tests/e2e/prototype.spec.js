import { expect, expectNoSidewaysScroll, test } from "./fixtures.js";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

async function openArea(page, name) {
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  if (await menu.isVisible()) await menu.click();
  await page.locator("aside").getByRole("button", { name }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

test("shows the work queue and every area", async ({ page }) => {
  await expect(
    page.getByRole("heading", { level: 1, name: "Work queue" }),
  ).toBeVisible();
  await expect(page.locator(".entry")).toHaveCount(9);
  await expectNoSidewaysScroll(page);
  for (const name of ["Intake", "Documents", "Invoices", "Work queue"]) {
    await openArea(page, name);
    await expectNoSidewaysScroll(page);
  }
});

test("searches and clears the case list", async ({ page }) => {
  await page.getByRole("searchbox", { name: "Search cases" }).fill("Liya");
  await expect(page.locator(".entry")).toHaveCount(1);
  await page.getByRole("searchbox", { name: "Search cases" }).fill("nobody");
  await page.getByRole("button", { name: /No matching cases/ }).click();
  await expect(page.locator(".entry")).toHaveCount(9);
});

test("completes the README intake walkthrough", async ({ page }) => {
  await page.getByRole("button", { name: /Selam Bekele/ }).click();
  const drawer = page.getByRole("dialog");
  await drawer.getByLabel(/Identity verified/).check();
  await drawer.getByRole("button", { name: "Next" }).click();
  await drawer.getByLabel("Any self-employment income?").selectOption("Yes");
  await drawer.getByLabel("Used a vehicle for work?").selectOption("Yes");
  await drawer.getByRole("button", { name: "Documents" }).click();
  await expect(drawer.getByLabel("Business income and expenses")).toBeVisible();
  await expect(
    drawer.getByLabel("Mileage log and vehicle costs"),
  ).toBeVisible();
  await drawer.getByRole("button", { name: "Profile" }).click();
  await drawer.getByLabel("Service route").selectOption("Portal");
  await drawer.getByRole("button", { name: "Save case" }).click();
  await expect(drawer).toBeHidden();
  await expect(page.getByRole("status")).toContainText("Selam Bekele saved");
  await expect(page.locator(".entry")).toHaveCount(9);
  await page.getByRole("button", { name: /Selam Bekele/ }).click();
  await expect(drawer.getByLabel("Service route")).toHaveValue("registered");
});

test("adds a new case", async ({ page }) => {
  await page.getByRole("button", { name: "New intake" }).click();
  const drawer = page.getByRole("dialog");
  await drawer.getByLabel("Customer name").fill("Fictional Person");
  await drawer.getByRole("button", { name: "Save case" }).click();
  await expect(page.locator(".entry")).toHaveCount(10);
});

test("limits the document reviewer preview", async ({ page }) => {
  const menu = page.getByRole("button", { name: "Menu", exact: true });
  if (await menu.isVisible()) await menu.click();
  await page
    .getByLabel("Preview role")
    .selectOption({ label: "Document reviewer" });
  await expect(
    page.getByRole("heading", { level: 1, name: "Documents" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "New intake" })).toHaveCount(0);
  await page.locator(".entry").first().click();
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Invoice" }),
  ).toBeDisabled();
});

test("shows loading, then an error with a working retry", async ({ page }) => {
  await page.addInitScript(() => {
    window.__WADOTAX_MOCK__ = {
      latency: 600,
      failures: { "engagements.list": "network_error" },
    };
  });
  await page.reload();
  await expect(page.getByText("Loading cases…")).toBeVisible();
  const alert = page.locator("main").getByRole("alert");
  await expect(alert).toContainText("The connection failed");
  await expect(page.getByText("No matching cases")).toHaveCount(0);
  await page.evaluate(
    () => delete window.__WADOTAX_MOCK__.failures["engagements.list"],
  );
  await alert.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator(".entry")).toHaveCount(9);
  await expect(alert).toHaveCount(0);
});

test("keeps the edits when saving fails", async ({ page }) => {
  await page.getByRole("button", { name: /Hana Ali/ }).click();
  const drawer = page.getByRole("dialog");
  await drawer.getByLabel("Preferred language").selectOption("Amharic");
  await page.evaluate(() => {
    window.__WADOTAX_MOCK__.failures = { "customers.update": "stale_record" };
  });
  await drawer.getByRole("button", { name: "Save case" }).click();
  await expect(drawer.getByRole("alert")).toContainText("Someone else changed");
  await expect(drawer.getByLabel("Preferred language")).toHaveValue("am");
  await page.evaluate(() => delete window.__WADOTAX_MOCK__.failures);
  await drawer.getByRole("button", { name: "Save case" }).click();
  await expect(drawer).toBeHidden();
});

test("closing a case returns focus to its row", async ({ page }) => {
  const row = page.getByRole("button", { name: /Hana Ali/ });
  await row.click();
  await expect(page.getByLabel("Customer name")).toHaveValue("Hana Ali");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(row).toBeFocused();
});
