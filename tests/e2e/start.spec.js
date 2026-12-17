import {
  test,
  expect,
  expectNoSidewaysScroll,
  findWeakText,
  mock,
  setFailures,
} from "./fixtures";

const main = (page) => page.getByRole("main");
const dialog = (page) => page.getByRole("dialog");
const title = (page, name) => page.getByRole("heading", { level: 1, name });
const search = (page) =>
  main(page).getByRole("searchbox", { name: "Find a customer" });
const service = (page, name) => dialog(page).getByRole("radio", { name });
const button = (page, name) => dialog(page).getByRole("button", { name });
const review = (page) => button(page, "Review service");
const step = (page) => page.locator('[aria-current="step"]').last();

async function openStart(page, query = "") {
  await page.goto(`/staff/start${query}`);
  await expect(title(page, "Start service")).toBeVisible();
  await expect(
    main(page).getByRole("button", { name: /Selam Bekele/ }),
  ).toBeVisible();
}
async function pick(page, text, name) {
  await search(page).fill(text);
  await expect(main(page).getByText("1 of 1")).toBeVisible();
  await main(page).getByRole("button", { name }).click();
  await expect(service(page, "GST/HST")).toBeVisible();
}
async function choose(page, label, option) {
  await page.getByRole("combobox", { name: label, exact: true }).last().click();
  await page.getByRole("option", { name: option, exact: true }).click();
}
async function register(page, values) {
  await main(page)
    .getByRole("button", { name: "New customer", exact: true })
    .click();
  for (const [label, text] of Object.entries(values))
    await main(page).getByLabel(label, { exact: true }).fill(text);
}
const ada = {
  "First name": "Ada",
  "Last name": "Sample",
  Phone: "(416) 555-0172",
};
const next = (page) =>
  main(page).getByRole("button", { name: "Choose service" });

