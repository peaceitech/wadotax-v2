import { expect, expectNoSidewaysScroll, test } from "./fixtures.js";

test.beforeEach(async ({ page }) => {
  await page.goto("/dev/components");
});

test("renders brand styles", async ({ page }) => {
  await expect(
    page.getByRole("heading", { level: 1, name: "Component showcase" }),
  ).toBeVisible();
  await expectNoSidewaysScroll(page);

  const primary = page.getByRole("button", { name: "Primary action" });
  await expect(primary).toHaveCSS("background-color", "rgb(255, 204, 0)");
  await expect(primary).toHaveCSS("color", "rgb(12, 27, 56)");
  await expect(primary).toHaveCSS("font-family", /Lexend Variable/);

  for (const logo of await page.getByRole("img", { name: /logo/ }).all()) {
    await expect
      .poll(() => logo.evaluate((image) => image.naturalWidth))
      .toBeGreaterThan(0);
  }
});

test("validates and submits the sample form", async ({ page }) => {
  const submit = page.getByRole("button", { name: "Check form" });
  await submit.click();
  await expect(page.getByText("Enter a name.")).toBeVisible();
  await expect(page.getByText("Select a service.")).toBeVisible();
  await expect(page.getByLabel("Customer name")).toBeFocused();

  await page.getByLabel("Customer name").fill("Fictional Person");
  await page.getByRole("combobox", { name: "Service" }).click();
  await page.getByRole("option", { name: "Corporate T2" }).click();
  await expect(page.getByRole("combobox", { name: "Service" })).toContainText(
    "Corporate T2",
  );
  await page.getByRole("checkbox", { name: "Details confirmed" }).click();
  await submit.click();
  await expect(page.getByText("Form is valid.")).toBeVisible();
});

test("opens and closes overlays by keyboard", async ({ page }) => {
  for (const name of ["Open dialog", "Open sheet"]) {
    const trigger = page.getByRole("button", { name });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(trigger).toBeFocused();
  }
});

test("opens the menu and tooltip", async ({ page }) => {
  await page.getByRole("button", { name: "More actions" }).click();
  await expect(page.getByRole("menuitem", { name: "Assign" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await page.keyboard.press("Tab");
  await expect(page.getByText("Short supporting hint")).toBeVisible();
});

test("shows the table or cards for the screen size", async ({ page }) => {
  const wide = page.viewportSize().width >= 768;
  const table = page.getByRole("table", { name: "Sample cases" });
  const cards = page.getByRole("list", { name: "Sample cases" });
  await expect(table).toBeVisible({ visible: wide });
  await expect(cards).toBeVisible({ visible: !wide });
  if (wide) {
    const hidden = await table.evaluate(
      ({ parentElement: box }) => box.scrollWidth - box.clientWidth,
    );
    expect(hidden).toBeLessThanOrEqual(0);
  }

  const row = (wide ? table.getByRole("row") : cards.getByRole("listitem"))
    .filter({ hasText: "Liya Abdi" })
    .first();
  await expect(row).toContainText("C-1043");
  await expect(row).toContainText("Missing files");
  await expect(row).not.toHaveAttribute("aria-current");
  await row
    .getByRole("button", { name: "Check missing files for Liya Abdi" })
    .click();
  await expect(row).toHaveAttribute("aria-current", "true");

  const view = wide ? table : cards;
  await view.getByRole("button", { name: "Noah Tesfaye", exact: true }).click();
  await expect(row).not.toHaveAttribute("aria-current");
});

test("searches, filters and clears the table", async ({ page }) => {
  const action = page.getByRole("button", {
    name: / for (Selam|Liya|Noah|Aman) /,
  });
  const search = page.getByRole("searchbox", { name: "Search cases" });
  await expect(action).toHaveCount(4);
  await search.fill("c-1045");
  await expect(action).toHaveCount(1);
  await expect(page.getByText("1 case", { exact: true })).toBeVisible();

  await page.getByRole("combobox", { name: "Filter by status" }).click();
  await page.getByRole("option", { name: "Intake" }).click();
  await expect(page.getByText("No matching cases")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(search).toHaveValue("");
  await expect(action).toHaveCount(4);
});

test("previews table loading", async ({ page }) => {
  const refresh = page.getByRole("button", { name: "Preview table loading" });
  await refresh.click();
  await expect(page.getByText("Loading cases")).toBeAttached();
  await expect(refresh).toHaveAttribute("aria-busy", "true");
  await expect(
    page.getByRole("button", { name: /Continue intake/ }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: /Continue intake/ }),
  ).toHaveCount(1);
});

test("keeps focus on a loading button and blocks repeat clicks", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Save changes" }).focus();
  await page.keyboard.press("Enter");
  const saving = page.getByRole("button", { name: "Saving…" });
  await expect(saving).toHaveAttribute("aria-busy", "true");
  await expect(saving).toHaveAttribute("aria-disabled", "true");
  await expect(saving).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Sample saved.")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save changes" }),
  ).toBeFocused();
});

test("moves through underline tabs by keyboard", async ({ page }) => {
  const tab = (name) =>
    page
      .getByRole("tablist", { name: "Case details" })
      .getByRole("tab", { name });
  await tab("Profile").focus();
  await page.keyboard.press("ArrowRight");
  await expect(tab("Documents")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(tab("Documents")).toHaveAttribute("aria-selected", "true");
  await expect(tab("Documents")).toHaveCSS("color", "rgb(12, 27, 56)");
  await expect(page.getByText("Documents content.")).toBeVisible();
  const marker = await tab("Documents").evaluate(
    (element) => getComputedStyle(element, "::after").backgroundColor,
  );
  expect(marker).toBe("rgb(255, 204, 0)");
  await page.keyboard.press("End");
  await expect(tab("Invoices")).toBeFocused();
});

test("stops loading animation for reduced motion", async ({ page }) => {
  const animations = () =>
    page.evaluate(() =>
      ["skeleton", "spinner"].map(
        (slot) =>
          getComputedStyle(document.querySelector(`[data-slot=${slot}]`))
            .animationName,
      ),
    );
  expect(await animations()).toEqual(["skeleton-sheen", "spin"]);
  // A text clip here would make every skeleton invisible.
  await expect(page.locator("[data-slot=skeleton]").first()).toHaveCSS(
    "background-clip",
    "border-box",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animations()).toEqual(["none", "none"]);
});
