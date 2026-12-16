import {
  test,
  expect,
  expectNoSidewaysScroll,
  findWeakText,
  mock,
  setFailures,
} from "./fixtures";

const tabs = [
  "Overview",
  "Services",
  "Documents",
  "Messages",
  "Billing",
  "Relationships",
];

const main = (page) => page.getByRole("main");
const dialog = (page) => page.getByRole("dialog");
const region = (page, name) => main(page).getByRole("region", { name });
const quick = (page, name) =>
  page
    .getByRole("group", { name: "Contact and tasks" })
    .getByRole("button", { name });
const tab = (page, name) => page.getByRole("tab", { name });
const title = (page, name) => page.getByRole("heading", { level: 1, name });

async function openCustomer(page, number, name) {
  await page.goto(`/staff/customers/cus_${number}`);
  await expect(title(page, name)).toBeVisible();
}
async function choose(page, label, option) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

test.describe("finding a customer", () => {
  test("search, directory and dashboard open the same record", async ({
    page,
  }) => {
    await page.goto("/staff/dashboard");
    await expect(page.getByLabel("Search work queue")).toBeVisible();
    await page.keyboard.press("Control+k");
    const search = page.getByRole("searchbox", { name: "Find a customer" });
    // By phone with no dashes, by email, and by ID. Enter opens one match.
    for (const term of ["4165550142", "selam1042@example.com", "wt-1042"]) {
      await search.fill(term);
      await expect(dialog(page).getByText("Matches · 1")).toBeVisible();
      await expect(
        dialog(page).getByRole("link", { name: /Selam Bekele/ }),
      ).toBeVisible();
    }
    // Lists never show the whole phone or email.
    await expect(dialog(page)).not.toContainText("416-555-0142");
    await expect(dialog(page)).not.toContainText("selam1042@example.com");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/staff\/customers\/cus_1042$/);
    await expect(title(page, "Selam Bekele")).toBeVisible();
    await expect(main(page).getByText("WT-1042")).toBeVisible();

    await page.goto("/staff/customers");
    await page.getByRole("link", { name: "Selam Bekele", exact: true }).click();
    await expect(page).toHaveURL(/cus_1042$/);

    await page.goto("/staff/dashboard");
    await page
      .getByRole("link", { name: "Selam Bekele", exact: true })
      .first()
      .click();
    await expect(page).toHaveURL(/cus_1042$/);
    await expect(title(page, "Selam Bekele")).toBeVisible();
  });

  test("the directory filters, pages and keeps its place", async ({ page }) => {
    await page.goto("/staff/customers");
    const names = main(page)
      .locator('a[href^="/staff/customers/cus_"]:not([aria-label])')
      .filter({ visible: true });
    await expect(names).toHaveCount(7);
    await expectNoSidewaysScroll(page);
    await choose(page, "Access", "Staff-assisted");
    await expect(page.getByText("1–7 of 15 items")).toBeVisible();
    await page.getByRole("button", { name: "Next page" }).click();
    await expect(page.getByText("8–14 of 15 items")).toBeVisible();
    const second = await names.allTextContents();

    await names.first().click();
    await expect(title(page, second[0])).toBeVisible();
    // Previous and next follow the filtered list.
    await expect(page.getByText("8 of 15")).toBeVisible();
    await page.getByRole("link", { name: "Customers", exact: true }).click();
    await expect(page.getByText("8–14 of 15 items")).toBeVisible();
    expect(await names.allTextContents()).toEqual(second);

    await page.getByLabel("Search directory").fill("no such person");
    await expect(page.getByText("No matching customers")).toBeVisible();
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(page.getByText("1–7 of 24 items")).toBeVisible();
    // A search is never written to the address or to storage.
    expect(page.url()).toMatch(/\/staff\/customers$/);
  });

  test("an unknown customer or case is explained", async ({ page }) => {
    await page.goto("/staff/customers/cus_9999");
    await expect(page.getByText("Customer not found")).toBeVisible();
    await page.getByRole("link", { name: "Open the directory" }).click();
    await expect(title(page, "Customers")).toBeVisible();
    await page.goto("/staff/engagements/eng_9999");
    await expect(page.getByText("Case not found")).toBeVisible();
  });
});