async function previewRole(page, role) {
  const menu = page.getByRole("button", { name: "Open navigation" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: "Help & shortcuts" }).click();
  await choose(page, "Preview another role (demonstration)", role);
  await expect(page.getByText(/^Demo: showing/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
}

test.describe("a first visit", () => {
  test("registers with a phone only and opens the saved records", async ({
    page,
  }) => {
    await openStart(page);
    await expectNoSidewaysScroll(page);
    await expect(
      main(page).getByRole("radio", { name: /Staff-assisted/ }),
    ).toBeChecked();
    await register(page, ada);
    await next(page).click();
    await expect(step(page)).toContainText("Service");
    await expect(dialog(page)).toContainText("New customer · English");
    await expect(service(page, "Personal T1")).not.toBeChecked();

    // Nothing is chosen for staff, and the form says so.
    await review(page).click();
    await expect(dialog(page).getByText("Select a service.")).toBeVisible();
    await service(page, "Personal T1").check();
    await review(page).click();
    await expect(step(page)).toContainText("Review");
    const summary = dialog(page).getByRole("region", { name: "Review" });
    for (const text of [
      "ServicePersonal T1",
      "Access modeStaff-assisted",
      "Contact channelWalk-in",
      "Preferred contactCall",
      "Phone416-555-0172",
      "EmailNot provided",
    ])
      await expect(summary).toContainText(text);

    await button(page, "Create customer & service").click();
    await expect(title(page, "Customer and service created")).toBeFocused();
    await expect(main(page)).toContainText("Ada Sample · WT-1043");
    await expect(main(page)).toContainText("No sign-up is required");
    await main(page).getByRole("link", { name: "Customer 360" }).click();
    await expect(page).toHaveURL(/\/staff\/customers\/cus_1043$/);
    await expect(title(page, "Ada Sample")).toBeVisible();
    const details = main(page).getByRole("region", {
      name: "Customer details",
    });
    for (const text of [
      "Phone and emailNot verified",
      "First contactWalk-in",
      "Preferred contactCall",
      "AccessStaff-assisted",
    ])
      await expect(details).toContainText(text);
  });

  for (const [option, label, hint] of [
    [/Guest link/, "Guest link", "Verify the recipient"],
    [/Registered portal/, "Portal", "Confirm the portal account"],
  ])
    test(`${label} follows the same steps`, async ({ page }) => {
      await openStart(page);
      await main(page).getByRole("radio", { name: option }).check();
      await register(page, ada);
      await next(page).click();
      await service(page, "Forms").check();
      await review(page).click();
      await expect(dialog(page)).toContainText(`Access mode${label}`);
      await button(page, "Create customer & service").click();
      await expect(title(page, "Customer and service created")).toBeVisible();
      await expect(main(page)).toContainText(hint);
      await expect(main(page)).toContainText(
        "No invitation or message was sent",
      );
    });

  test("explains what is missing, by the way of contact", async ({ page }) => {
    await openStart(page);
    await register(page, {});
    await next(page).click();
    for (const text of [
      "Enter a first name.",
      "Enter a last name.",
      "Enter a phone number.",
    ])
      await expect(main(page).getByText(text)).toBeVisible();
    await expect(main(page).getByLabel("First name")).toBeFocused();
    await choose(page, "Preferred contact", "Email");
    await expect(main(page).getByText("Enter an email address.")).toBeVisible();
    await expect(main(page).getByLabel("Phone (optional)")).toBeVisible();
    await main(page).getByLabel("Phone (optional)").fill("555");
    await expect(main(page).getByText(/Use the format/)).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
  });

  test("starts with what was searched", async ({ page }) => {
    await openStart(page);
    await search(page).fill("Nuru Sample");
    await expect(main(page).getByText("No matching customers")).toBeVisible();
    await main(page)
      .getByRole("button", { name: "Register new customer" })
      .click();
    await expect(main(page).getByLabel("First name")).toHaveValue("Nuru");
    await expect(main(page).getByLabel("Last name")).toHaveValue("Sample");
    await main(page).getByRole("button", { name: "Search again" }).click();
    await expect(search(page)).toHaveValue("Nuru Sample");
  });

  test("a shared phone asks staff to compare, and again after a change", async ({
    page,
  }) => {
    await openStart(page);
    await register(page, { ...ada, Phone: "4165550142" });
    const matches = main(page).getByRole("region", {
      name: "Possible matches",
    });
    await expect(matches).toContainText("Selam Bekele");
    await expect(matches).toContainText("Same phone");
    await expect(matches).not.toContainText("416-555-0142");
    await expect(next(page)).toBeDisabled();
    const confirm = matches.getByRole("checkbox");
    await confirm.click();
    await expect(next(page)).toBeEnabled();

    // Another number brings another person, and the old answer is gone.
    await main(page).getByLabel("Phone", { exact: true }).fill("4165550141");
    await expect(matches).toContainText("Daniel Tola");
    await expect(matches).not.toContainText("Selam Bekele");
    await expect(confirm).not.toBeChecked();
    await confirm.click();
    await next(page).click();
    await service(page, "Personal T1").check();
    await review(page).click();
    await button(page, "Create customer & service").click();
    await expect(main(page)).toContainText("Ada Sample · WT-1043");
  });

  test("a match can be chosen instead", async ({ page }) => {
    await openStart(page);
    await register(page, {
      "First name": "selam",
      "Last name": "BEKELE",
    });
    await main(page)
      .getByRole("region", { name: "Possible matches" })
      .getByRole("button", { name: /Selam Bekele/ })
      .click();
    await expect(dialog(page)).toContainText("WT-1042");
    await service(page, "Forms").check();
    await review(page).click();
    await expect(button(page, "Create service")).toBeVisible();
  });

  test("a company is registered with its own services", async ({ page }) => {
    await openStart(page);
    await main(page)
      .getByRole("button", { name: "New customer", exact: true })
      .click();
    await main(page).getByRole("button", { name: "Company" }).click();
    await main(page)
      .getByLabel("Legal company name")
      .fill("Sample Bakery Ltd.");
    await main(page).getByLabel("Phone", { exact: true }).fill("4165550173");
    await next(page).click();
    await expect(service(page, "Personal T1")).toHaveCount(0);
    await service(page, "Corporate T2").check();
    await review(page).click();
    await expect(
      dialog(page).getByText("Enter the fiscal period."),
    ).toHaveCount(2);
    await dialog(page).getByLabel("Fiscal start").fill("2025-07-01");
    await dialog(page).getByLabel("Fiscal end").fill("2025-06-30");
    await expect(
      dialog(page).getByText("The end date must be after the start date."),
    ).toBeVisible();
    await dialog(page).getByLabel("Fiscal end").fill("2026-06-30");
    await review(page).click();
    await expect(dialog(page)).toContainText("Jul 1, 2025 to Jun 30, 2026");
    await button(page, "Create customer & service").click();
    await expect(main(page)).toContainText("Sample Bakery Ltd. · WT-1043");
  });
});

test.describe("a returning customer", () => {
  for (const [number, name, access, work] of [
    ["1042", /Selam Bekele/, "Staff-assisted", 3],
    ["1040", /Liya Abdi/, "Guest link", 2],
    ["1035", /Aman Girma/, "Portal", 2],
  ])
    test(`${access}: skips registration and keeps the access`, async ({
      page,
    }) => {
      await openStart(page);
      // The choice for new customers does not change an existing one.
      await main(page)
        .getByRole("radio", { name: /Registered portal/ })
        .check();
      await search(page).fill(`wt-${number}`);
      await page.keyboard.press("Enter");
      await expect(dialog(page)).toContainText(`WT-${number}`);
      await service(page, "Forms").check();
      await expect(
        dialog(page).getByRole("combobox", { name: "Access mode" }),
      ).toBeDisabled();
      await review(page).click();
      const summary = dialog(page).getByRole("region", { name: "Review" });
      await expect(summary).toContainText(`Access mode${access}`);
      await expect(summary).toContainText(`•••-•••-01${number.slice(2)}`);
      await button(page, "Create service").dblclick();
      await expect(title(page, "Service created")).toBeVisible();
      await expect(main(page)).toContainText("E-3230");
      await main(page).getByRole("link", { name: "Open case" }).click();
      await expect(page).toHaveURL(/eng_3230$/);
      await main(page).getByRole("link", { name }).click();
      // The double click made one case.
      await expect(
        main(page).getByRole("region", { name: `Open work ${work}` }),
      ).toBeVisible();
    });

  test("has one T1 for a year, filed or not", async ({ page }) => {
    await openStart(page);
    await pick(page, "WT-1042", /Selam Bekele/);
    await service(page, "Personal T1").check();
    await choose(page, "Tax year", "2025");
    await expect(dialog(page)).toContainText("already has E-3202");
    await expect(review(page)).toBeDisabled();
    await choose(page, "Tax year", "2024");
    await expect(dialog(page)).toContainText("E-3101 for this tax year is");
    await expect(dialog(page)).toContainText("original return stays as it is");
    await expect(review(page)).toBeDisabled();
    await choose(page, "Tax year", "2026");
    await expect(review(page)).toBeEnabled();
    await choose(page, "Tax year", "2025");
    await dialog(page)
      .getByRole("link", { name: "Open existing case" })
      .click();
    await expect(page).toHaveURL(/eng_3202$/);
  });

  test("GST/HST repeats by period", async ({ page }) => {
    await openStart(page);
    await pick(page, "WT-1040", /Liya Abdi/);
    await service(page, "GST/HST").check();
    const start = dialog(page).getByLabel("Period start");
    const end = dialog(page).getByLabel("Period end");
    await start.fill("2026-07-01");
    await end.fill("2026-09-30");
    await expect(dialog(page)).toContainText("already has E-3203");
    await start.fill("2026-10-01");
    await end.fill("");
    await review(page).click();
    await expect(
      dialog(page).getByText("Enter both dates, or leave both empty."),
    ).toBeVisible();
    await end.fill("2026-12-31");
    await review(page).click();
    await expect(dialog(page)).toContainText("Oct 1, 2026 to Dec 31, 2026");
    // Back keeps the draft.
    await button(page, "Back").click();
    await expect(start).toHaveValue("2026-10-01");
    await review(page).click();
    await button(page, "Create service").click();
    await expect(title(page, "Service created")).toBeVisible();
  });

  test("restricted contact stays visible and does not block work", async ({
    page,
  }) => {
    await openStart(page);
    await search(page).fill("WT-1037");
    const row = main(page).getByRole("button", { name: /Elias Alemu/ });
    await expect(row).toContainText("Contact restricted");
    await row.click();
    await expect(
      dialog(page).getByText("Contact restricted. Ask a supervisor to review."),
    ).toBeVisible();
    await service(page, "Forms").check();
    await expect(review(page)).toBeEnabled();
  });

  test("another customer starts with an empty draft", async ({ page }) => {
    await openStart(page);
    await pick(page, "WT-1040", /Liya Abdi/);
    await service(page, "Bookkeeping").check();
    await dialog(page).getByLabel("Period start").fill("2026-01-01");
    await dialog(page).getByLabel("Next action due").fill("2027-01-15");
    // Escape goes back to the customer, with the search as it was.
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(search(page)).toHaveValue("WT-1040");
    await main(page)
      .getByRole("button", { name: /Liya Abdi/ })
      .click();
    await expect(dialog(page).getByLabel("Period start")).toHaveValue(
      "2026-01-01",
    );
    await button(page, "Change customer").click();
    await pick(page, "WT-1035", /Aman Girma/);
    await expect(dialog(page)).not.toContainText("Liya");
    await expect(service(page, "Bookkeeping")).not.toBeChecked();
    await service(page, "Bookkeeping").check();
    await expect(dialog(page).getByLabel("Period start")).toHaveValue("");
    await expect(dialog(page).getByLabel("Next action due")).not.toHaveValue(
      "2027-01-15",
    );
  });
});

test.describe("companies", () => {
  test("a verified director can start a T2", async ({ page }) => {
    await openStart(page);
    await pick(page, "WT-1042", /Selam Bekele/);
    await service(page, "Corporate T2").check();
    await expect(
      dialog(page).getByRole("combobox", { name: "Taxpayer" }),
    ).toContainText("Selam Studio Inc. · ORG-018");
    await dialog(page).getByLabel("Fiscal start").fill("2025-04-01");
    await dialog(page).getByLabel("Fiscal end").fill("2026-03-31");
    await review(page).click();
    await expect(dialog(page)).toContainText("CompanySelam Studio Inc.");
    await button(page, "Create service").click();
    await main(page).getByRole("link", { name: "Open case" }).click();
    await expect(
      title(page, "Corporate T2 · 2026 · Selam Studio Inc."),
    ).toBeVisible();
  });

  test("a link without authority is blocked", async ({ page }) => {
    await openStart(page);
    await pick(page, "WT-1041", /Daniel Tola/);
    await service(page, "Corporate T2").check();
    await expect(dialog(page)).toContainText(
      "Authority is not verified for Tesfaye Logistics Ltd., so a T2 cannot start yet.",
    );
    await expect(review(page)).toBeDisabled();
    await expect(dialog(page).getByLabel("Fiscal start")).toHaveCount(0);
    // Their own GST/HST does not offer the company either.
    await service(page, "GST/HST").check();
    await expect(
      dialog(page).getByRole("combobox", { name: "Taxpayer" }),
    ).toHaveCount(0);
    await button(page, "Change customer").click();
    await pick(page, "WT-1036", /Hana Ali/);
    await service(page, "Corporate T2").check();
    await expect(dialog(page)).toContainText("No company is linked");
    await expect(review(page)).toBeDisabled();
  });

  test("a company with its own record continues there", async ({ page }) => {
    await openStart(page);
    await pick(page, "WT-1021", /Samuel Tesfaye/);
    await service(page, "Corporate T2").check();
    await button(page, "Continue on that record").click();
    await expect(dialog(page)).toContainText("WT-1039");
    await expect(service(page, "Corporate T2")).toBeChecked();
    await dialog(page).getByLabel("Fiscal start").fill("2025-07-01");
    await dialog(page).getByLabel("Fiscal end").fill("2026-06-30");
    await expect(dialog(page)).toContainText("already has E-3204");
  });
});

test.describe("coming from another page", () => {
  test("Customer 360 starts at the service and returns focus", async ({
    page,
  }) => {
    await page.goto("/staff/customers/cus_1042");
    const open = page.getByRole("button", { name: "New service" });
    await open.click();
    await expect(step(page)).toContainText("Service");
    await expect(dialog(page)).toContainText("WT-1042");
    await service(page, "Forms").check();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(open).toBeFocused();
    // Cancel saved nothing and kept nothing.
    await open.click();
    await expect(service(page, "Forms")).not.toBeChecked();
    await service(page, "Forms").check();
    await review(page).click();
    await button(page, "Create service").click();
    await expect(
      dialog(page).getByRole("heading", { name: "Service created" }),
    ).toBeVisible();
    await dialog(page).getByRole("link", { name: "Customer 360" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(
      main(page).getByRole("region", { name: /^Open work 3/ }),
    ).toBeVisible();
  });

  test("Cancel returns to the same search in the directory", async ({
    page,
  }) => {
    await page.goto("/staff/customers");
    const box = main(page).getByRole("searchbox");
    await box.fill("ali");
    await main(page).getByRole("link", { name: "Start service" }).click();
    await expect(title(page, "Start service")).toBeVisible();
    await main(page).getByRole("link", { name: "Cancel" }).click();
    await expect(title(page, "Customers")).toBeVisible();
    await expect(box).toHaveValue("ali");
  });

  test("the menu chooses a CRA notice or returning customers", async ({
    page,
  }) => {
    await openStart(page, "?service=cra_letter");
    await pick(page, "WT-1042", /Selam Bekele/);
    await expect(service(page, "CRA letter")).toBeChecked();
    await expect(
      dialog(page).getByRole("combobox", { name: "Priority" }),
    ).toContainText("Urgent");
    await openStart(page, "?existing=1");
    await expect(
      main(page).getByRole("button", { name: "New customer", exact: true }),
    ).toHaveCount(0);
  });
});

test.describe("failures", () => {
  test("a retry reuses the customer that was saved", async ({ page }) => {
    await openStart(page);
    await register(page, ada);
    await next(page).click();
    await service(page, "Personal T1").check();
    await review(page).click();
    await setFailures(page, { "engagements.create": "network_error" });
    await button(page, "Create customer & service").click();
    await expect(dialog(page).getByRole("alert")).toContainText(
      "connection failed",
    );
    await expect(dialog(page)).toContainText("WT-1043 is saved.");
    await setFailures(page);
    await button(page, "Create service").click();
    await expect(title(page, "Customer and service created")).toBeVisible();
    await expect(main(page)).toContainText("Ada Sample · WT-1043");
    await main(page).getByRole("link", { name: "Customer 360" }).click();
    await expect(
      main(page).getByRole("region", { name: /^Open work 1/ }),
    ).toBeVisible();
    await page.keyboard.press("Control+k");
    await dialog(page).getByRole("searchbox").fill("Ada Sample");
    await expect(dialog(page).getByText("Matches · 1")).toBeVisible();
  });

  test("a failed registration keeps every answer", async ({ page }) => {
    await openStart(page);
    await register(page, ada);
    await next(page).click();
    await service(page, "Bookkeeping").check();
    await choose(page, "Contact channel", "Phone");
    await review(page).click();
    await setFailures(page, { "customers.create": "server_error" });
    await button(page, "Create customer & service").click();
    await expect(dialog(page).getByRole("alert")).toBeVisible();
    await button(page, "Back").click();
    await expect(service(page, "Bookkeeping")).toBeChecked();
    await button(page, "Change customer").click();
    await expect(main(page).getByLabel("First name")).toHaveValue("Ada");
    await setFailures(page);
    await next(page).click();
    await review(page).click();
    await expect(dialog(page)).toContainText("Contact channelPhone");
    await button(page, "Create customer & service").click();
    await expect(main(page)).toContainText("WT-1043");
  });

  test("a failed match check never lets a duplicate pass", async ({ page }) => {
    await openStart(page);
    await setFailures(page, { "customers.findMatches": "server_error" });
    await register(page, { ...ada, Phone: "4165550142" });
    await expect(main(page).getByRole("alert")).toBeVisible();
    await next(page).click();
    await expect(next(page)).not.toHaveAttribute("aria-busy", "true");
    await expect(main(page).getByRole("alert")).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
    await setFailures(page);
    await main(page).getByRole("button", { name: "Try again" }).click();
    await expect(
      main(page).getByRole("region", { name: "Possible matches" }),
    ).toBeVisible();
  });

  test("the list can load slowly or fail", async ({ page }) => {
    await mock(page, { latency: 900, failures: {} });
    await page.goto("/staff/start");
    await expect(main(page).getByText("Loading customers")).toBeAttached();
    await expect(
      main(page).getByRole("button", { name: /Selam Bekele/ }),
    ).toBeVisible();
    await setFailures(page, { "customers.list": "server_error" });
    await search(page).fill("Hana");
    await expect(main(page).getByRole("alert")).toBeVisible();
    await setFailures(page);
    await main(page).getByRole("button", { name: "Try again" }).click();
    await expect(
      main(page).getByRole("button", { name: /Hana Ali/ }),
    ).toBeVisible();
  });
});

test.describe("roles", () => {
  test("a reviewer cannot start a service", async ({ page }) => {
    await openStart(page);
    await previewRole(page, "Document reviewer");
    await expect(
      main(page).getByText("Your role cannot start a service"),
    ).toBeVisible();
    await expect(search(page)).toHaveCount(0);
  });

  test("reception assigns work to itself or to nobody", async ({ page }) => {
    await openStart(page);
    await previewRole(page, "Reception");
    await pick(page, "WT-1042", /Selam Bekele/);
    await service(page, "Forms").check();
    await dialog(page).getByRole("combobox", { name: "Assigned to" }).click();
    await expect(page.getByRole("option")).toHaveText([
      "Maya Bekele",
      "Unassigned",
    ]);
    await page.keyboard.press("Escape");
    const priority = dialog(page).getByRole("combobox", { name: "Priority" });
    await expect(priority).toBeDisabled();
    await service(page, "CRA letter").check();
    await expect(priority).toBeEnabled();
  });
});

test.describe("quality", () => {
  test("works by keyboard alone", async ({ page }) => {
    await openStart(page);
    await search(page).focus();
    await page.keyboard.type("WT-1036");
    await page.keyboard.press("Enter");
    await expect(service(page, "Personal T1")).toBeVisible();
    await service(page, "Personal T1").focus();
    await page.keyboard.press("Space");
    await expect(service(page, "Personal T1")).toBeChecked();
    await page.keyboard.press("ArrowRight");
    await expect(service(page, "Corporate T2")).toBeChecked();
    await page.keyboard.press("ArrowLeft");
    await review(page).focus();
    await page.keyboard.press("Enter");
    await expect(
      dialog(page).getByRole("region", { name: "Review" }),
    ).toBeFocused();
    await button(page, "Create service").focus();
    await page.keyboard.press("Enter");
    await expect(title(page, "Service created")).toBeFocused();
  });

  test("text is readable in both themes, and nothing overflows", async ({
    page,
  }) => {
    await openStart(page);
    for (const theme of ["Use dark theme", "Use light theme"]) {
      // The colours take a moment to change.
      await expect.poll(() => page.evaluate(findWeakText)).toEqual([]);
      await page.getByRole("button", { name: theme }).click();
    }
    await register(page, { ...ada, Phone: "4165550142" });
    await expect(
      main(page).getByRole("region", { name: "Possible matches" }),
    ).toBeVisible();
    for (const theme of ["Use dark theme", "Use light theme"]) {
      // The colours take a moment to change.
      await expect.poll(() => page.evaluate(findWeakText)).toEqual([]);
      await page.getByRole("button", { name: theme }).click();
    }
    await page.setViewportSize({ width: 360, height: 740 });
    await expectNoSidewaysScroll(page);
  });

  test("nothing typed reaches the address or the browser's storage", async ({
    page,
  }) => {
    await openStart(page);
    await search(page).fill("Ada Sample");
    await register(page, { ...ada });
    await next(page).click();
    await expect(dialog(page)).toBeVisible();
    const stored = await page.evaluate(
      () =>
        location.href +
        JSON.stringify(localStorage) +
        JSON.stringify(sessionStorage),
    );
    expect(stored).not.toMatch(/Ada|Sample|0172/);
  });
});
