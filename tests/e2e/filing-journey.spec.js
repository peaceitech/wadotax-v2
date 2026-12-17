import { test, expect } from "./fixtures";

/*
 * One case of a staff-assisted customer, from the phone lookup to Ready to
 * file, in one tab. Nothing is sent to the CRA.
 */
const main = (page) => page.getByRole("main");
const dialog = (page) => page.getByRole("dialog");
const region = (page, name) => main(page).getByRole("region", { name });
const link = (page, name) =>
  main(page).getByRole("link", { name, exact: typeof name === "string" });
const button = (page, name) =>
  main(page).getByRole("button", { name, exact: typeof name === "string" });
const checks = (page) => region(page, "Preparation checks");

async function choose(page, label, option) {
  await dialog(page).getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option }).click();
}

// Answers each open question: details are still correct, otherwise No or the
// first choice.
async function answerStep(page) {
  for (let round = 0; round < 14; round += 1) {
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
    const group = main(page).locator(`#${key}`);
    const usual = group.getByRole("radio", {
      name: /still correct/.test(await group.textContent()) ? "Yes" : "No",
      exact: true,
    });
    const choice = (await usual.count())
      ? usual
      : group.locator(":is([type=radio], [type=checkbox])").first();
    await choice.check({ force: true });
  }
}

// Paper is received, then scanned, then verified: three separate steps.
async function receivePaper(page) {
  await button(page, "Receive documents").click();
  await dialog(page).getByLabel("Pages").fill("2");
  await dialog(page).getByRole("button", { name: "Record receipt" }).click();
  await expect(dialog(page)).toHaveCount(0);
  const files = region(page, /^Files/);
  const waiting = files.getByRole("listitem").filter({
    hasText: "Awaiting scan",
  });
  await expect(waiting).toHaveCount(1);
  await waiting.getByRole("link").first().click();
  await main(page).getByLabel("Pages scanned").fill("2");
  await button(page, "Attach sample scan").click();
  await expect(button(page, "Verify document")).toBeDisabled();
  await main(page).getByRole("checkbox").check();
  await button(page, "Verify document").click();
  await expect(waiting).toHaveCount(0);
}

test("one staff-assisted case goes from a call to Ready to file", async ({
  page,
}) => {
  test.slow();
  await page.goto("/staff/dashboard");
  await link(page, "Start service").click();
  await main(page)
    .getByRole("searchbox", { name: "Find a customer" })
    .fill("416-555-0142");
  await expect(main(page).getByText("1 of 1")).toBeVisible();
  await button(page, /Selam Bekele/).click();
  await dialog(page).getByRole("radio", { name: "Personal T1" }).check();
  await choose(page, "Tax year", "2026");
  await dialog(page).getByRole("button", { name: "Review service" }).click();
  await dialog(page).getByRole("button", { name: "Create service" }).click();
  await link(page, "Start intake").click();
  await expect(main(page).getByText(/^Step 1 of 5$/)).toBeVisible();
  const id = page.url().match(/eng_\d+/)[0];
  const at = (path = "") => new RegExp(`/${id}${path}$`);

  // Intake.
  const review = button(page, "Review intake");
  for (let step = 0; step < 4; step += 1) {
    await answerStep(page);
    if (await review.isVisible()) break;
    await button(page, /^Continue/).click();
  }
  await review.click();
  await main(page).getByRole("checkbox").check();
  await button(page, "Submit for review").click();
  await expect(main(page)).toContainText("does not authorize a tax filing");
  // Never the figures from before the submission.
  await expect(main(page)).toContainText("1 missing document");
  await expect(main(page)).not.toContainText("Start intake");
  await link(page, "Open case").click();
  await expect(page).toHaveURL(at());

  // Documents.
  await link(page, "Open folder").click();
  await expect(page).toHaveURL(at());
  // The case page has a list of documents too, so wait for the folder itself.
  await expect(region(page, /^Released copies/)).toBeVisible();
  const documents = region(page, /^Documents/);
  await expect(documents).toContainText(/\d+ of \d+ reviewed/);
  const [, total] = (await documents.textContent()).match(
    /\d+ of (\d+) reviewed/,
  );
  for (let count = 1; count <= Number(total); count += 1) {
    await receivePaper(page);
    await expect(documents).toContainText(`${count} of ${total} reviewed`);
  }
  await link(page, /Open case|^Case/)
    .first()
    .click();

  // Preparation, by one person.
  await region(page, "Preparation").getByRole("link").first().click();
  await expect(page).toHaveURL(at("/preparation"));
  await button(page, "Start preparation").click();
  const send = button(page, "Send to review");
  await expect(send).toBeDisabled();
  const [, checksTotal] = (await checks(page).textContent()).match(
    /0 of (\d+) confirmed/,
  );
  for (let count = 0; count < Number(checksTotal); count += 1) {
    await button(page, "View evidence").click();
    const attach = button(page, "Attach sample working file");
    if (await attach.isVisible()) await attach.click();
    await button(page, /^Confirm/).click();
    await expect(checks(page)).toContainText(
      new RegExp(`${count + 1} of \\d+ confirmed`),
    );
  }
  await send.click();
  await dialog(page).getByRole("button", { name: "Send to review" }).click();

  // Review, by another person. Nobody approves their own work.
  await expect(button(page, "Approve")).toHaveCount(0);
  await button(page, /^Continue as .+ \(demo\)$/).click();
  await button(page, "Approve").click();
  await dialog(page).getByRole("checkbox").click();
  await dialog(page).getByRole("button", { name: "Approve revision" }).click();
  await expect(region(page, "Customer authorization")).toContainText(
    "approved revision 1",
  );
  await button(page, /^End demo as/).click();

  // Selam signs this revision on paper. Staff cannot approve for her.
  await expect(button(page, "Record approval")).toHaveCount(0);
  await link(page, "Request signature").click();
  await expect(page).toHaveURL(at("/signature"));
  await button(page, "Paper at the office").click();
  await button(page, "Prepare paper").click();
  await button(page, "Record signed paper").click();
  await dialog(page).getByLabel("Signed pages").fill("2");
  await dialog(page).getByRole("button", { name: "Record paper" }).click();
  await expect(dialog(page)).toHaveCount(0);

  // Receiving the paper is not enough. Someone checks it first.
  await link(page, "Back to preparation").click();
  await expect(region(page, "Customer authorization")).toContainText(
    "Check the evidence",
  );
  await expect(region(page, "Ready to file")).toHaveCount(0);
  await link(page, "Check signature").click();
  await button(page, "Check evidence").click();
  await dialog(page).getByRole("checkbox").click();
  await dialog(page).getByRole("button", { name: "Verify signature" }).click();
  await expect(main(page)).toContainText("The signature matches revision 1");
  await link(page, "Back to preparation").click();
  await expect(region(page, "Ready to file")).toContainText(
    "No return was submitted to the CRA",
  );

  // The same case of the same customer, ready and not filed.
  await link(page, /^Case E-/).click();
  await expect(page).toHaveURL(at());
  await expect(region(page, "Current status")).toContainText("Ready to file");
  await link(page, "Selam Bekele").click();
  await expect(page).toHaveURL(/cus_1042/);
  await expect(link(page, /Personal T1 · 2026/).first()).toBeVisible();
});
