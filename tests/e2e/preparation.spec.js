import { test, expect, expectNoSidewaysScroll, findWeakText } from "./fixtures";

const main = (page) => page.getByRole("main");
const dialog = (page) => page.getByRole("dialog");
const button = (page, name) =>
  main(page).getByRole("button", { name, exact: typeof name === "string" });
const region = (page, name) => main(page).getByRole("region", { name });
const deck = (page) => region(page, "Preparation checks");
const question = (page, text) =>
  expect(deck(page).getByRole("heading", { level: 3 })).toContainText(text);

const open = (page, id) => page.goto(`/staff/engagements/${id}/preparation`);
async function choose(page, label, option) {
  await dialog(page).getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option }).click();
}
async function confirmCheck(page) {
  await button(page, "View evidence").click();
  const confirm = button(page, /^Confirm/);
  await expect(confirm).toBeEnabled();
  await confirm.click();
}

test.describe("preparation and review", () => {
  test("the queue filters, searches and opens a case", async ({ page }) => {
    await page.goto("/staff/preparation");
    const cases = main(page).getByRole("list", { name: "Cases" });
    await expect(cases).toContainText("Fatima Ali");
    await button(page, /^Authorization/).click();
    await expect(cases.getByRole("listitem")).toHaveCount(1);
    await button(page, /^All cases/).click();
    await main(page)
      .getByRole("searchbox", { name: "Search cases" })
      .fill("E-3220");
    await expect(cases.getByRole("listitem")).toHaveCount(1);
    await cases.getByRole("link", { name: /Fatima Ali/ }).click();
    await expect(deck(page)).toContainText("2 of 6 confirmed");
  });

  test("a preparer checks a case, and a colleague approves it", async ({
    page,
  }) => {
    await open(page, "eng_3220");
    await question(page, "every income source");
    // Turning the card decides nothing. Before that, nothing can be decided.
    await expect(button(page, /^Confirm/)).toBeDisabled();
    await button(page, "View evidence").click();
    await expect(deck(page)).toContainText("2 of 6 confirmed");
    await expect(
      deck(page).getByRole("list", { name: "Supporting documents" }),
    ).toContainText("T4 employment slips");

    // A flag needs a reason, and becomes a task.
    await button(page, /^Needs correction/).click();
    await expect(
      dialog(page).getByRole("button", { name: "Save and add a task" }),
    ).toBeDisabled();
    await choose(page, "Reason", "Mismatch in the working file");
    await dialog(page)
      .getByRole("button", { name: "Save and add a task" })
      .click();
    await expect(dialog(page)).toHaveCount(0);

    await question(page, "expense summaries");
    await confirmCheck(page);
    await question(page, "all requested documents");
    await confirmCheck(page);
    await question(page, "ready for independent review");
    await button(page, "View evidence").click();
    await expect(button(page, /^Confirm/)).toBeDisabled();
    await button(page, "Attach sample working file").click();
    await button(page, /^Confirm/).click();
    await expect(deck(page)).toContainText("5 of 6 confirmed");
    await expect(button(page, "Send to review")).toBeDisabled();

    // The flag ends with an explanation.
    await button(page, /^Income sources/).click();
    await button(page, "View evidence").click();
    await button(page, /^Confirm/).click();
    await dialog(page)
      .getByLabel("How was it resolved?")
      .fill("Box 14 corrected");
    await dialog(page).getByRole("button", { name: "Confirm check" }).click();
    await expect(deck(page)).toContainText("6 of 6 confirmed");

    await button(page, "Send to review").click();
    await expect(dialog(page).getByLabel("Reviewer")).toContainText(
      "Daniel K.",
    );
    await dialog(page).getByRole("button", { name: "Send to review" }).click();
    await expect(
      region(page, "Independent review").getByText("Nobody approves"),
    ).toBeVisible();
    await expect(button(page, "Approve")).toHaveCount(0);

    await button(page, "Continue as Daniel K. (demo)").click();
    await button(page, "Approve").click();
    await dialog(page).getByRole("checkbox").click();
    await dialog(page)
      .getByRole("button", { name: "Approve revision" })
      .click();
    await expect(region(page, "Customer authorization")).toContainText(
      "Daniel K. approved revision 1",
    );
    await button(page, "End demo as Daniel K.").click();

    await main(page).getByRole("tab", { name: "Activity" }).click();
    const activity = main(page).getByRole("list", { name: "Activity" });
    await expect(activity).toContainText("Box 14 corrected");
    await expect(activity).toContainText("Mismatch in the working file");
  });

  test("only a checked signature makes a return ready, and files nothing", async ({
    page,
  }) => {
    await open(page, "eng_3216");
    const authorization = region(page, "Customer authorization");
    await expect(authorization).toContainText("needs a signature");
    await expect(button(page, "Record approval")).toHaveCount(0);
    await authorization
      .getByRole("link", { name: "Request signature" })
      .click();
    await button(page, "Request signature").click();
    await button(page, "Open as the customer").click();
    await main(page).getByRole("checkbox").click();
    await button(page, "Continue to sign").click();
    await dialog(page).getByRole("button", { name: "Sign sample" }).click();
    await expect(main(page)).toContainText("We have your signature");

    // Signed is not authorized until someone checks the evidence.
    const back = (path) =>
      page.evaluate((href) => window.next.router.push(href), path);
    await back("/staff/engagements/eng_3216/preparation");
    await expect(authorization).toContainText("Check the evidence");
    await expect(main(page)).toContainText("No verified signature");
    await authorization.getByRole("link", { name: "Check signature" }).click();
    await button(page, "Check evidence").click();
    await dialog(page).getByRole("checkbox").click();
    await dialog(page)
      .getByRole("button", { name: "Verify signature" })
      .click();
    await expect(main(page)).toContainText("The signature matches revision 1");
    await back("/staff/engagements/eng_3216/preparation");
    await expect(region(page, "Ready to file")).toContainText(
      "No return was submitted to the CRA",
    );
    await main(page).getByRole("link", { name: "Case E-3216" }).click();
    const status = region(page, "Current status");
    await expect(status).toContainText("Ready to file");
    await expect(status).toContainText("In progress");
  });

  test("an approved GST/HST return waits for its filing requirement", async ({
    page,
  }) => {
    await open(page, "eng_3225");
    await button(page, "Approve").click();
    await dialog(page).getByRole("checkbox").click();
    await dialog(page)
      .getByRole("button", { name: "Approve revision" })
      .click();
    await expect(
      region(page, "Filing requirement pending review"),
    ).toContainText("stays on hold");
    await expect(main(page)).toContainText("Requirement pending review");
    await expect(button(page, /Record approval|^Request/)).toHaveCount(0);
    await expect(
      main(page).getByRole("link", { name: /signature/i }),
    ).toHaveCount(0);
    await expect(region(page, "Ready to file")).toHaveCount(0);
  });

  test("a reviewer returns work to its preparer", async ({ page }) => {
    await open(page, "eng_3225");
    await button(page, "Return").click();
    await choose(page, "Check to correct", "Sales summary");
    await choose(page, "Reason", "Incorrect period");
    await dialog(page)
      .getByRole("button", { name: "Return for correction" })
      .click();
    await expect(main(page)).toContainText("Revision 2");
    await expect(button(page, /^Sales summary/)).toContainText(
      "Needs correction",
    );
  });

  test("the cards work with the keyboard alone", async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Keyboards");
    await open(page, "eng_3220");
    await question(page, "every income source");
    await deck(page).focus();
    await page.keyboard.press("3");
    await expect(deck(page)).toContainText("2 of 6 confirmed");
    await page.keyboard.press("Space");
    await expect(
      deck(page).getByText("Evidence", { exact: true }),
    ).toBeVisible();
    await page.keyboard.press("3");
    await expect(deck(page)).toContainText("3 of 6 confirmed");
    await question(page, "expense summaries");
    await page.keyboard.press("ArrowLeft");
    await question(page, "every income source");
    await expect(button(page, /^Confirm/)).toBeDisabled();
  });

  test("the pages fit, and their text is readable", async ({ page }) => {
    await page.goto("/staff/preparation");
    await expect(main(page).getByRole("list", { name: "Cases" })).toBeVisible();
    await expectNoSidewaysScroll(page);
    await open(page, "eng_3220");
    await button(page, "View evidence").click();
    await expectNoSidewaysScroll(page);
    await expect.poll(() => page.evaluate(findWeakText)).toEqual([]);
  });
});
