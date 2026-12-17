import {
  test,
  expect,
  expectNoSidewaysScroll,
  findWeakText,
  setFailures,
} from "./fixtures";

const main = (page) => page.getByRole("main");
const dialog = (page) => page.getByRole("dialog");
const button = (page, name) =>
  main(page).getByRole("button", { name, exact: typeof name === "string" });
const region = (page, name) =>
  main(page).getByRole("region", { name, exact: true });
const thread = (page) => region(page, "Conversation");
const channel = (page, name) =>
  thread(page)
    .getByRole("group", { name: "Channel" })
    .getByRole("button", { name });
const tasks = (page) => main(page).getByRole("list", { name: "Tasks" });
const inbox = (customer, engagement) =>
  `/staff/inbox?customer=${customer}${engagement ? `&case=${engagement}` : ""}`;

// Follows a link inside the page, so that the fictional records stay.
async function visit(page, path) {
  await page.evaluate((href) => window.next.router.push(href), path);
  await expect(page).toHaveURL((url) => url.pathname + url.search === path);
}
async function pickTime(page, index = 0) {
  const time = dialog(page)
    .getByRole("group", { name: "Time in Toronto" })
    .getByRole("button", { disabled: false })
    .nth(index);
  const name = await time.textContent();
  await time.click();
  return name;
}

test("tablet dark theme covers connected work and stays out of customer previews", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "tablet");
  await page.goto(inbox("cus_1041"));
  await page.getByRole("button", { name: "Use dark theme" }).click();
  for (const [path, ready] of [
    [null, thread(page).getByText("Daniel Tola").first()],
    ["/staff/tasks", tasks(page).getByRole("listitem").first()],
    [
      "/staff/appointments",
      region(page, "Schedule")
        .getByRole("list", { name: "Appointments" })
        .or(main(page).getByText("Nothing booked")),
    ],
    [
      "/dev/customer?view=portal&customer=cus_1028",
      region(page, "Next appointment"),
    ],
    [
      "/dev/customer?view=status",
      main(page).getByText(/progress of one service/),
    ],
  ]) {
    if (path) await visit(page, path);
    await expect(ready).toBeVisible();
    if (path?.startsWith("/dev"))
      await expect(page.locator("html")).not.toHaveClass(/dark/);
    else await expect(page.locator("html")).toHaveClass(/dark/);
    await expectNoSidewaysScroll(page);
    await expect
      .poll(() => page.evaluate(findWeakText), path ?? "Inbox")
      .toEqual([]);
  }
});

test.describe("inbox", () => {
  test("searches, filters and keeps unread until it is opened", async ({
    page,
    isMobile,
  }) => {
    await page.goto("/staff/inbox");
    const list = region(page, "Conversations");
    const unread = list.getByRole("button", { name: /^Unread/ });
    await expect(unread).toHaveText("Unread 3");
    await unread.click();
    await expect(list.getByRole("listitem")).toHaveCount(3);
    await list.getByRole("link", { name: /Liya Abdi/ }).click();
    await expect(thread(page)).toContainText("Liya Abdi");
    if (isMobile)
      await page.getByRole("link", { name: "Back to conversations" }).click();
    await expect(unread).toHaveText("Unread 2");
  });

  test("shows one conversation at a time on a phone", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile);
    await page.goto("/staff/inbox");
    await expect(thread(page)).toBeHidden();
    await page.getByRole("link", { name: /Daniel Tola/ }).click();
    await expect(thread(page)).toBeVisible();
    await expect(region(page, "Conversations")).toBeHidden();
    await page.setViewportSize({ width: 360, height: 740 });
    await expectNoSidewaysScroll(page);
    await page.getByRole("link", { name: "Back to conversations" }).click();
    await expect(region(page, "Conversations")).toBeVisible();
  });

  test("never carries a draft to another customer, case or channel", async ({
    page,
  }) => {
    await page.goto(inbox("cus_1041"));
    await channel(page, "Internal note").click();
    const note = page.getByLabel("Private note");
    await note.fill("Only for this case");
    await channel(page, "SMS").click();
    await expect(page.getByLabel("SMS message")).toHaveValue("");
    await channel(page, "Internal note").click();
    await expect(note).toHaveValue("Only for this case");

    await thread(page).getByRole("combobox", { name: "Case" }).click();
    await page.getByRole("option", { name: /E-3226/ }).click();
    await expect(page).toHaveURL(/case=eng_3226/);
    await expect(note).toHaveValue("");

    await visit(page, inbox("cus_1040"));
    await expect(thread(page)).toContainText("Liya Abdi");
    await expect(thread(page)).not.toContainText("Daniel Tola");
    await channel(page, "Internal note").click();
    await expect(note).toHaveValue("");
  });

  test("WhatsApp offers templates a day after the last message", async ({
    page,
  }) => {
    await page.goto(inbox("cus_1034"));
    await channel(page, "WhatsApp").click();
    await expect(page.getByLabel("WhatsApp message")).toHaveCount(0);
    await expect(
      thread(page).getByRole("combobox", { name: "Approved template" }),
    ).toBeVisible();
    await thread(page).getByRole("button", { name: "Log message" }).click();
    await expect(page.getByRole("log")).toContainText("Demo, not sent");
  });

  test("a restricted customer can only get a private note", async ({
    page,
  }) => {
    await page.goto(inbox("cus_1037"));
    await channel(page, "SMS").click();
    await expect(thread(page).getByRole("note")).toContainText(
      "Internal notes stay available",
    );
    await channel(page, "Internal note").click();
    await page.getByLabel("Private note").fill("Waiting for the manager");
    await setFailures(page, { "notes.create": "unavailable" });
    await thread(page).getByRole("button", { name: "Save note" }).click();
    await expect(thread(page).getByRole("alert")).toBeVisible();
    await expect(page.getByLabel("Private note")).toHaveValue(
      "Waiting for the manager",
    );
    await setFailures(page, {});
    await thread(page).getByRole("button", { name: "Save note" }).click();
    await expect(page.getByRole("log")).toContainText(
      "Waiting for the manager",
    );
    await expect(
      page.getByRole("log").getByText("Waiting for the manager"),
    ).toHaveCount(1);
  });
});

