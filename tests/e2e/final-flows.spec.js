// Signing, released copies and questions, from staff to customer and back.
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
const inDialog = (page, name) => dialog(page).getByRole("button", { name });
const portal = (section) =>
  `/dev/customer?view=portal&customer=cus_1023${section ? `&section=${section}` : ""}`;
const SIGNATURE = "/staff/engagements/eng_3220/signature";
const T2_SIGNATURE = "/staff/engagements/eng_3216/signature";
const FOLDER = "/staff/documents/folders/eng_3220";

// Follows a link inside the page, so that the fictional records stay.
async function visit(page, path) {
  await page.evaluate((href) => window.next.router.push(href), path);
  await expect(page).toHaveURL((url) => url.pathname + url.search === path);
}
async function choose(page, scope, label, option) {
  await scope.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option }).click();
}
// Screens of a long visit, on paper and in the dark.
async function look(page, name) {
  await expectNoSidewaysScroll(page);
  expect(await page.evaluate(findWeakText), name).toEqual([]);
  if (process.env.SHOTS)
    await page.screenshot({
      path: `${process.env.SHOTS}/${test.info().project.name}-${name}.png`,
      fullPage: true,
    });
}
const prepareApproved = async (page) => {
  await page.goto(portal());
  await page
    .getByRole("group", { name: "Sample situations" })
    .getByRole("button", { name: "Approve Fatima’s T1" })
    .click();
  await expect(main(page).getByText("Next action")).toBeVisible();
};

test("a customer signs in the portal, and receives the released copy", async ({
  page,
}) => {
  test.slow();
  await prepareApproved(page);
  await visit(page, SIGNATURE);
  await expect(button(page, "Request signature")).toBeVisible();
  await look(page, "signature-ask");
  await button(page, "Request signature").click();
  await expect(main(page)).toContainText("Waiting for a signature");

  await visit(page, portal());
  await main(page).getByRole("link", { name: "Review document" }).click();
  await expect(
    main(page).getByRole("heading", { level: 1, name: "Your authorization" }),
  ).toBeVisible();
  await look(page, "sign");
  // By keyboard, with one failure. The retry signs once.
  await expect(button(page, "Continue to sign")).toBeDisabled();
  await main(page).getByRole("checkbox").focus();
  await page.keyboard.press("Space");
  await button(page, "Continue to sign").focus();
  await page.keyboard.press("Enter");
  await setFailures(page, { "customer.access.sign": "unavailable" });
  await inDialog(page, "Sign sample").click();
  await expect(dialog(page).getByRole("alert")).toBeVisible();
  await setFailures(page, {});
  await inDialog(page, "Sign sample").click();
  await expect(main(page)).toContainText("We have your signature");

  // It is evidence, and not yet an authorization.
  await visit(page, SIGNATURE);
  await button(page, "Check evidence").click();
  await dialog(page).getByRole("checkbox").check();
  await inDialog(page, "Verify signature").click();
  await expect(main(page)).toContainText("ready to file");
  await look(page, "signature-verified");

  await visit(page, portal("documents"));
  await expect(main(page)).toContainText("Nothing is ready to download");
  await visit(page, FOLDER);
  await button(page, "Release a copy").click();
  await dialog(page)
    .getByRole("checkbox", { name: /Signed T183/ })
    .check();
  await expect(dialog(page)).not.toContainText(/certificate/i);
  await dialog(page)
    .getByRole("checkbox", { name: /I checked/ })
    .check();
  await inDialog(page, "Approve release").click();
  await expect(dialog(page)).toHaveCount(0);
  await look(page, "released");

  await visit(page, portal("documents"));
  await button(page, /^Signed T183/).click();
  await expect(dialog(page)).toContainText("Fictional document");
  await page.keyboard.press("Escape");
  await look(page, "portal-copies");
  await visit(page, FOLDER);
  const released = main(page).getByRole("region", { name: /^Released copies/ });
  await expect(released).toContainText("Opened");
  await released.getByRole("button", { name: /^Withdraw/ }).click();
  await expect(released).toContainText("Withdrawn");
  await visit(page, portal("documents"));
  await expect(button(page, /^Signed T183/)).toHaveCount(0);
});

