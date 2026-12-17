import {
  test,
  expect,
  expectNoSidewaysScroll,
  findWeakText,
  mock,
  setFailures,
} from "./fixtures";

const main = (page) => page.getByRole("main");
const title = (page, name) => page.getByRole("heading", { level: 1, name });
const step = (page, name) =>
  main(page).getByRole("heading", { level: 2, name, exact: true });
const question = (page, name) => main(page).getByRole("group", { name });
const button = (page, name) => main(page).getByRole("button", { name });
const link = (page, name) =>
  main(page).getByRole("link", { name, exact: true });
const region = (page, name) => main(page).getByRole("region", { name });
const checklist = (page) => region(page, "Document checklist");
const income = (page, name) => main(page).getByRole("checkbox", { name });

// The inputs are covered by their label, as a customer would press it.
async function answer(page, name, option) {
  await question(page, name)
    .getByRole("radio", { name: option, exact: true })
    .check({ force: true });
}
async function openIntake(page, id) {
  await page.goto(`/staff/engagements/${id}/intake`);
  await expect(title(page, /intake/)).toBeVisible();
  await expect(main(page).getByText(/^Step \d of 5$/)).toBeVisible();
}
// Answers everything on the current step that has no answer yet.
async function fillStep(page) {
  for (let round = 0; round < 12; round += 1) {
    const key = await main(page)
      .locator("fieldset")
      .evaluateAll(
        (fields) =>
          fields.find(
            (field) =>
              ![...field.querySelectorAll("input")].some(
                (input) =>
                  input.checked ||
                  (["text", "date"].includes(input.type) && input.value),
              ),
          )?.id,
      );
    if (!key) return;
    await main(page)
      .locator(`#${key} :is([type=radio], [type=checkbox])`)
      .first()
      .check({ force: true });
  }
}
async function submit(page) {
  await button(page, "Review intake").click();
  await expect(step(page, "Review intake")).toBeVisible();
  await expect(button(page, "Submit for review")).toBeDisabled();
  await main(page).getByRole("checkbox").check();
  await button(page, "Submit for review").dblclick();
  await expect(step(page, "Submitted for review")).toBeVisible();
}
async function startService(page, customer, service, fill) {
  await page.goto("/staff/start");
  await main(page)
    .getByRole("searchbox", { name: "Find a customer" })
    .fill(customer);
  await expect(main(page).getByText("1 of 1")).toBeVisible();
  await page.keyboard.press("Enter");
  const form = page.getByRole("dialog");
  await form.getByRole("radio", { name: service }).check();
  await fill?.(form);
  await form.getByRole("button", { name: "Review service" }).click();
  await form.getByRole("button", { name: "Create service" }).click();
  await link(page, "Start intake").click();
  await expect(step(page, /details$/)).toBeVisible();
}
async function previewRole(page, role) {
  const menu = page.getByRole("button", { name: "Open navigation" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: "Help & shortcuts" }).click();
  await page
    .getByRole("combobox", {
      name: "Preview another role (demonstration)",
      exact: true,
    })
    .click();
  await page.getByRole("option", { name: role, exact: true }).click();
  await expect(page.getByText(/^Demo: showing/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
}

test.describe("a returning customer", () => {
  test("finishes a saved intake, and the case and Customer 360 follow", async ({
    page,
  }) => {
    await page.goto("/staff/customers/cus_1042");
    await link(page, "Resume intake").click();
    await expect(page).toHaveURL(/eng_3202\/intake$/);
    await expect(step(page, "Income sources")).toBeVisible();
    await expect(link(page, "Back to Customer 360")).toBeVisible();

    // The earlier return is a suggestion. It is not an answer.
    await expect(main(page)).toContainText(
      "2024 return: Employment, Investments",
    );

    // Rideshare opens its own questions, and they add documents.
    await expect(question(page, "Did you use a vehicle for work?")).toHaveCount(
      0,
    );
    await income(page, /Rideshare/).check({ force: true });
    await answer(page, "Did you use a vehicle for work?", "Yes");
    await expect(checklist(page)).toContainText("Mileage log");
    await answer(page, "Did you use a vehicle for work?", "No");
    await expect(checklist(page)).not.toContainText("Mileage log");

    // Removing rideshare clears what depended on it.
    await income(page, /Rideshare/).uncheck({ force: true });
    await expect(checklist(page)).not.toContainText("Annual platform summary");
    await income(page, /Rideshare/).check({ force: true });
    await expect(
      question(page, "Did you use a vehicle for work?").getByRole("radio", {
        checked: true,
      }),
    ).toHaveCount(0);

    await answer(page, "Did you use a vehicle for work?", "Yes");
    await answer(page, "Did you have other business expenses?", "I’m not sure");
    await answer(page, "Were you registered for GST/HST?", "No");
    await expect(region(page, "Staff follow-up")).toContainText(
      "Did you have other business expenses?",
    );
    await button(page, "Continue to documents").click();
    await expect(step(page, "Documents")).toBeFocused();
    await expect(main(page)).toContainText("4 still missing");
    await submit(page);
    await expect(main(page)).toContainText(
      "4 missing documents · 1 answer for staff to check",
    );
    await expect(main(page)).toContainText("does not authorize a tax filing");
    await expect(main(page).getByRole("radio")).toHaveCount(0);

    await link(page, "Open case").click();
    await expect(region(page, "Intake")).toContainText(
      "Submitted · 1 uncertain",
    );
    await expect(region(page, /^Documents/)).toContainText("Mileage log");
    await page.goBack();
    await link(page, "Customer 360").click();
    await expect(title(page, "Selam Bekele")).toBeVisible();
    await expect(main(page)).toContainText(
      "Check the answer: Did you have other business expenses?",
    );
    await expect(region(page, "Activity")).toContainText(/intake submitted/i);
  });

  test("keeps the access mode, and adds no second case", async ({ page }) => {
    await startService(page, "WT-1035", "Forms");
    await expect(page).toHaveURL(/eng_3230\/intake$/);
    await expect(title(page, /Form preparation intake/)).toBeVisible();
    await answer(page, "Are your contact details still correct?", "Yes");
    await button(page, "Save & exit").click();
    await expect(page).toHaveURL(/eng_3230$/);
    await expect(link(page, "Resume intake")).toBeVisible();
    await link(page, "Aman Girma").click();
    await expect(region(page, "Open work 2")).toBeVisible();
    await expect(region(page, "Customer details")).toContainText(
      "AccessPortal",
    );
  });

  test("a correction keeps the first submission", async ({ page }) => {
    await page.goto("/staff/engagements/eng_3201");
    await link(page, "View submission").click();
    await button(page, "Correct answers").click();
    await expect(main(page).getByText(/^Step \d of 5$/)).toBeVisible();
    const steps = page.getByRole("navigation", { name: "Intake steps" });
    await steps.getByRole("button").last().click();
    await main(page).getByRole("checkbox").check();
    await button(page, "Submit for review").click();
    await expect(main(page).getByText(/^Version 1 ·/)).toBeVisible();
  });

  test("a finished year stays as it was", async ({ page }) => {
    await page.goto("/staff/engagements/eng_3101");
    await link(page, "View submission").click();
    await expect(title(page, /Personal tax intake T1 · 2024/)).toBeVisible();
    await expect(button(page, "Correct answers")).toHaveCount(0);
    await expect(region(page, "Submitted answers")).toContainText(
      "How did you earn income in 2024?",
    );
  });
});

test.describe("a new customer", () => {
  test("goes from a phone number to a submitted intake", async ({ page }) => {
    await page.goto("/staff/start");
    await button(page, "New customer").click();
    for (const [label, text] of [
      ["First name", "Ada"],
      ["Last name", "Sample"],
      ["Phone", "(416) 555-0172"],
    ])
      await main(page).getByLabel(label, { exact: true }).fill(text);
    await button(page, "Choose service").click();
    const form = page.getByRole("dialog");
    await form.getByRole("radio", { name: "Personal T1" }).check();
    await form.getByRole("button", { name: "Review service" }).click();
    await form
      .getByRole("button", { name: "Create customer & service" })
      .click();
    await link(page, "Start intake").click();

    await expect(step(page, "Personal details")).toBeVisible();
    await expect(main(page)).toContainText("New customer · English");
    // Nothing is assumed about an earlier return.
    await expect(main(page)).not.toContainText("still correct");
    await expect(main(page)).not.toContainText("SIN changed");
    await question(page, "What is your address?")
      .getByRole("textbox")
      .fill("1 Sample Street, Toronto");
    await answer(page, /Did you move to Canada/, "Yes");
    await expect(checklist(page)).toContainText("Arrival records");
    for (const next of ["Continue", "Continue", "Continue to documents"]) {
      await fillStep(page);
      await button(page, next).click();
    }
    await submit(page);
    await link(page, "Customer 360").click();
    await expect(title(page, "Ada Sample")).toBeVisible();
    await expect(region(page, "Customer details")).toContainText(
      "AccessStaff-assisted",
    );
  });

  test("an inquiry opens when its intake starts", async ({ page }) => {
    await openIntake(page, "eng_3206");
    await expect(main(page)).toContainText("IdentityNot verified");
    await answer(page, "Do you need help confirming your identity?", "Yes");
    await button(page, "Save & exit").click();
    await expect(page).toHaveURL(/eng_3206$/);
    await expect(region(page, "Intake")).toContainText("Draft");
    await expect(link(page, "Resume intake")).toBeVisible();
  });
});

test.describe("every service", () => {
  const dates = (start, end) => async (form) => {
    await form.getByLabel("Period start").fill(start);
    await form.getByLabel("Period end").fill(end);
  };
  const services = [
    {
      name: "CRA letter",
      open: (page) => openIntake(page, "eng_3209"),
      ask: ["Does the letter show a response deadline?", "Yes"],
      then: "Which deadline does it show?",
      files: "CRA letter, all pages",
    },
    {
      name: "Forms",
      open: (page) => openIntake(page, "eng_3228"),
      ask: ["Which form is needed?", "Other"],
      then: "What is the form called?",
      files: "Form instructions",
    },
    {
      name: "GST/HST",
      open: (page) =>
        startService(
          page,
          "WT-1040",
          "GST/HST",
          dates("2026-10-01", "2026-12-31"),
        ),
      shows: "Oct 1, 2026",
      ask: ["Which business is reporting?", "Corporation"],
      files: "GST/HST account summary",
    },
    {
      name: "Bookkeeping",
      open: (page) => startService(page, "WT-1040", "Bookkeeping"),
      then: "Which dates should this cover?",
      files: "Bank statements",
    },
    {
      name: "Corporate T2",
      open: (page) =>
        startService(page, "WT-1042", "Corporate T2", async (form) => {
          await form.getByLabel("Fiscal start").fill("2025-04-01");
          await form.getByLabel("Fiscal end").fill("2026-03-31");
        }),
      ask: ["Who is providing the information?", "Bookkeeper"],
      files: "Financial statements",
    },
  ];
  for (const { name, open, shows, ask, then, files } of services)
    test(`${name} asks its own questions and submits`, async ({ page }) => {
      await open(page);
      await expect(checklist(page)).toContainText(files);
      await fillStep(page);
      await button(page, "Continue").click();
      if (shows) await expect(main(page)).toContainText(shows);
      if (ask) await answer(page, ...ask);
      if (then) await expect(question(page, then)).toBeVisible();
      await expectNoSidewaysScroll(page);
      await fillStep(page);
      await button(page, "Continue").click();
      await fillStep(page);
      await button(page, "Continue to documents").click();
      await submit(page);
      await expect(region(page, "Submitted answers")).toContainText(files);
    });
});

test.describe("answers", () => {
  test("a step explains what is missing, and Back keeps it", async ({
    page,
  }) => {
    await openIntake(page, "eng_3202");
    await income(page, /Self-employment/).check({ force: true });
    await button(page, "Continue to documents").click();
    await expect(main(page).getByRole("alert")).toHaveCount(3);
    await expect(
      question(page, "Did you use a vehicle for work?")
        .getByRole("radio")
        .first(),
    ).toBeFocused();
    await button(page, "Back").click();
    await expect(step(page, "Household")).toBeVisible();
    await button(page, "Continue").click();
    await expect(income(page, /Self-employment/)).toBeChecked();
  });

  test("no income and not sure stand alone", async ({ page }) => {
    await openIntake(page, "eng_3202");
    await income(page, /^No income/).check({ force: true });
    await expect(income(page, /^Employment/)).not.toBeChecked();
    // A file that arrived is never dropped by an answer.
    await expect(checklist(page)).toContainText("T4 employment slips");
    await expect(checklist(page)).toContainText("Not needed");
    await expect(checklist(page)).not.toContainText("Investment slips");
    await income(page, /^I’m not sure/).check({ force: true });
    await expect(income(page, /^No income/)).not.toBeChecked();
    await income(page, /^Employment/).check({ force: true });
    await expect(income(page, /^I’m not sure/)).not.toBeChecked();
  });

  test("an open question stops the submission", async ({ page }) => {
    await openIntake(page, "eng_3202");
    await income(page, /Rideshare/).check({ force: true });
    await page
      .getByRole("navigation", { name: "Intake steps" })
      .getByRole("button")
      .last()
      .click();
    await expect(button(page, "Submit for review")).toHaveCount(0);
    await button(page, "Finish income sources").click();
    await expect(step(page, "Income sources")).toBeVisible();
  });

  test("a number like a SIN is refused", async ({ page }) => {
    await openIntake(page, "eng_3202");
    await page
      .getByRole("navigation", { name: "Intake steps" })
      .getByRole("button")
      .first()
      .click();
    await answer(page, "Is your current address still correct?", "No");
    await question(page, "What is your new address?")
      .getByRole("textbox")
      .fill("000 000 000");
    await expect(main(page).getByRole("alert")).toBeVisible();
    await button(page, "Save & exit").click();
    await expect(step(page, "Personal details")).toBeVisible();
  });
});

test.describe("saving", () => {
  test("a failed save keeps the answers and can be repeated", async ({
    page,
  }) => {
    await openIntake(page, "eng_3202");
    await setFailures(page, { "intake.saveDraft": "network_error" });
    await income(page, /Pension/).check({ force: true });
    await expect(main(page).getByRole("alert")).toContainText("connection");
    await expect(
      main(page).getByText("Not saved", { exact: true }),
    ).toBeVisible();
    await button(page, "Save & exit").click();
    await expect(button(page, "Save & exit")).toBeEnabled();
    await expect(page).toHaveURL(/intake$/);
    await expect(income(page, /Pension/)).toBeChecked();
    await setFailures(page);
    await button(page, "Try again").click();
    await expect(main(page).getByText("Draft saved")).toBeVisible();
    await button(page, "Save & exit").click();
    await link(page, "Resume intake").click();
    await expect(income(page, /Pension/)).toBeChecked();
  });

  test("a newer version is loaded, not overwritten", async ({ page }) => {
    await openIntake(page, "eng_3202");
    await setFailures(page, { "intake.saveDraft": "stale_record" });
    await income(page, /Pension/).check({ force: true });
    await expect(main(page).getByRole("alert")).toBeVisible();
    await setFailures(page);
    await button(page, "Try again").click();
    await expect(income(page, /^Pension/)).not.toBeChecked();
    await expect(income(page, /^Employment/)).toBeChecked();
  });

  test("a failed submission keeps everything", async ({ page }) => {
    await openIntake(page, "eng_3202");
    await button(page, "Continue to documents").click();
    await button(page, "Review intake").click();
    await main(page).getByRole("checkbox").check();
    await setFailures(page, { "intake.submit": "network_error" });
    await button(page, "Submit for review").click();
    await expect(main(page).getByRole("alert")).toContainText("connection");
    await setFailures(page);
    await button(page, "Submit for review").click();
    await expect(step(page, "Submitted for review")).toBeVisible();
  });

  test("leaving through a link saves, and cases stay apart", async ({
    page,
  }) => {
    await page.goto("/staff/customers/cus_1042");
    await link(page, "Resume intake").click();
    await income(page, /Rental/).check({ force: true });
    // Left at once, before the draft saves by itself.
    await link(page, "Back to Customer 360").click();
    await expect(title(page, "Selam Bekele")).toBeVisible();
    await page.keyboard.press("Control+k");
    await page.getByRole("dialog").getByRole("searchbox").fill("WT-1032");
    await page.keyboard.press("Enter");
    await expect(title(page, /Eden/)).toBeVisible();
    await link(page, "Start intake").click();
    await expect(step(page, "Contact details")).toBeVisible();
    await expect(main(page)).not.toContainText("Rental");
    await expect(main(page).getByRole("radio", { checked: true })).toHaveCount(
      0,
    );
    await page.goBack();
    await page.goBack();
    await link(page, "Resume intake").click();
    await expect(income(page, /Rental/)).toBeChecked();
  });
});

test.describe("permissions", () => {
  test("a restricted customer can still be helped", async ({ page }) => {
    await page.goto("/staff/engagements/eng_3201/intake");
    await expect(step(page, "Submitted for review")).toBeVisible();
    await expect(main(page)).toContainText("Contact restricted");
  });

  test("a reviewer reads an intake and cannot change it", async ({ page }) => {
    await page.goto("/staff/engagements/eng_3202");
    await expect(link(page, "Resume intake")).toBeVisible();
    await previewRole(page, "Document reviewer");
    await link(page, "View intake").click();
    await expect(region(page, "Answers so far")).toContainText(
      "Employment, Investments",
    );
    await expect(main(page).getByRole("radio")).toHaveCount(0);
    await expect(button(page, "Save & exit")).toHaveCount(0);
  });

  test("reception can take the answers", async ({ page }) => {
    await page.goto("/staff/engagements/eng_3202");
    await expect(link(page, "Resume intake")).toBeVisible();
    await previewRole(page, "Reception");
    await link(page, "Resume intake").click();
    await income(page, /Pension/).check({ force: true });
    await button(page, "Save & exit").click();
    await expect(link(page, "Resume intake")).toBeVisible();
  });

  test("an unknown case opens nothing", async ({ page }) => {
    await page.goto("/staff/engagements/eng_9999/intake");
    await expect(main(page)).toContainText("Case not found");
  });
});

// The same form behind the limited sessions of customers. Development only.
test.describe("customers", () => {
  test("a guest link opens one intake and can submit it", async ({ page }) => {
    await page.goto("/dev/intake?view=guest");
    await expect(step(page, "Contact details")).toBeVisible();
    // Staff facts stay with staff.
    await expect(main(page)).not.toContainText("Preferred contact");
    for (const next of ["Continue", "Continue", "Continue to documents"]) {
      await fillStep(page);
      await button(page, next).click();
    }
    await submit(page);
    await expect(main(page)).toContainText("by the customer");
    await expect(button(page, "Correct answers")).toHaveCount(0);
  });

  test("a portal customer saves, leaves and continues", async ({ page }) => {
    await page.goto("/dev/intake?view=portal");
    await answer(page, "Are your contact details still correct?", "Yes");
    await button(page, "Save & exit").click();
    await expect(step(page, "Draft saved")).toBeVisible();
    await button(page, "Resume intake").click();
    await expect(
      question(page, "Are your contact details still correct?").getByRole(
        "radio",
        { name: "Yes", exact: true },
      ),
    ).toBeChecked();
  });

  test("an upload link shows files and no questions", async ({ page }) => {
    await page.goto("/dev/intake?view=upload");
    await expect(region(page, "Requested documents")).toContainText(
      "GST/HST account summary",
    );
    await expect(main(page)).toContainText("not available yet");
    await expect(main(page).getByRole("group")).toHaveCount(0);
    await expect(main(page)).not.toContainText("Liya");
    await expect(main(page).getByRole("button")).toHaveCount(0);
  });
});

test.describe("quality", () => {
  test("works by keyboard alone", async ({ page }) => {
    await openIntake(page, "eng_3202");
    await income(page, /^Pension/).focus();
    await page.keyboard.press("Space");
    await expect(income(page, /^Pension/)).toBeChecked();
    await button(page, "Back").focus();
    await page.keyboard.press("Enter");
    await expect(step(page, "Household")).toBeFocused();
    const status = question(page, /marital status on/);
    await status.getByRole("radio", { name: "Single" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(status.getByRole("radio", { name: "Married" })).toBeChecked();
    await expect(
      question(page, "Where did your spouse or partner live?"),
    ).toBeVisible();
  });

  test("text is readable in both themes, and 360 px is enough", async ({
    page,
  }) => {
    await openIntake(page, "eng_3202");
    await income(page, /Rideshare/).check({ force: true });
    await button(page, "Continue to documents").click();
    await expect(main(page).getByRole("alert").first()).toBeVisible();
    for (const theme of ["Use dark theme", "Use light theme"]) {
      await expect.poll(() => page.evaluate(findWeakText)).toEqual([]);
      await page.getByRole("button", { name: theme }).click();
    }
    await page.setViewportSize({ width: 360, height: 740 });
    const steps = page.getByRole("navigation", { name: "Intake steps" });
    for (const index of [0, 1, 2, 3, 4]) {
      await steps.getByRole("button").nth(index).click();
      await expect(main(page)).toContainText(`Step ${index + 1} of 5`);
      await expectNoSidewaysScroll(page);
    }
  });

  test("controls have names and large touch targets", async ({
    page,
  }, info) => {
    await openIntake(page, "eng_3202");
    await income(page, /Rideshare/).check({ force: true });
    const steps = page.getByRole("navigation", { name: "Intake steps" });
    for (const index of [0, 2, 3, 4]) {
      await steps.getByRole("button").nth(index).click();
      await expect(main(page)).toContainText(`Step ${index + 1} of 5`);
      const controls = main(page)
        .locator("button, a, input")
        .filter({ visible: true });
      for (const control of await controls.all()) {
        await expect(control).toHaveAccessibleName(/\S/);
        if (info.project.name === "desktop") continue;
        const { height } = await control.boundingBox();
        expect(
          height,
          await control.evaluate((item) => item.outerHTML),
        ).toBeGreaterThanOrEqual(38);
      }
    }
  });

  test("nothing moves when reduced motion is requested", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openIntake(page, "eng_3202");
    await income(page, /Rideshare/).check({ force: true });
    const moving = await main(page).evaluate((element) =>
      element
        .getAnimations({ subtree: true })
        .filter(({ effect }) => effect.getComputedTiming().duration > 1)
        .map(({ effect }) => effect.target.className),
    );
    expect(moving).toEqual([]);
  });

  test("no answer reaches the address or the browser's storage", async ({
    page,
  }) => {
    await openIntake(page, "eng_3202");
    await income(page, /Rideshare/).check({ force: true });
    await expect(main(page).getByText("Draft saved")).toBeVisible();
    const stored = await page.evaluate(
      () =>
        location.href +
        JSON.stringify(localStorage) +
        JSON.stringify(sessionStorage),
    );
    expect(stored).not.toMatch(/rideshare|Selam|incomeSources/i);
  });

  test("shows a placeholder while it loads", async ({ page }) => {
    await mock(page, { latency: 1500 });
    await page.goto("/staff/engagements/eng_3202/intake");
    await expect(main(page).getByText("Loading intake")).toBeAttached();
    await expect(step(page, "Income sources")).toBeVisible();
  });
});
