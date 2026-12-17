import { test, expect } from "./fixtures";

/*
 * One staff-assisted customer, from the phone call to an invoice, in one tab.
 * The portal and guest journeys are in connected-work.spec.js. The whole
 * way to Ready to file is in filing-journey.spec.js.
 */
const main = (page) => page.getByRole("main");
const dialog = (page) => page.getByRole("dialog");
const region = (page, name) => main(page).getByRole("region", { name });
const link = (page, name) =>
  main(page).getByRole("link", { name, exact: typeof name === "string" });
const button = (page, name) => main(page).getByRole("button", { name });
const heading = (page, name) =>
  page.getByRole("heading", { level: 1, name, exact: true });
const contactQuestion = (page) =>
  main(page).getByRole("group", {
    name: "Are your contact details still correct?",
  });
const caseId = (page) => page.url().match(/eng_\d+/)[0];

// From the dashboard to the intake of a new case, by phone number.
async function start(page, service) {
  await link(page, "Start service").click();
  await main(page)
    .getByRole("searchbox", { name: "Find a customer" })
    .fill("416-555-0142");
  await expect(main(page).getByText("1 of 1")).toBeVisible();
  await button(page, /Selam Bekele/).click();
  await dialog(page).getByRole("radio", { name: service }).check();
  await dialog(page).getByRole("button", { name: "Review service" }).click();
  await dialog(page).getByRole("button", { name: "Create service" }).dblclick();
  await link(page, "Start intake").click();
  await expect(main(page).getByText(/^Step 1 of 5$/)).toBeVisible();
  return caseId(page);
}

test("a staff-assisted customer keeps one record through every step", async ({
  page,
}) => {
  test.slow();
  await page.goto("/staff/dashboard");
  const forms = await start(page, "Forms");
  await contactQuestion(page)
    .getByRole("radio", { name: "Yes", exact: true })
    .check({ force: true });
  await button(page, "Save & exit").click();
  await expect(page).toHaveURL(new RegExp(`${forms}$`));

  // Customer 360 resumes the same case, with the answer still there.
  await link(page, "Selam Bekele").click();
  await expect(page).toHaveURL(/cus_1042/);
  await expect(region(page, "Open work 3")).toBeVisible();
  await region(page, "Next step")
    .getByRole("link", { name: "Continue intake" })
    .click();
  await expect(page).toHaveURL(new RegExp(`${forms}/intake$`));
  await expect(
    contactQuestion(page).getByRole("radio", { name: "Yes", exact: true }),
  ).toBeChecked();

  // Another service is another case of the same customer, with no answers.
  await button(page, "Save & exit").click();
  await expect(page).toHaveURL(/cus_1042$/);
  // A reload would reset the sample data, so this follows the logo.
  const menu = page.getByRole("button", { name: "Open navigation" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("link", { name: "WadoTax Services dashboard" }).click();
  const books = await start(page, "Bookkeeping");
  expect(books).not.toBe(forms);
  await expect(main(page).getByRole("radio", { checked: true })).toHaveCount(0);
  await button(page, "Save & exit").click();
  await expect(page).toHaveURL(new RegExp(`${books}$`));

  // Billing changes the balance once. It says nothing about the filing.
  await region(page, "Billing")
    .getByRole("link", { name: /invoice/i })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`case=${books}`));
  await expect(main(page)).toContainText("Selam Bekele");
  await button(page, "Issue").click();
  await dialog(page).getByRole("checkbox").click();
  await dialog(page).getByRole("button", { name: "Issue invoice" }).click();
  const status = region(page, "Payment status");
  await expect(status).toContainText("Unpaid");
  await button(page, "Record payment").click();
  const amount = dialog(page).getByLabel("Amount (CAD)");
  const due = Number(await amount.inputValue());
  await amount.fill("10");
  await dialog(page).getByLabel("Reference").fill("DEMO-777");
  await dialog(page).getByRole("button", { name: "Record payment" }).dblclick();
  await expect(status).toContainText("Partial");
  await expect(status).toContainText(`$${(due - 10).toFixed(2)}`);
  await expect(
    region(page, "Payment history").getByRole("listitem"),
  ).toHaveCount(1);
  await link(page, "Open related case").click();
  await expect(page).toHaveURL(new RegExp(`${books}$`));
  await expect(region(page, "Current status")).toContainText(
    "IntakeNot started",
  );
});

test("a next action opens the page it names", async ({ page }) => {
  await page.goto("/staff/customers/cus_1042");
  const next = region(page, "Next step");
  await expect(next.getByRole("link", { name: "Open case" })).toBeVisible();
  await next.getByRole("link", { name: "Continue intake" }).click();
  await expect(page).toHaveURL(/eng_3202\/intake$/);
  await page.goBack();
  await expect(heading(page, "Selam Bekele")).toBeVisible();

  // The queue uses the same rule. Back returns to the same search.
  await page.goto("/staff/work");
  const search = page.getByLabel("Search work queue");
  for (const [id, label, url] of [
    ["E-3202", /^Continue intake for/, /eng_3202\/intake$/],
    ["E-3220", /^Continue preparation for/, /eng_3220\/preparation$/],
  ]) {
    await search.fill(id);
    const action = link(page, label).filter({ visible: true });
    await expect(action).toHaveCount(1);
    await action.click();
    await expect(page).toHaveURL(url);
    await page.goBack();
    await expect(search).toHaveValue(id);
  }
  await link(page, /^Open case, /)
    .filter({ visible: true })
    .click();
  await expect(page).toHaveURL(/eng_3220$/);
});

test("an unknown customer never shows someone else's conversation", async ({
  page,
}) => {
  await page.goto("/staff/inbox?customer=cus_9999");
  await expect(main(page)).toContainText(/not found/i);
  await expect(page.getByRole("log")).toHaveCount(0);
});