test.describe("tasks", () => {
  test("creates, changes, completes and reopens a task", async ({ page }) => {
    await page.goto(inbox("cus_1041", "eng_3226"));
    await thread(page).getByRole("button", { name: "New task" }).click();
    await expect(
      dialog(page).getByRole("combobox", { name: "Related work" }),
    ).toContainText("E-3226");
    await dialog(page)
      .getByLabel("Task", { exact: true })
      .fill("Call the bank");
    await dialog(page).getByRole("button", { name: "Create task" }).click();
    await expect(dialog(page)).toBeHidden();
    // The conversation and the case are still the same.
    await expect(page).toHaveURL(/customer=cus_1041&case=eng_3226/);

    await visit(page, "/staff/tasks");
    const row = tasks(page)
      .getByRole("listitem")
      .filter({ hasText: "Call the bank" });
    await expect(row).toContainText("E-3226");
    await row.getByRole("button", { name: /^Edit/ }).click();
    await dialog(page)
      .getByLabel("Task", { exact: true })
      .fill("Call the bank again");
    await dialog(page).getByRole("button", { name: "Save changes" }).click();
    await expect(row).toContainText("Call the bank again");
    await row.getByRole("button", { name: /^Complete/ }).click();
    await expect(row).toHaveCount(0);
    await button(page, /^Done/).click();
    await row.getByRole("button", { name: /^Reopen/ }).click();
    await button(page, /^Open/).click();
    await expect(row).toContainText("Call the bank again");
  });
});

test.describe("guest links", () => {
  test("staff make a link for one document, and can revoke it", async ({
    page,
  }) => {
    await page.goto("/staff/engagements/eng_3203");
    const links = region(page, "Guest links");
    await links.getByRole("button", { name: "New link" }).click();
    await dialog(page).getByRole("button", { name: "Create link" }).click();
    await expect(dialog(page).getByLabel("Guest link")).toHaveValue(
      /\/guest#[0-9a-f]{48}$/,
    );
    await dialog(page)
      .getByRole("button", { name: "Open as the customer" })
      .click();
    await expect(page).toHaveURL(/\/guest$/); // The secret is gone.
    await expect(main(page)).toContainText("This link accepts one document");
    await expect(main(page)).not.toContainText("Liya");

    await visit(page, "/staff/engagements/eng_3203");
    const revoke = links.getByRole("button", { name: /^Revoke/ });
    await expect(revoke).toHaveCount(3);
    await links
      .getByRole("button", { name: "Revoke link: Sales records" })
      .click();
    await expect(revoke).toHaveCount(2);
    await visit(page, "/dev/customer?view=upload");
    await expect(
      page.getByRole("heading", { name: "This link no longer works" }),
    ).toBeVisible();
  });

  test("an upload link takes one document and refuses a ZIP", async ({
    page,
  }) => {
    await page.goto("/dev/customer?view=upload");
    await button(page, /^Upload a sample/).click();
    await dialog(page).getByRole("combobox", { name: "Sample file" }).click();
    await page.getByRole("option", { name: /zip|not supported/i }).click();
    await dialog(page).getByRole("button", { name: "Submit sample" }).click();
    await expect(dialog(page).getByRole("alert")).toContainText(
      "not supported",
    );
    await dialog(page).getByRole("combobox", { name: "Sample file" }).click();
    await page.getByRole("option", { name: /pdf/i }).click();
    await dialog(page).getByRole("button", { name: "Submit sample" }).click();
    await expect(main(page)).toContainText("We have your document");

    await page.getByRole("link", { name: "Staff inbox" }).click();
    await visit(page, "/staff/tasks");
    await expect(
      tasks(page)
        .getByRole("listitem")
        .filter({ hasText: "Document" })
        .filter({ hasText: "E-3203" }),
    ).toHaveCount(1);
  });

  test("other links show status only, or how to reach us", async ({ page }) => {
    await page.goto("/dev/customer?view=status");
    await expect(main(page)).toContainText("progress of one service");
    await expect(main(page).getByRole("button")).toHaveCount(0);
    await page.goto("/guest#wrong");
    await expect(page).toHaveURL(/\/guest$/);
    await expect(main(page).getByRole("link", { name: /^Call/ })).toBeVisible();
    await page.goto("/portal");
    await expect(
      page.getByRole("heading", { name: "Sign in to continue" }),
    ).toBeVisible();
    await page.setViewportSize({ width: 360, height: 740 });
    await expectNoSidewaysScroll(page);
  });
});