test.describe("customer page", () => {
  test("shows the next step and reaches all six tabs", async ({ page }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    const next = region(page, "Next step");
    await expect(next).toContainText("Due today · Maya B.");
    await expect(next).toContainText("Personal T1 · 2025 · Staff-assisted");
    await expect(region(page, "Customer details")).toContainText(
      "CRA accessAuthorizedSINRestricted",
    );
    for (const name of tabs) {
      await tab(page, name).click();
      await expect(tab(page, name)).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("tabpanel")).toBeVisible();
      await expectNoSidewaysScroll(page);
      await expect(page.getByRole("tabpanel").getByRole("alert")).toHaveCount(
        0,
      );
    }
    expect(page.url()).toMatch(/\?tab=relationships$/);
    await page.reload();
    await expect(tab(page, "Relationships")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    // Arrow keys move between tabs.
    await tab(page, "Relationships").focus();
    await page.keyboard.press("ArrowLeft");
    await expect(tab(page, "Billing")).toBeFocused();
  });

  test("counts agree between tabs", async ({ page }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    await expect(
      region(page, /^Open work 2/).getByRole("listitem"),
    ).toHaveCount(2);
    await tab(page, "Services").click();
    await expect(
      region(page, /^Open work 2/).getByRole("listitem"),
    ).toHaveCount(2);
    await expect(
      region(page, /^Completed work 3/).getByRole("listitem"),
    ).toHaveCount(3);
    await tab(page, "Billing").click();
    // One invoice for each service, and one of them is open.
    await expect(region(page, /^Invoices 5/)).toContainText("$80.00 open");
    await tab(page, "Relationships").click();
    await expect(region(page, "Loyalty & referrals")).toContainText(
      "Completed T1 years3",
    );
  });

  test("the header stays on screen and tabs start below it", async ({
    page,
  }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    await expect(region(page, "Linked records").getByRole("link")).toHaveCount(
      1,
    );
    const customer = region(page, "Customer").first();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(title(page, "Selam Bekele")).toBeInViewport();
    expect((await customer.boundingBox()).y).toBeGreaterThanOrEqual(0);
    await region(page, "Linked records")
      .getByRole("button", { name: "View all" })
      .click();
    const bottom = async (item) => {
      const { y, height } = await item.boundingBox();
      return y + height;
    };
    await expect
      .poll(
        async () =>
          (await page.getByRole("tablist").boundingBox()).y -
          (await bottom(customer)),
      )
      .toBeGreaterThanOrEqual(0);
  });

  test("text is readable in both themes", async ({ page }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    for (const theme of ["light", "dark"]) {
      if (theme === "dark")
        await page.getByRole("button", { name: "Use dark theme" }).click();
      for (const name of tabs) {
        await tab(page, name).click();
        await expect
          .poll(() => page.evaluate(findWeakText), `${theme} ${name}`)
          .toEqual([]);
      }
    }
  });

  test("controls have names and large touch targets", async ({
    page,
  }, info) => {
    await openCustomer(page, 1042, "Selam Bekele");
    const controls = main(page).locator("button, a").filter({ visible: true });
    for (const control of await controls.all()) {
      await expect(control).toHaveAccessibleName(/\S/);
      if (info.project.name !== "desktop") {
        const inText = await control.evaluate(
          (element) => element.closest("nav, p") !== null,
        );
        if (!inText)
          expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(
            40,
          );
      }
    }
  });
});

