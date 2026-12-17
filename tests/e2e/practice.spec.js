import { readFile } from "node:fs/promises";
import { test, expect, expectNoSidewaysScroll, findWeakText } from "./fixtures";
const main = (page) => page.getByRole("main");
const dialog = (page) => page.getByRole("dialog");
const button = (scope, name) =>
  scope.getByRole("button", { name, exact: typeof name === "string" });
const links = "/staff/customers/cus_1042?tab=relationships";
const visit = (page, path) =>
  page.evaluate((href) => window.next.router.push(href), path);
async function select(page, label, option) {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}
async function readable(page) {
  await expectNoSidewaysScroll(page);
  await expect.poll(() => page.evaluate(findWeakText)).toEqual([]);
}
test("family links work both ways and company authority stays separate", async ({
  page,
}) => {
  test.slow();
  await page.goto(links);
  const family = page.getByRole("region", { name: "Family" });
  const companies = page.getByRole("region", { name: "Companies" });
  await button(family, "Link family member").click();
  await dialog(page).getByRole("searchbox").fill("WT-1028");
  await button(dialog(page), /Meron Assefa/).click();
  await select(page, /is this customer/, "Child");
  await button(dialog(page), "Link family member").click();
  await family.getByRole("link", { name: /Meron Assefa/ }).click();
  await expect(
    page.getByRole("heading", { name: "Meron Assefa" }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Relationships" }).click();
  await expect(family).toContainText("Parent");
  await visit(page, "/dev/customer?view=portal&customer=cus_1028");
  await expect(main(page)).toContainText("Welcome, Meron");
  await expect(main(page)).not.toContainText("Selam");
  await visit(page, links);
  await button(family, "Unlink Meron Assefa").click();
  await button(dialog(page), "Remove family link").click();
  await expect(family).not.toContainText("Meron Assefa");
  await button(companies, /Review Tesfaye/).click();
  await expect(dialog(page)).toContainText("Sample authority letter");
  await dialog(page).getByRole("checkbox").press("Space");
  await button(dialog(page), "Verify membership").click();
  await expect(companies).toContainText("Upload only");
  await visit(page, "/dev/customer?view=portal&customer=cus_1039");
  await expect(main(page)).toContainText("Tesfaye Logistics");
  await expect(main(page)).not.toContainText("Selam");
  await visit(page, links);
  await button(companies, /Revoke Tesfaye/).click();
  await button(dialog(page), "Revoke company access").click();
  await expect(companies).toContainText("Revoked");
  await expect(companies).toContainText("Company services");
  await readable(page);
});

test("report charts, pages and the CSV match the selected staff-assisted work", async ({
  page,
}) => {
  await page.goto("/staff/reports");
  await select(page, "Date range", "All dates");
  await select(page, "Access mode", "Staff-assisted");
  const open = button(page, /^Open work/);
  await open.click();
  const section = main(page).getByRole("region", { name: /^Open work/ });
  await expect(section).toBeVisible();
  await expect(button(page, /^Export/)).toBeEnabled();
  const count = Number(await open.locator("strong").innerText());
  await expect(
    main(page).getByRole("region", { name: "Customer access" }),
  ).toContainText(count + " matching cases");
  const seen = [];
  do {
    const previous = seen.length;
    const next = button(section, "Next page");
    const ids = () =>
      section.innerText().then((text) => text.match(/E-\d+/g) ?? []);
    await expect.poll(async () => seen.includes((await ids())[0])).toBe(false);
    seen.push(...(await ids()));
    expect(seen.length).toBeGreaterThan(previous);
    if (seen.length >= count) break;
    await next.click();
  } while (true);
  expect(new Set(seen).size).toEqual(count);
  const download = page.waitForEvent("download");
  await button(page, "Export " + count + " rows").click();
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv.match(/E-\d+/g)).toEqual(seen);
  expect(csv.trim().split("\r\n")).toHaveLength(count + 1);
  expect(csv).not.toMatch(/WT-|example.com|Guest link|Portal/);
  await button(page, /^Collected /).click();
  await expect(
    main(page).getByRole("region", { name: /^Collected/ }),
  ).toBeVisible();
  await expect(button(page, /^Export/)).toBeEnabled();
  await readable(page);
  await visit(page, "/staff/admin/activity");
  await expect(main(page)).toContainText("Practice report exported");
  await expect(main(page)).toContainText(count + " rows");
});

test("staff and office edits require reasons, guard unsaved changes and leave searchable activity", async ({
  page,
}) => {
  test.slow();
  await page.goto("/staff/admin/team");
  await expect(button(main(page), /Manage Maya/)).toHaveCount(0);
  await button(main(page), /Manage Daniel/).click();
  await select(page, "Account status", "Suspended");
  await button(dialog(page), "Save changes").click();
  await expect(dialog(page).getByRole("alert")).toContainText("Enter a reason");
  await dialog(page).getByLabel("Reason for change").fill("Seasonal leave");
  await button(dialog(page), "Save changes").click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(main(page)).toContainText("3 active staff");
  await readable(page);
  await visit(page, "/staff/admin/settings");
  await page.getByLabel("Office phone").fill("416-555-0182");
  await select(page, "Default language", "French");
  await expect(
    page.getByRole("region", { name: "Office preview" }),
  ).toContainText("416-555-0182");
  const warning = page.waitForEvent("dialog").then(async (d) => {
    expect(d.message()).toContain("unsaved");
    await d.dismiss();
  });
  await page.getByRole("link", { name: /Profile settings,/ }).click();
  await warning;
  await expect(page).toHaveURL(/admin\/settings$/);
  await button(main(page), "Save changes").click();
  await expect(main(page).getByRole("alert")).toContainText("Enter a reason");
  await page.getByLabel("Reason for change").fill("New office line");
  await button(main(page), "Save changes").click();
  await expect(
    page.getByRole("status").getByText("Practice settings saved"),
  ).toBeVisible();
  await readable(page);
  await visit(page, "/staff/admin/activity");
  await expect(main(page)).toContainText("Seasonal leave");
  await expect(main(page)).toContainText("New office line");
  await expect(main(page)).not.toContainText("416-555-0182");
  await main(page).getByRole("searchbox").fill("seasonal");
  await expect(main(page)).not.toContainText("New office line");
  await expect(main(page)).toContainText("Daniel K.");
  await readable(page);
  await visit(page, "/staff/admin/settings");
  await expect(page.getByLabel("Office phone")).toHaveValue("416-555-0182");
});

test("reception has read-only links and direct practice routes deny access", async ({
  page,
}) => {
  await page.goto("/staff/reports");
  await expect(button(page, /Open work/)).toBeVisible();
  const menu = button(page, "Open navigation");
  if (await menu.isVisible()) await menu.click();
  await button(page, "Help & shortcuts").click();
  await select(page, /Preview another role/, "Reception");
  await expect(page.getByText(/^Demo: showing/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(main(page)).toContainText("Access denied");
  await expect(button(page, /Export/)).toHaveCount(0);
  for (const path of ["team", "settings", "activity"]) {
    await visit(page, "/staff/admin/" + path);
    await expect(page).toHaveURL(new RegExp("/admin/" + path + "$"));
    await expect(main(page)).toContainText("Access denied");
  }
  await visit(page, links);
  await expect(main(page)).toContainText("Selam Studio Inc.");
  await expect(
    button(
      page,
      /Link family member|Add company|Unlink |Revoke |Review Tesfaye/,
    ),
  ).toHaveCount(0);
});

test("practice pages stay readable in dark mode", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop");
  await page.goto(links);
  await button(page, "Use dark theme").click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  for (const [path, text] of [
    [links, "Link family member"],
    ["/staff/reports", "Customer access"],
    ["/staff/admin/team", "Role permissions"],
    ["/staff/admin/settings", "Office preview"],
    ["/staff/admin/activity", "No practice changes yet"],
  ]) {
    if (path !== links) await visit(page, path);
    await expect(main(page)).toContainText(text);
    await readable(page);
  }
});
test("a new company request starts pending and only an independent letter activates its scope", async ({
  page,
}) => {
  await page.goto("/staff/customers/cus_1035?tab=relationships");
  await button(page, "Add company").click();
  await select(page, /^Company$/, "Miller Home Care Inc. · ORG-031");
  await select(page, "Company role", "Authorized contact");
  await select(page, "Requested access", "Status only");
  await button(dialog(page), "Add company").click();
  const companies = page.getByRole("region", { name: "Companies" });
  await expect(companies).toContainText("No access");
  await visit(page, "/staff/customers/cus_1027?tab=relationships");
  const members = page.getByRole("region", { name: "People for this company" });
  await button(members, /Review Aman Girma/).click();
  await expect(dialog(page)).toContainText("letter_031_C");
  await dialog(page).getByRole("checkbox").press("Space");
  await button(dialog(page), "Verify membership").click();
  await expect(members).toContainText("Status only");
  await button(members, "Add member").click();
  await dialog(page).getByRole("searchbox").fill("WT-1040");
  await button(dialog(page), /Liya Abdi/).click();
  await select(page, "Company role", "Bookkeeper");
  await select(page, "Requested access", "Upload only");
  await button(dialog(page), "Add member").click();
  await button(members, /Review Liya Abdi/).click();
  await expect(dialog(page)).toContainText("No valid matching evidence");
  await expect(button(dialog(page), "Verify membership")).toHaveCount(0);
});
