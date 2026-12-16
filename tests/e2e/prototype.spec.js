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
  await expect(drawer.getByLabel("Service route")).toHaveValue("Portal");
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
