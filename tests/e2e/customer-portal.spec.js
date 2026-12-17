import {
  test,
  expect,
  expectNoSidewaysScroll,
  findWeakText,
  setFailures,
} from "./fixtures";

const main = (page) => page.getByRole("main");
const dialog = (page) => page.getByRole("dialog");
const button = (page, name) => main(page).getByRole("button", { name });
const region = (page, name) =>
  main(page).getByRole("region", { name, exact: true });
const portal = (section) =>
  `/dev/customer?view=portal&customer=cus_1039${section ? `&section=${section}` : ""}`;
const ledger = /^Send general ledger/;

// Follows a link inside the page, so that the fictional records stay.
async function visit(page, path) {
  await page.evaluate((href) => window.next.router.push(href), path);
  await expect(page).toHaveURL((url) => url.pathname + url.search === path);
}
const actionsLink = (page) =>
  page
    .getByRole("navigation", { name: "Customer portal" })
    .getByRole("link", { name: /^My actions/ });

async function openLedger(page) {
  await visit(page, "/staff/documents/folders/eng_3204");
  await main(page)
    .getByRole("region", { name: /^Files/ })
    .getByRole("link", { name: /^General ledger/ })
    .first()
    .click();
}

test("paper, scan, rejection, a new copy and its check follow one request", async ({
  page,
}) => {
  test.slow();
  await page.goto(portal("actions"));
  await expect(actionsLink(page)).toHaveAccessibleName(/5 to do/);
  await expect(button(page, ledger)).toContainText("Due");

  // Staff take the paper. The customer has nothing more to do for it.
  await visit(page, "/staff/documents/missing");
  await main(page)
    .getByRole("searchbox", { name: "Search missing items or customers" })
    .fill("E-3204");
  await button(page, "Receive General ledger for E-3204").click();
  await dialog(page).getByLabel("Pages").fill("2");
  await dialog(page).getByRole("button", { name: "Record receipt" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await visit(page, portal("actions"));
  await expect(actionsLink(page)).toHaveAccessibleName(/4 to do/);
  await expect(button(page, ledger)).toHaveCount(0);

  // The scan cannot be read, so the request opens again with the reason.
  await openLedger(page);
  await main(page).getByLabel("Pages scanned").fill("2");
  await button(page, "Attach sample scan").click();
  await button(page, "Reject").click();
  await main(page).getByRole("combobox", { name: "Reason" }).click();
  await page.getByRole("option", { name: /unreadable/i }).click();
  await button(page, "Confirm rejection").click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Rejected document" }),
  ).toBeVisible();
  await visit(page, portal("actions"));
  await expect(actionsLink(page)).toHaveAccessibleName(/5 to do/);

  // A failed attempt keeps the request, and the retry sends one file.
  await button(page, /^Replace general ledger/).click();
  await expect(dialog(page)).toContainText("unreadable");
  await setFailures(page, { "customer.access.uploadToCase": "unavailable" });
  await dialog(page).getByRole("button", { name: "Submit sample" }).click();
  await expect(dialog(page).getByRole("alert")).toBeVisible();
  await setFailures(page, {});
  await dialog(page).getByRole("button", { name: "Submit sample" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(
    page.getByRole("status").filter({ hasText: "received" }),
  ).toBeVisible();
  await expect(actionsLink(page)).toHaveAccessibleName(/4 to do/);

  await visit(page, "/staff/documents?view=needs_review");
  await main(page)
    .getByRole("searchbox", { name: "Search documents" })
    .fill("E-3204");
  const review = main(page).getByRole("link", {
    name: /^Review .*(ledger|sample|portal)/i,
  });
  await expect(review).toHaveCount(1);
  await review.click();
  await main(page).getByRole("checkbox").check();
  await button(page, "Verify document").click();
  await expect(button(page, "Verify document")).toHaveCount(0);
  await visit(page, portal("documents"));
  await expect(
    main(page).getByRole("listitem").filter({ hasText: "General ledger" }),
  ).toContainText("Verified");
});

test("the customer confirms a visit and asks for one call", async ({
  page,
}) => {
  await page.goto(portal("actions"));
  const confirm = button(page, /^Confirm your appointment/);
  await confirm.focus();
  await page.keyboard.press("Enter");
  await expect(dialog(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(confirm).toBeFocused();
  await page.keyboard.press("Enter");
  await dialog(page)
    .getByRole("button", { name: "Confirm appointment" })
    .click();
  await expect(actionsLink(page)).toHaveAccessibleName(/4 to do/);

  await button(page, "Ask WadoTax").click();
  await dialog(page).getByRole("combobox").click();
  await page.getByRole("option", { name: "Billing" }).click();
  await dialog(page).getByRole("button", { name: "Request a call" }).click();
  await button(page, "Ask WadoTax").click();
  await expect(dialog(page)).toContainText("You asked us to call about");
  await page.keyboard.press("Escape");

  await visit(page, "/staff/tasks");
  await main(page).getByRole("combobox", { name: "Assigned to" }).click();
  await page.getByRole("option", { name: "All staff" }).click();
  await expect(
    main(page)
      .getByRole("list", { name: "Tasks" })
      .getByRole("listitem")
      .filter({ hasText: "Call the customer back" }),
  ).toHaveCount(1);
  await visit(page, "/staff/customers/cus_1039");
  await expect(region(page, "Appointments")).toContainText("Confirmed");
  await expect(
    main(page).getByRole("region", { name: /^Waiting for the customer/ }),
  ).toContainText("Send general ledger");
});

test("a used link keeps its result and takes no second file", async ({
  page,
}) => {
  await page.goto("/dev/customer?view=upload");
  await button(page, /^Upload a sample/).click();
  await dialog(page).getByRole("button", { name: "Submit sample" }).click();
  await expect(main(page)).toContainText("We have your document");
  await visit(page, "/dev/customer?view=status");
  await expect(main(page)).toContainText("progress of one service");
  await visit(page, "/dev/customer?view=upload");
  await expect(main(page)).toContainText("We have your document");
  await expect(main(page).getByRole("button")).toHaveCount(0);
  await visit(page, "/dev/customer?view=expired");
  await expect(
    page.getByRole("heading", { name: "This link no longer works" }),
  ).toBeVisible();
});

test("every section is readable in both themes", async ({ page, isMobile }) => {
  test.slow();
  await page.goto(portal());
  await expect(region(page, "Need a hand?")).toBeVisible();
  if (isMobile) await page.setViewportSize({ width: 320, height: 700 });
  for (const theme of ["light", "dark"]) {
    if (theme === "dark")
      await page.getByRole("button", { name: "Use dark theme" }).click();
    for (const section of ["", "actions", "documents", "services", "more"]) {
      await visit(page, portal(section));
      await expect(region(page, "Need a hand?")).toBeVisible();
      await expectNoSidewaysScroll(page);
      await expect
        .poll(() => page.evaluate(findWeakText), `${theme} ${section}`)
        .toEqual([]);
    }
  }
  // It is the customer's own choice, and the staff screens keep theirs.
  await visit(page, "/staff/tasks");
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});
