import { test, expect, expectNoSidewaysScroll, findWeakText } from "./fixtures";

const main = (page) => page.getByRole("main");
const dialog = (page) => page.getByRole("dialog");
const title = (page, name) => page.getByRole("heading", { level: 1, name });
const button = (page, name) => main(page).getByRole("button", { name });
const region = (page, name) => main(page).getByRole("region", { name });
const card = (page, name) =>
  main(page)
    .getByRole("navigation", { name: "Document lists" })
    .getByRole("link", { name });

async function choose(scope, page, label, option) {
  await scope.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option }).click();
}
async function pickCase(scope, reference) {
  await scope.getByRole("searchbox", { name: "Find a case" }).fill(reference);
  await scope
    .getByRole("list", { name: "Cases" })
    .getByRole("button", { name: new RegExp(reference) })
    .click();
}
async function previewRole(page, role) {
  const menu = page.getByRole("button", { name: "Open navigation" });
  if (await menu.isVisible()) await menu.click();
  await page.getByRole("button", { name: "Help & shortcuts" }).click();
  await choose(page, page, "Preview another role (demonstration)", role);
  await expect(page.getByText(/^Demo: showing/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
}

test.describe("document workflow", () => {
  test("a reviewer logs a paper copy from the missing list", async ({
    page,
  }) => {
    await page.goto("/staff/documents/missing");
    await previewRole(page, "Document reviewer");
    await button(page, "Receive Investment slips for E-3202").click();
    await expect(dialog(page)).toContainText("Selam Bekele");
    await dialog(page).getByLabel("Pages").fill("3");
    await dialog(page).getByRole("button", { name: "Record receipt" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(region(page, /^Outstanding/)).toContainText("27");

    await main(page)
      .getByRole("searchbox", { name: "Search missing items or customers" })
      .fill("E-3202");
    await expect(main(page)).toContainText("Nothing found");
  });

  test("a paper copy needs every page before its review", async ({ page }) => {
    await page.goto("/staff/documents/folders/eng_3202");
    await button(page, "Receive documents").click();
    await dialog(page).getByLabel("Pages").fill("3");
    await dialog(page).getByRole("button", { name: "Record receipt" }).click();
    const files = region(page, /^Files/);
    await expect(files).toContainText("Awaiting scan");
    await files.getByRole("link", { name: /^Investment slips/ }).click();

    await expect(title(page, "Scan paper copy")).toBeVisible();
    await expect(main(page)).toContainText("No scan attached");
    await main(page).getByLabel("Pages scanned").fill("2");
    await button(page, "Attach sample scan").click();
    await expect(main(page).getByRole("alert").first()).toBeVisible();
    await main(page).getByLabel("Pages scanned").fill("3");
    await button(page, "Attach sample scan").click();

    await expect(title(page, "Review document")).toBeVisible();
    await expect(button(page, "Verify document")).toBeDisabled();
    await main(page).getByRole("checkbox").check();
    await button(page, "Verify document").click();
    await expect(title(page, "Selam Bekele")).toBeVisible();
    await expect(region(page, /^Documents/)).toContainText("1 of 2 reviewed");
    await expect(region(page, /^Files/)).toContainText("Verified");
  });

  test("an unknown sender is matched by a person, then reviewed", async ({
    page,
  }) => {
    await page.goto("/staff/documents?view=unmatched");
    await main(page).getByRole("link", { name: "Match IMG_4821.jpg" }).click();
    await expect(main(page)).toContainText("Not linked to a customer");
    await expect(button(page, "Link to case")).toBeDisabled();
    await pickCase(main(page), "E-3202");
    await choose(main(page), page, "Document type", /^Investment slips/);
    await main(page).getByRole("checkbox").check();
    await button(page, "Link to case").click();
    await expect(title(page, "Review document")).toBeVisible();
    await expect(region(page, "Document details")).toContainText("WT-1042");
    // A wrong match can be undone, and both changes stay in the history.
    await button(page, "Wrong case").click();
    await expect(title(page, "Match document")).toBeVisible();
    await expect(
      region(page, "Document history").getByRole("listitem"),
    ).toHaveCount(3);
    await main(page).getByRole("link", { name: "Back to documents" }).click();
    await expect(card(page, /^Unmatched/)).toContainText("2");
  });

  test("a held file has no preview and can only be rejected", async ({
    page,
  }) => {
    await page.goto("/staff/documents?view=on_hold");
    await main(page)
      .getByRole("link", { name: /^Inspect/ })
      .click();
    await expect(main(page)).toContainText("Preview blocked");
    await expect(button(page, "Zoom in")).toHaveCount(0);
    await expect(button(page, "Verify document")).toHaveCount(0);
    await expect(button(page, "Link to case")).toHaveCount(0);
    await button(page, "Reject").click();
    await button(page, "Confirm rejection").click();
    await expect(title(page, "Rejected document")).toBeVisible();
  });

  test("a rejected file is missing again and is requested", async ({
    page,
  }) => {
    await page.goto("/staff/documents?view=needs_review");
    await main(page)
      .getByRole("searchbox", { name: "Search documents" })
      .fill("E-3202");
    await expect(main(page).getByText("1 file", { exact: true })).toBeVisible();
    await main(page)
      .getByRole("link", { name: /^Review / })
      .click();
    await button(page, "Reject").click();
    await expect(button(page, "Confirm rejection")).toBeDisabled();
    await choose(main(page), page, "Reason", /period/i);
    await button(page, "Confirm rejection").click();
    await expect(title(page, "Rejected document")).toBeVisible();
    await main(page).getByRole("link", { name: "Back to documents" }).click();
    await expect(card(page, /^Missing items/)).toContainText("29");
    await card(page, /^Missing items/).click();

    const row = main(page)
      .getByRole("listitem")
      .filter({ hasText: "T4 employment slips" })
      .filter({ hasText: "E-3202" });
    await expect(row).toContainText("Replacement");
    await row.getByRole("button", { name: /^Request/ }).click();
    await expect(dialog(page)).toContainText("Message preview");
    await expect(
      dialog(page).getByRole("checkbox", { name: "Investment slips" }),
    ).not.toBeChecked();
    await dialog(page).getByRole("button", { name: "Log request" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(row).toContainText("Requested");
    await expect(row.getByRole("button", { name: /^Request/ })).toHaveText(
      "Remind",
    );
  });

  test("an arrival without a known sender waits in Unmatched", async ({
    page,
  }) => {
    await page.goto("/staff/documents");
    await expect(card(page, /^Unmatched/)).toContainText("2");
    await button(page, "Receive documents").click();
    await dialog(page)
      .getByRole("radio", { name: "WhatsApp" })
      .check({ force: true });
    await dialog(page).getByRole("checkbox").check();
    await dialog(page)
      .getByRole("button", { name: "Simulate arrival" })
      .click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(card(page, /^Unmatched/)).toContainText("3");
  });
});

test.describe("permissions and isolation", () => {
  test("reception sees the lists and cannot receive or open files", async ({
    page,
  }) => {
    await page.goto("/staff/documents");
    await expect(button(page, "Receive documents")).toBeVisible();
    await previewRole(page, "Reception");
    await expect(button(page, "Receive documents")).toHaveCount(0);
    await expect(main(page)).toContainText("need a document reviewer");
    await expect(
      main(page).getByText("Reviewers only").filter({ visible: true }).first(),
    ).toBeVisible();
    await expect(
      main(page).getByRole("link", { name: /^(Review|Match|Inspect|View) / }),
    ).toHaveCount(0);
  });

  test("a restricted customer cannot be asked for files", async ({ page }) => {
    await page.goto("/staff/documents/folders/eng_3201");
    await button(page, "Request files").click();
    await expect(dialog(page)).toContainText(/restricted/i);
    await expect(
      dialog(page).getByRole("button", { name: "Log request" }),
    ).toHaveCount(0);
    await page.goto("/staff/documents/missing");
    await expect(
      button(page, "Contact restricted for E-3201").first(),
    ).toBeDisabled();
  });

  test("each year and service of a customer has its own folder", async ({
    page,
  }) => {
    await page.goto("/staff/documents/folders");
    await main(page)
      .getByRole("searchbox", { name: "Find a customer or case" })
      .fill("WT-1042");
    const folders = main(page)
      .getByRole("list", { name: "Folders" })
      .getByRole("link");
    await expect
      .poll(async () => {
        const texts = await folders.allTextContents();
        return (
          texts.length > 1 && texts.every((text) => text.includes("Selam"))
        );
      })
      .toBe(true);
    await folders.filter({ hasText: "E-3202" }).click();
    await expect(region(page, /^Files/).getByRole("listitem")).toHaveCount(1);
  });

  for (const [view, item] of [
    ["upload", "GST/HST account summary"],
    ["portal-upload", "General ledger"],
  ])
    test(`a customer sends only the requested files (${view})`, async ({
      page,
    }) => {
      await page.goto(`/dev/intake?view=${view}`);
      const list = region(page, "Requested documents");
      await button(page, `Add a sample ZIP for ${item}`).click();
      await expect(list.getByRole("status")).toContainText("not supported");
      await button(page, `Add a sample PDF for ${item}`).click();
      await expect(list.getByRole("status")).toContainText(`${item} received`);
      await expect(button(page, `Add a sample PDF for ${item}`)).toHaveCount(0);
      await expect(main(page)).not.toContainText(/Liya|Tesfaye|E-32/);
    });
});

test.describe("finding documents", () => {
  test("counts match the lists", async ({ page }) => {
    await page.goto("/staff/documents");
    for (const name of [/^Needs review/, /^Unmatched/, /^Verified/]) {
      const entry = card(page, name);
      await expect(entry.locator("strong")).toHaveText(/\d/);
      const count = await entry.locator("strong").textContent();
      await entry.click();
      await expect(entry).toHaveAttribute("aria-current", "true");
      await expect(
        main(page).getByText(new RegExp(`^${count} files?$`)),
      ).toBeVisible();
    }
  });

  test("Back keeps the filters and the layout", async ({ page }, info) => {
    await page.goto("/staff/documents");
    const search = main(page).getByRole("searchbox", {
      name: "Search documents",
    });
    await search.fill("Selam");
    await choose(main(page), page, "Source", "WhatsApp");
    if (info.project.name !== "mobile") await button(page, "Grid").click();
    await main(page)
      .getByRole("link", { name: /^Review / })
      .first()
      .click();
    await expect(title(page, "Review document")).toBeVisible();
    await main(page).getByRole("link", { name: "Back to documents" }).click();
    await expect(search).toHaveValue("Selam");
    await expect(
      main(page).getByRole("combobox", { name: "Source" }),
    ).toContainText("WhatsApp");
    if (info.project.name !== "mobile")
      await expect(button(page, "Grid")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
  });

  test("a wrong address is explained", async ({ page }) => {
    await page.goto("/staff/documents/doc_0");
    await expect(main(page)).toContainText("Document not found");
    await page.goto("/staff/documents/folders/eng_0");
    await expect(main(page)).toContainText("Folder not found");
  });
});

test("every screen fits, and its text is readable in both themes", async ({
  page,
}, info) => {
  test.slow();
  if (info.project.name === "mobile")
    await page.setViewportSize({ width: 360, height: 740 });
  for (const [path, ready] of [
    ["", "Documents"],
    ["?view=on_hold", "On hold"],
    ["/folders", "Customer folders"],
    ["/folders/eng_3203", "Liya Abdi"],
    ["/missing", "Missing items"],
    ["/requests", "Requests"],
    ["/activity", "Document activity"],
    ["/doc_7001", "Review document"],
  ]) {
    await page.goto(`/staff/documents${path}`);
    await expect(title(page, ready)).toBeVisible();
    await expect(main(page).getByText(/^Loading/)).toHaveCount(0);
    await expectNoSidewaysScroll(page);
    await expect.poll(() => page.evaluate(findWeakText)).toEqual([]);
    await page.getByRole("button", { name: /^Use (dark|light) theme/ }).click();
    await expect.poll(() => page.evaluate(findWeakText)).toEqual([]);
  }
});