test("a director signs by invitation, and changed details end a request", async ({
  page,
}) => {
  test.slow();
  await page.goto(T2_SIGNATURE);
  await expect(main(page)).toContainText("Nathan Girma");
  await button(page, "Request signature").click();
  await button(page, "Open as the customer").click();
  await expect(page).toHaveURL(/\/sign$/);
  await expect(main(page)).toContainText("Miller Home Care Inc.");
  await look(page, "invitation");
  await button(page, "Sign on paper instead").click();
  await expect(main(page)).toContainText("prepare the paper");
  await button(page, "I do not want to sign").click();
  await inDialog(page, "Decline").click();
  await expect(main(page)).toContainText("You declined");

  // The team offers paper, and records what the director signed.
  await visit(page, T2_SIGNATURE);
  await expect(main(page)).toContainText("declined");
  await button(page, "Paper at the office").click();
  await button(page, "Prepare paper").click();
  await button(page, "Record signed paper").click();
  await dialog(page).getByLabel("Signed pages").fill("3");
  await inDialog(page, "Record paper").click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(button(page, "Check evidence")).toBeEnabled();
  await look(page, "paper-evidence");

  // Fatima's number changed after she was asked.
  await prepareApprovedHere(page);
  await visit(page, SIGNATURE);
  await button(page, "Request signature").click();
  await expect(main(page)).toContainText("Waiting for a signature");
  await visit(page, portal());
  await page.getByRole("button", { name: "Change Fatima’s phone" }).click();
  await expect(
    main(page).getByRole("link", { name: "Review document" }),
  ).toHaveCount(0);
  await visit(page, SIGNATURE);
  await expect(main(page)).toContainText("contact details changed");
});
async function prepareApprovedHere(page) {
  await visit(page, portal());
  await page.getByRole("button", { name: "Approve Fatima’s T1" }).click();
  await expect(
    page.getByRole("link", { name: "Open the signature page" }),
  ).toBeVisible();
}

test("a letter is recorded once, checked, answered and closed", async ({
  page,
}) => {
  test.slow();
  await page.goto(portal("more"));
  await main(page)
    .getByRole("link", { name: /^Questions and CRA/ })
    .click();
  await button(page, "New question").click();
  await choose(page, dialog(page), "What is it about?", "CRA letter");
  await dialog(page).getByLabel("Subject").fill("A letter about my return");
  await dialog(page).getByLabel("Your question").fill("What should I do?");
  await dialog(page).getByLabel("Reply date on the letter").fill("2027-01-20");
  await dialog(page).getByRole("checkbox").check();
  await setFailures(page, { "customer.access.createTicket": "unavailable" });
  await inDialog(page, "Send question").click();
  await expect(dialog(page).getByRole("alert")).toBeVisible();
  await setFailures(page, {});
  await inDialog(page, "Send question").click();
  await expect(dialog(page)).toHaveCount(0);
  const line = main(page).getByRole("link", { name: /^A letter about/ });
  await expect(line).toHaveCount(1);
  await look(page, "questions");

  await visit(page, "/staff/customers/cus_1023?tab=services");
  const ticket = main(page).getByRole("link", { name: /^A letter about/ });
  await expect(ticket).toContainText("Check deadline");
  await ticket.click();
  await expect(main(page)).toContainText("Date from the customer");
  await look(page, "ticket");
  await choose(page, main(page), "Outcome", "Answered");
  await expect(button(page, "Close request")).toBeDisabled();
  await button(page, "Check deadline").click();
  await expect(dialog(page).getByLabel("Deadline on the notice")).toHaveValue(
    "",
  );
  await dialog(page).getByLabel("Tax year or period").fill("2025");
  await dialog(page).getByLabel("Deadline on the notice").fill("2027-01-15");
  await dialog(page).getByRole("checkbox").check();
  await inDialog(page, "Save deadline").click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(button(page, "Correct deadline")).toBeVisible();

  await button(page, "Internal note").click();
  await main(page).getByLabel("Internal note").fill("Office words only.");
  // Another change on the page keeps the note, and keeps it private.
  await choose(page, main(page), "Priority", "Normal");
  await button(page, "Save").click();
  await expect(main(page)).toContainText("No longer urgent");
  await expect(main(page).getByLabel("Internal note")).toHaveValue(
    "Office words only.",
  );
  await button(page, "Add note").click();
  await expect(
    main(page).getByRole("list", { name: "Conversation" }),
  ).toContainText("Office words only.");
  await main(page).getByLabel("Reply to customer").fill("We will answer it.");
  await button(page, "Record reply").click();
  await expect(main(page)).toContainText("Demo, not sent");

  await visit(page, portal("questions"));
  await main(page)
    .getByRole("link", { name: /^A letter about/ })
    .click();
  await expect(main(page)).toContainText("We will answer it.");
  await expect(main(page)).toContainText("January 15, 2027");
  await expect(main(page)).not.toContainText("Office words");
  await look(page, "question");
});

test("the new pages read well in the dark", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() =>
    localStorage.setItem("wadotax-customer-theme", "dark"),
  );
  await prepareApproved(page);
  await visit(page, SIGNATURE);
  await button(page, "Request signature").click();
  await expect(main(page)).toContainText("Waiting for a signature");
  await visit(page, portal());
  await main(page).getByRole("link", { name: "Review document" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(button(page, "Continue to sign")).toBeVisible();
  await look(page, "dark-sign");
  await visit(page, portal("questions"));
  await expect(main(page)).toContainText("No questions yet");
  await look(page, "dark-questions");
});