test.describe("actions", () => {
  test("a note and preferences are edited in place", async ({ page }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    const activity = region(page, "Activity");
    const add = activity.getByRole("button", { name: "Add note" });
    await add.click();
    const note = activity.getByLabel("Staff note");
    await expect(note).toBeFocused();
    await activity.getByRole("button", { name: "Cancel" }).click();
    await expect(add).toBeFocused();
    await add.click();
    await note.fill("Prefers evenings");
    await activity.getByRole("button", { name: "Save note" }).click();
    await expect(activity.getByRole("listitem").first()).toContainText(
      "Prefers evenings",
    );
    await expect(dialog(page)).toHaveCount(0);

    const details = region(page, "Customer details");
    await details.getByRole("button", { name: "Edit" }).click();
    await choose(page, "Preferred language", "English");
    await details.getByRole("button", { name: "Save preferences" }).click();
    await expect(details).toContainText("LanguageEnglish");
    await expect(region(page, "Customer").first()).toContainText("English");
    await expect(activity.getByRole("listitem").first()).toContainText(
      "Preferences updated",
    );
  });

  test("WhatsApp and SMS share one conversation and keep separate drafts", async ({
    page,
  }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    await quick(page, "WhatsApp").click();
    await expect(tab(page, "Messages")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const thread = page.getByRole("log");
    await expect(thread).toContainText("rest of my intake by phone");
    const message = page.getByLabel("WhatsApp message");
    await message.fill("Yes, I will call at 4.");

    // No SMS consent: the reason replaces the message box.
    await quick(page, "SMS").click();
    await expect(
      main(page).getByText("Consent is missing for this channel."),
    ).toBeVisible();
    await expect(page.getByLabel("SMS message")).toHaveCount(0);
    await tab(page, "Overview").click();
    await quick(page, "WhatsApp").click();
    await expect(message).toHaveValue("Yes, I will call at 4.");

    await page.getByRole("button", { name: "Log message" }).click();
    await expect(thread).toContainText("Yes, I will call at 4.");
    await expect(message).toHaveValue("");
    await expect(page.getByText(/Nothing was sent/)).toBeVisible();
  });

  test("calls, emails and file requests are logged once", async ({ page }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    await quick(page, "Call").click();
    await expect(dialog(page)).toContainText("416-555-0142");
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(quick(page, "Call")).toBeFocused();

    await quick(page, "Call").click();
    await dialog(page).getByLabel("Call outcome").fill("Arranged a callback");
    // Two fast clicks must not log the call twice.
    await dialog(page).getByRole("button", { name: "Log call" }).dblclick();
    await expect(dialog(page)).toHaveCount(0);
    await expect(
      region(page, "Activity").getByText("Arranged a callback"),
    ).toHaveCount(1);

    await quick(page, "Email").click();
    await dialog(page).getByLabel("Subject").fill("Your appointment");
    await dialog(page).getByLabel("Message").fill("See you on Friday.");
    await dialog(page).getByRole("button", { name: "Log email" }).click();
    await expect(
      region(page, "Activity").getByText("Email · Outgoing · Your appointment"),
    ).toBeVisible();

    await quick(page, "File request").click();
    await dialog(page).getByRole("button", { name: "Log request" }).click();
    await tab(page, "Documents").click();
    await expect(region(page, /^Documents/)).toContainText("Requested Today");
  });

  test("a follow-up is scheduled by keyboard and completed", async ({
    page,
  }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    await quick(page, "Follow-up").focus();
    await page.keyboard.press("Enter");
    const day = dialog(page).locator('[aria-pressed="true"]');
    await expect(day).toBeFocused();
    const before = await day.getAttribute("aria-label");
    await page.keyboard.press("PageDown");
    await page.keyboard.press("ArrowRight");
    await expect(day).toBeFocused();
    await expect(day).not.toHaveAccessibleName(before);
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(quick(page, "Follow-up")).toBeFocused();

    await quick(page, "Follow-up").click();
    await dialog(page).getByLabel("Task").fill("Ask about the tuition slip");
    await dialog(page)
      .getByRole("button", { name: /^Schedule/ })
      .click();
    const list = page.getByRole("list", { name: "Open follow-ups" });
    await expect(list).toContainText("Ask about the tuition slip");
    await list.getByRole("button", { name: /^Done/ }).click();
    await expect(list).toHaveCount(0);
    await expect(region(page, "Activity")).toContainText(
      "Follow-up completed: Ask about the tuition slip",
    );
  });

  test("a document is reviewed in the side preview", async ({ page }) => {
    await page.goto("/staff/customers/cus_1042?tab=documents");
    const documents = region(page, /^Documents/);
    await expect(documents).toContainText("2 of 4 reviewed");
    await documents.getByRole("button", { name: "Pending" }).click();
    await expect(documents.getByRole("listitem")).toHaveCount(2);
    await documents.getByRole("button", { name: /^Income slips/ }).click();
    await expect(dialog(page)).toContainText("Selam Bekele");
    await dialog(page).getByRole("button", { name: "Mark reviewed" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(documents).toContainText("3 of 4 reviewed");
    await expect(documents.getByRole("listitem")).toHaveCount(1);
  });

  test("a failed save keeps the text and a retry adds it once", async ({
    page,
  }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    await setFailures(page, { "notes.create": "network_error" });
    const activity = region(page, "Activity");
    await activity.getByRole("button", { name: "Add note" }).click();
    await activity.getByLabel("Staff note").fill("Bring the receipt");
    const save = activity.getByRole("button", { name: "Save note" });
    await save.click();
    await expect(activity.getByRole("alert")).toContainText("connection");
    await expect(activity.getByLabel("Staff note")).toHaveValue(
      "Bring the receipt",
    );
    await setFailures(page);
    await save.click();
    await expect(activity.getByText("Bring the receipt")).toHaveCount(1);
    await expect(activity.getByLabel("Staff note")).toHaveCount(0);
  });
});

test.describe("contact rules", () => {
  test("restricted contact blocks every channel", async ({ page }) => {
    await openCustomer(page, 1037, "Elias Alemu");
    const reason = "Contact restricted. Ask a supervisor to review.";
    await expect(main(page).getByText(reason)).toBeVisible();
    for (const name of ["Call", "Email", "File request"]) {
      await quick(page, name).click();
      await expect(dialog(page).getByText(reason)).toBeVisible();
      await expect(dialog(page).getByRole("textbox")).toHaveCount(0);
      await dialog(page)
        .getByRole("button", { name: "Back to customer" })
        .click();
      await expect(dialog(page)).toHaveCount(0);
    }
    for (const name of ["WhatsApp", "SMS"]) {
      await quick(page, name).click();
      await expect(page.getByRole("tabpanel").getByText(reason)).toBeVisible();
      await expect(page.getByLabel(`${name} message`)).toHaveCount(0);
    }
  });

  test("an unverified phone cannot be used, whatever is preferred", async ({
    page,
  }) => {
    // Zara prefers WhatsApp and agreed to it. The number is not confirmed.
    await openCustomer(page, 1019, "Zara Mohammed");
    await quick(page, "WhatsApp").click();
    await expect(
      main(page).getByText("Verify this contact before using it."),
    ).toBeVisible();
  });

  test("a customer with SMS consent can be messaged", async ({ page }) => {
    await openCustomer(page, 1041, "Daniel Tola");
    await quick(page, "SMS").click();
    await expect(page.getByLabel("SMS message")).toBeVisible();
    await expect(page.getByRole("log")).toContainText("dropped off my slips");
  });
});

test.describe("cases", () => {
  test("a case change reaches every screen", async ({ page }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    await region(page, "Next step")
      .getByRole("link", { name: "Open case" })
      .click();
    await expect(title(page, "Personal T1 · 2025")).toBeVisible();
    await expectNoSidewaysScroll(page);
    await choose(page, "Access", "Portal");
    await choose(page, "Priority", "Urgent");
    await page
      .getByLabel("Internal note (optional)")
      .fill("Moved to the portal");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("E-3202 updated")).toBeVisible();
    await expect(region(page, "Case notes")).toContainText(
      "Moved to the portal",
    );
    await expect(region(page, "Current status")).toContainText("Urgent");

    // The same customer and history, with a new way to take part.
    await page.getByRole("link", { name: "Back to Customer 360" }).click();
    await expect(page).toHaveURL(/cus_1042$/);
    await expect(main(page).getByText("WT-1042")).toBeVisible();
    await expect(region(page, "Customer details")).toContainText(
      "AccessPortal",
    );
    await expect(region(page, /^Open work/)).toContainText("E-3225 · Portal");
    await expect(region(page, "Activity")).toContainText(
      "Can I finish the rest of my intake by phone?",
    );
    await page.getByRole("link", { name: "Customers", exact: true }).click();
    await page.getByLabel("Search directory").fill("1042");
    await expect(page.getByText("1 record")).toBeVisible();
    await expect(
      main(page).getByText("Portal").filter({ visible: true }),
    ).toBeVisible();
  });

  test("only what failed is saved again", async ({ page }) => {
    await page.goto("/staff/engagements/eng_3202");
    await expect(title(page, "Personal T1 · 2025")).toBeVisible();
    await setFailures(page, { "engagements.update": "server_error" });
    await choose(page, "Access", "Guest link");
    await choose(page, "Assigned to", "Daniel K.");
    const save = page.getByRole("button", { name: "Save changes" });
    await save.click();
    await expect(main(page).getByRole("alert")).toBeVisible();
    await expect(
      page.getByRole("combobox", { name: "Assigned to" }),
    ).toContainText("Daniel");
    await setFailures(page);
    await save.click();
    await expect(page.getByText("E-3202 updated")).toBeVisible();
    await expect(region(page, "Current status")).toContainText(/Daniel/);
    await expect(save).toBeDisabled();
  });

  test("completed work is read only", async ({ page }) => {
    await page.goto("/staff/customers/cus_1042?tab=services");
    await region(page, /^Completed work/)
      .getByRole("link", { name: /T1 · 2023/ })
      .click();
    await expect(page.getByText(/cannot be changed/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Save changes" }),
    ).toHaveCount(0);
  });

  test("a new service is reviewed first, and periods can repeat", async ({
    page,
  }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    await page.getByRole("button", { name: "New service" }).click();
    const review = dialog(page).getByRole("button", { name: "Review" });
    await choose(page, "Tax year", "2023");
    await expect(dialog(page)).toContainText(
      "already has E-3106 for this, and it is completed",
    );
    await expect(review).toBeDisabled();

    await choose(page, "Service", "GST/HST");
    const start = dialog(page).getByLabel("Period start");
    const end = dialog(page).getByLabel("Period end");
    await start.fill("2026-07-01");
    await end.fill("2026-09-30");
    await expect(dialog(page)).toContainText("already has E-3225");
    await start.fill("2026-10-01");
    await end.fill("2026-12-31");
    await review.click();
    await expect(dialog(page)).toContainText("Oct 1, 2026 to Dec 31, 2026");
    await dialog(page).getByRole("button", { name: "Change details" }).click();
    await expect(start).toHaveValue("2026-10-01");
    await review.click();
    await dialog(page)
      .getByRole("button", { name: "Create engagement" })
      .click();
    await expect(title(page, /^GST\/HST/)).toBeVisible();
    await page.getByRole("link", { name: "Back to Customer 360" }).click();
    await expect(region(page, /^Open work 3/)).toBeVisible();
  });
});

test.describe("access modes and roles", () => {
  for (const [number, name, access] of [
    [1042, "Selam Bekele", "Staff-assisted"],
    [1040, "Liya Abdi", "Guest link"],
    [1035, "Aman Girma", "Portal"],
  ])
    test(`${access} customers use the same page`, async ({ page }) => {
      await openCustomer(page, number, name);
      await expect(region(page, "Customer details")).toContainText(
        `Access${access}`,
      );
      await expect(page.getByRole("tab")).toHaveCount(6);
      await region(page, "Next step")
        .getByRole("link", { name: "Open case" })
        .click();
      await expect(
        page.getByRole("heading", { name: "Case details" }),
      ).toBeVisible();
    });

  test("a role without permission is told so", async ({ page }, info) => {
    await openCustomer(page, 1042, "Selam Bekele");
    if (info.project.name !== "desktop")
      await page.getByRole("button", { name: "Open navigation" }).click();
    await page.getByRole("button", { name: "Help & shortcuts" }).click();
    await choose(
      page,
      "Preview another role (demonstration)",
      "Document reviewer",
    );
    await expect(page.getByText(/^Demo: showing/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(quick(page, "Call")).toHaveCount(0);
    await expect(quick(page, "File request")).toBeVisible();
    await tab(page, "Billing").click();
    await expect(main(page).getByText(/cannot see billing/)).toBeVisible();
    await expect(main(page)).not.toContainText("INV-");
    await tab(page, "Overview").click();
    await region(page, "Next step")
      .getByRole("link", { name: "Open case" })
      .click();
    await expect(
      page.getByRole("combobox", { name: "Assigned to" }),
    ).toBeDisabled();
  });
});

test.describe("links between records", () => {
  test("a link is not permission, and a company opens as a preview", async ({
    page,
  }) => {
    await page.goto("/staff/customers/cus_1042?tab=relationships");
    await expect(region(page, "Family")).toContainText("Link only");
    const company = region(page, "Companies").getByRole("button");
    await company.click();
    await expect(dialog(page)).toContainText("ORG-018");
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(company).toBeFocused();
    await region(page, "Family").getByRole("link").click();
    await expect(title(page, "Daniel Tola")).toBeVisible();
    await page.goBack();
    await expect(title(page, "Selam Bekele")).toBeVisible();
    await expect(region(page, "Family")).toBeVisible();
  });
});

test.describe("keeping customers apart", () => {
  test("nothing typed for one customer appears for the next", async ({
    page,
  }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    await quick(page, "WhatsApp").click();
    await page.getByLabel("WhatsApp message").fill("Only for Selam");
    await page.getByRole("link", { name: "Next customer" }).click();
    await expect(title(page, "Daniel Tola")).toBeVisible();
    await expect(main(page)).not.toContainText("Only for Selam");
    await expect(dialog(page)).toHaveCount(0);

    await region(page, "Activity")
      .getByRole("button", { name: "Add note" })
      .click();
    await page.getByLabel("Staff note").fill("Only for Daniel");
    await page.getByRole("link", { name: "Previous customer" }).click();
    await expect(title(page, "Selam Bekele")).toBeVisible();
    await expect(page.getByLabel("Staff note")).toHaveCount(0);
    await quick(page, "WhatsApp").click();
    await expect(page.getByLabel("WhatsApp message")).toHaveValue("");
  });

  test("late answers never fill another customer's page", async ({ page }) => {
    await mock(page, { latency: 400 });
    await openCustomer(page, 1042, "Selam Bekele");
    const next = page.getByRole("link", { name: "Next customer" });
    for (const id of ["cus_1041", "cus_1040", "cus_1039"]) {
      await expect(next).toHaveAttribute("href", new RegExp(`${id}$`));
      await next.click();
      // The last record is gone at once, before the new one arrives.
      await expect(title(page, "Selam Bekele")).toHaveCount(0);
    }
    await expect(title(page, "Tesfaye Logistics Ltd.")).toBeVisible();
    await page.waitForTimeout(1200);
    await expect(title(page, "Tesfaye Logistics Ltd.")).toBeVisible();
    for (const other of ["WT-1040", "Liya Abdi", "416-555-0142"])
      await expect(main(page)).not.toContainText(other);
  });

  test("a change saved after leaving stays with its own customer", async ({
    page,
  }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    await region(page, "Activity")
      .getByRole("button", { name: "Add note" })
      .click();
    await page.getByLabel("Staff note").fill("Slow note for Selam");
    await page.evaluate(() => {
      window.__WADOTAX_MOCK__.latency = 600;
    });
    await page.getByRole("button", { name: "Save note" }).click();
    await page.getByRole("link", { name: "Next customer" }).click();
    await expect(title(page, "Daniel Tola")).toBeVisible();
    await expect(page.getByText("Note saved")).toBeVisible();
    await expect(main(page)).not.toContainText("Slow note for Selam");
    await page.goBack();
    await expect(region(page, "Activity")).toContainText("Slow note for Selam");
  });

  test("customer details never reach the browser's storage", async ({
    page,
  }) => {
    await openCustomer(page, 1042, "Selam Bekele");
    await quick(page, "WhatsApp").click();
    await page.getByLabel("WhatsApp message").fill("Private words");
    await page.getByRole("button", { name: "Log message" }).click();
    const stored = await page.evaluate(
      () => JSON.stringify(localStorage) + JSON.stringify(sessionStorage),
    );
    expect(stored).not.toMatch(/Selam|1042|416|Private/);
  });
});