test("the portal opens for registered customers, who continue the intake", async ({
  page,
}) => {
  const portal = "/dev/customer?view=portal&customer=cus_1042";
  await page.goto(portal);
  await expect(main(page)).toContainText("Sign in to continue");
  await visit(page, "/staff/engagements/eng_3202");
  await main(page).getByRole("combobox", { name: "Access" }).click();
  await page.getByRole("option", { name: "Portal" }).click();
  await button(page, "Save changes").click();
  await expect(
    page.getByRole("status").getByText(/saved|updated/i),
  ).toBeVisible();
  await visit(page, portal);
  await main(page)
    .getByRole("link", { name: /^(Continue|Start) intake/ })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("intake");
  await main(page).getByRole("link", { name: "Back to my actions" }).click();
  await expect(page.getByRole("heading", { name: "My actions" })).toBeVisible();
});

test("one customer from a note to a cancelled visit", async ({ page }) => {
  test.slow();
  const meron = inbox("cus_1028", "eng_3215");
  await page.goto(meron);
  await channel(page, "Internal note").click();
  await page.getByLabel("Private note").fill("Sounded worried about fees");
  await thread(page).getByRole("button", { name: "Save note" }).click();
  await expect(page.getByRole("log")).toContainText("Sounded worried");

  // Book, and get one preparation task.
  await thread(page).getByRole("button", { name: "Book appointment" }).click();
  const time = await pickTime(page);
  await dialog(page).getByRole("button", { name: "Book appointment" }).click();
  await expect(dialog(page)).toBeHidden();
  await visit(page, "/staff/tasks");
  const ofMeron = tasks(page)
    .getByRole("listitem")
    .filter({ hasText: "Meron Assefa" });
  await expect(ofMeron).toHaveCount(1);
  await expect(ofMeron).toContainText(`Prepare for office visit · ${time}`);

  // That time is taken for the next booking.
  await visit(page, inbox("cus_1041"));
  await thread(page).getByRole("button", { name: "Book appointment" }).click();
  await expect(
    dialog(page).getByRole("button", { name: new RegExp(`^${time}, `) }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");

  // The customer sees the visit, and nothing that staff wrote.
  await visit(page, "/dev/customer?view=portal&customer=cus_1028");
  await expect(region(page, "Next appointment")).toContainText(time);
  await expect(main(page)).not.toContainText("worried");
  // Tomorrow's visit is more urgent than the files.
  await expect(region(page, "Your next action")).toContainText(
    "Confirm your appointment",
  );
  await region(page, "Also to do")
    .getByRole("button", { name: /^Send sales records/ })
    .click();
  await dialog(page).getByRole("button", { name: "Submit sample" }).click();
  await expect(
    page.getByRole("status").getByText(/Our team will check it/),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Portal customer" })
    .selectOption("cus_1039");
  await expect(main(page)).toContainText("Hello, Tesfaye");
  await expect(main(page)).not.toContainText("Meron");
  await expect(main(page)).not.toContainText(time);

  // One task to review the document. Nobody can just tick it off.
  await visit(page, "/staff/tasks");
  await expect(ofMeron).toHaveCount(2);
  const review = ofMeron.filter({ hasText: "Document" });
  await expect(review).toHaveCount(1);
  await expect(review.getByRole("button", { name: /^Complete/ })).toHaveCount(
    0,
  );

  // Move, then cancel. Only the preparation task ends.
  await visit(page, "/staff/engagements/eng_3215");
  const booked = region(page, "Appointments");
  await booked.getByRole("button", { name: new RegExp(time) }).click();
  await dialog(page)
    .getByRole("button", { name: "Change time or person" })
    .click();
  const next = await pickTime(page, 1); // The first is its own time.
  expect(next).not.toBe(time);
  await dialog(page).getByRole("button", { name: "Save new time" }).click();
  await booked.getByRole("button", { name: new RegExp(next) }).click();
  await dialog(page)
    .getByRole("button", { name: "Cancel appointment" })
    .click();
  await dialog(page)
    .getByRole("button", { name: "Cancel appointment" })
    .click();
  await expect(booked).toContainText("Nothing booked");
  await visit(page, "/staff/tasks");
  await expect(ofMeron).toHaveCount(1);
  await expect(review).toHaveCount(1);
});
