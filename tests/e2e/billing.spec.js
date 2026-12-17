import { test, expect, expectNoSidewaysScroll, findWeakText } from "./fixtures";

const main = (page) => page.getByRole("main");
const dialog = (page) => page.getByRole("dialog");
const button = (page, name) =>
  main(page).getByRole("button", { name, exact: typeof name === "string" });
const region = (page, name) => main(page).getByRole("region", { name });
const paper = (page) => main(page).getByRole("article");
// The table and the phone cards hold the same rows, and one is hidden.
const shown = (page, text) =>
  main(page).getByText(text, { exact: true }).filter({ visible: true });

async function choose(scope, page, label, option) {
  await scope.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}
async function previewRole(page, role) {
  const menu = page.getByRole("button", { name: "Open navigation" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: "Help & shortcuts" }).click();
  await choose(page, page, "Preview another role (demonstration)", role);
  await expect(page.getByText(/^Demo: showing/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
}

test.describe("invoices and payments", () => {
  test("the list searches, filters and opens an invoice", async ({ page }) => {
    await page.goto("/staff/invoices");
    const figures = main(page).getByLabel("Billing summary");
    await expect(figures).toContainText("Outstanding$");
    await choose(main(page), page, "Status", "Overdue");
    await expect(shown(page, "INV-3216")).toBeVisible();
    await expect(shown(page, "INV-3225")).toHaveCount(0);
    await choose(main(page), page, "Status", "All statuses");
    await main(page)
      .getByRole("searchbox", { name: "Search invoices" })
      .fill("E-3225");
    await expect(shown(page, "INV-3225")).toBeVisible();
    await shown(page, "INV-3225").click();
    await expect(paper(page)).toContainText("Balance due$50.40");
    await page.getByRole("link", { name: "Back to invoices" }).click();
    await expect(
      main(page).getByRole("searchbox", { name: "Search invoices" }),
    ).toHaveValue("E-3225");
  });

  test("columns sort, pages turn and a summary downloads", async ({
    page,
  }, info) => {
    test.skip(info.project.name === "mobile", "Phones sort with a list");
    await page.goto("/staff/invoices");
    const rows = main(page).getByRole("row");
    await expect(rows.nth(1)).toContainText("INV-3229");
    await button(page, "Balance").click();
    await button(page, "Balance").click();
    await expect(
      main(page).getByRole("columnheader", { name: "Balance" }),
    ).toHaveAttribute("aria-sort", "descending");
    await expect(rows.nth(1)).toContainText("INV-3216");
    await choose(main(page), page, "Rows", "5");
    await expect(rows).toHaveCount(6);
    await button(page, "Next page").click();
    await expect(main(page)).toContainText("6–10 of");
    const download = page.waitForEvent("download");
    await button(page, /^Download a summary of/)
      .first()
      .click();
    expect((await download).suggestedFilename()).toMatch(/^INV-\d+\.txt$/);
  });

  test("a draft is priced, saved, issued and then fixed", async ({ page }) => {
    await page.goto("/staff/invoices/new?case=eng_3202");
    await expect(main(page)).toContainText("This case already has a draft.");
    // The sample fee of a T1, with the tax on top.
    await expect(paper(page)).toContainText("Draft total$56.50");
    await button(page, "Add item").click();
    const second = main(page).getByRole("listitem", { name: "Item 2" });
    await second.getByLabel("Service").fill("Rental schedule");
    await second.getByLabel("Qty").fill("2");
    await second.getByLabel("Price").fill("12.5x");
    await button(page, "Save draft").click();
    await expect(second).toContainText("Enter an amount such as 120.00.");
    await second.getByLabel("Price").fill("12.50");
    await expect(paper(page)).toContainText("Draft total$84.75");
    await choose(main(page), page, "Sample tax", "13% included");
    await expect(paper(page)).toContainText("Draft total$75.00");
    await expect(paper(page)).toContainText("$8.63");

    await button(page, "Issue").click();
    await expect(dialog(page)).toContainText("$75.00");
    await dialog(page).getByRole("checkbox").click();
    await dialog(page).getByRole("button", { name: "Issue invoice" }).click();
    await expect(region(page, "Payment status")).toContainText("Unpaid");
    await expect(button(page, "Record payment")).toBeVisible();
    await expect(
      main(page).getByRole("link", { name: "Edit draft" }),
    ).toHaveCount(0);
  });

  test("a payment is recorded in part, then in full", async ({ page }) => {
    await page.goto("/staff/invoices/inv_3225");
    const status = region(page, "Payment status");
    await expect(status).toContainText("Partial");
    await button(page, "Record payment").click();
    const form = dialog(page);
    await expect(form.getByLabel("Amount (CAD)")).toHaveValue("50.40");
    await form.getByLabel("Amount (CAD)").fill("60");
    await expect(form).toContainText("This is more than the balance due.");
    await form.getByLabel("Amount (CAD)").fill("20.15");
    await expect(form).toContainText("$30.25");
    await form.getByLabel("Reference").fill("DEMO-310");
    await form.getByRole("button", { name: "Record payment" }).click();
    await expect(form).toContainText("already recorded");
    await form.getByLabel("Reference").fill("DEMO-900");
    await form.getByRole("button", { name: "Record payment" }).click();
    await expect(form).toHaveCount(0);
    await expect(status).toContainText("$30.25");

    await button(page, "Record payment").click();
    await choose(form, page, "Method", "Cash");
    await form.getByRole("button", { name: "Record payment" }).click();
    await expect(status).toContainText("Paid");
    await expect(button(page, "Record payment")).toHaveCount(0);
    await expect(
      region(page, "Payment history").getByRole("listitem"),
    ).toHaveCount(3);

    // The case is where it was: in review, and not filed.
    await main(page).getByRole("link", { name: "Open related case" }).click();
    await expect(region(page, "Current status")).toContainText("Not filed");
    await expect(region(page, "Preparation")).toContainText("In review");
    await expect(region(page, "Billing")).toContainText("Paid");
  });

  test("printing shows the invoice and nothing else", async ({ page }) => {
    await page.goto("/staff/invoices/inv_3225");
    await expect(paper(page)).toBeVisible();
    await page.emulateMedia({ media: "print" });
    await expect(paper(page)).toContainText("INV-3225");
    await expect(paper(page)).toBeVisible();
    await expect(button(page, "Print / PDF")).toBeHidden();
    await expect(region(page, "Payment status")).toBeHidden();
    await expect(page.getByRole("banner")).toBeHidden();
  });

  test("billing follows the role", async ({ page }) => {
    await page.goto("/staff/invoices/inv_3225");
    await previewRole(page, "Tax preparer");
    await expect(paper(page)).toBeVisible();
    await expect(button(page, "Record payment")).toHaveCount(0);
    await previewRole(page, "Reception");
    await expect(main(page)).toContainText("Your role cannot see billing");
    await expect(paper(page)).toHaveCount(0);
  });

  test("the pages fit, and their text is readable", async ({ page }) => {
    for (const path of [
      "invoices",
      "invoices/inv_3216",
      "invoices/new?case=eng_3202",
      "payments",
    ]) {
      await page.goto(`/staff/${path}`);
      await expect(shown(page, /INV-\d+|Draft total/).first()).toBeVisible();
      await expectNoSidewaysScroll(page);
      await expect.poll(() => page.evaluate(findWeakText), path).toEqual([]);
    }
  });
});
