import { test, expect, expectNoSidewaysScroll } from "./fixtures";

const touchOnly = (info) => info.project.name !== "desktop";
const guide = (page) => page.getByRole("group", { name: "How it works" });
const steps = (page) => guide(page).locator("button[aria-pressed]");
const stack = (page) => page.getByTestId("stack-target");
const transformOf = (locator) =>
  locator.evaluate((element) => getComputedStyle(element).transform);

test.beforeEach(async ({ page }) => {
  await page.goto("/welcome");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("offers all three ways in, with one yellow action", async ({ page }) => {
  await expect(page).toHaveTitle("Client Centre | WadoTax");
  const actions = ["Talk to our team", "Send documents", "Sign in"].map(
    (name) => page.getByRole("button", { name, exact: true }),
  );
  const colours = [];
  for (const action of actions) {
    await expect(action).toBeInViewport();
    expect((await action.boundingBox()).height).toBeGreaterThanOrEqual(44);
    colours.push(
      await action.evaluate((el) => getComputedStyle(el).backgroundColor),
    );
  }
  expect(colours[0]).toBe("rgb(255, 204, 0)");
  expect(colours.slice(1)).not.toContain(colours[0]);

  const logo = page.getByRole("img", { name: "WadoTax Services" });
  await expect(logo).toHaveAttribute("src", /wadotax-logo\.svg/);
  expect(await logo.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole("button", { name: /play|pause/i })).toHaveCount(
    0,
  );
  await expectNoSidewaysScroll(page);
});

test("both orbits turn without any input", async ({ page }) => {
  for (const name of ["inner", "outer"]) {
    const orbit = page.locator(`[data-orbit="${name}"]`);
    const before = await transformOf(orbit);
    await expect.poll(() => transformOf(orbit)).not.toBe(before);
  }
});

for (const { opener, title, links } of [
  {
    opener: "Talk to our team",
    title: "Talk to our team",
    links: [
      /^tel:/,
      /^https:\/\/wa\.me\//,
      /^https:\/\/www\.google\.com\/maps/,
    ],
  },
  {
    opener: "Send documents",
    title: "Send documents",
    links: [/^https:\/\/wa\.me\//, /^tel:/],
  },
  {
    opener: "Sign in",
    title: "Sign in",
    links: [/^tel:/, /^https:\/\/wa\.me\//],
  },
  {
    opener: "Check status",
    title: "Check status",
    links: [/^https:\/\/wa\.me\//, /^tel:/],
  },
]) {
  test(`${opener} opens its panel and returns focus`, async ({ page }) => {
    const openers = page
      .getByRole("button", { name: opener, exact: true })
      .filter({ visible: true });
    for (const button of await openers.all()) {
      await button.click();
      const dialog = page.getByRole("dialog", { name: title });
      await expect(dialog).toBeVisible();
      const hrefs = await dialog
        .getByRole("link")
        .evaluateAll((all) => all.map((link) => link.getAttribute("href")));
      expect(hrefs).toHaveLength(links.length);
      hrefs.forEach((href, index) => expect(href).toMatch(links[index]));
      await expectNoSidewaysScroll(page);
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(button).toBeFocused();
    }
  });
}

test("the panel close button works", async ({ page }) => {
  await page.getByRole("button", { name: "Send documents" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
});

test("switches between English and French", async ({ page }) => {
  await expect(page.locator("html")).toHaveAttribute("lang", "en-CA");
  await page.getByRole("button", { name: "Passer au français" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr-CA");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Vos impôts,",
  );
  await expectNoSidewaysScroll(page);

  await page.getByRole("button", { name: "Nous joindre" }).click();
  await expect(
    page.getByRole("dialog", { name: "Nous joindre" }),
  ).toContainText("Appeler WadoTax");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Découvrir les étapes" }).click();
  await expect(page.getByTestId("step-detail")).toContainText("Démarrage");
  await expectNoSidewaysScroll(page);

  await page.getByRole("button", { name: "Switch to English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-CA");
  await expect(page.getByTestId("step-detail")).toContainText("Get started");
});

test("remembers the language after a refresh", async ({ page }) => {
  await page.getByRole("button", { name: "Passer au français" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr-CA");
  await expect(
    page.getByRole("button", { name: "Nous joindre" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Switch to English" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en-CA");
  await expect(
    page.getByRole("button", { name: "Talk to our team" }),
  ).toBeVisible();
});

test("ignores an unknown saved language", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("wadotax-locale", "xx"));
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Tax filing,",
  );
});

test("switches language when the browser blocks storage", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Blocked", "SecurityError");
      },
    });
  });
  await page.reload();
  await page.getByRole("button", { name: "Passer au français" }).click();
  await expect(
    page.getByRole("button", { name: "Nous joindre" }),
  ).toBeVisible();
});

test("hover expands the stack and lights the matching layer", async ({
  page,
}, info) => {
  test.skip(touchOnly(info), "Hover needs a mouse");
  await stack(page).hover();
  await expect(steps(page)).toHaveCount(5);
  for (const index of [2, 4, 1]) {
    await steps(page).nth(index).hover();
    await expect(
      page.locator(`[data-layer="${index + 1}"]`).first(),
    ).toHaveAttribute("data-lit", "true");
    await expect(page.locator('[data-layer][data-lit="true"]')).toHaveCount(1);
    await expect(page.getByTestId("step-detail")).toContainText(
      `${index + 1} / 5`,
    );
  }
  await page.mouse.move(200, 150);
  await expect(steps(page)).toHaveCount(0);
});

test("a click keeps the stack open after the mouse leaves", async ({
  page,
}, info) => {
  test.skip(touchOnly(info), "Hover needs a mouse");
  await page
    .getByRole("button", { name: "Explore the filing process" })
    .click();
  await page.mouse.move(200, 150);
  await page.waitForTimeout(400);
  await expect(steps(page)).toHaveCount(5);
  await page.getByRole("button", { name: "Close guide" }).click();
  await expect(steps(page)).toHaveCount(0);
});

test("the grid ripples under the mouse and settles again", async ({
  page,
}, info) => {
  test.skip(touchOnly(info), "The ripple follows a mouse");
  const goldPixels = () =>
    page.locator("main canvas").evaluate((canvas) => {
      const { data } = canvas
        .getContext("2d")
        .getImageData(0, 0, canvas.width, canvas.height);
      let gold = 0;
      for (let i = 0; i < data.length; i += 4)
        if (data[i + 3] > 20 && data[i] > 200 && data[i + 2] < 60) gold += 1;
      return gold;
    });
  expect(await goldPixels()).toBe(0);
  await page.mouse.move(640, 500);
  await page.mouse.move(700, 620, { steps: 8 });
  await expect.poll(goldPixels).toBeGreaterThan(100);
  await page.mouse.move(700, 20);
  await expect.poll(goldPixels).toBe(0);
});

test("tapping opens the stack and selects steps", async ({ page }, info) => {
  test.skip(!touchOnly(info), "Touch projects only");
  await stack(page).tap();
  await expect(steps(page)).toHaveCount(5);
  await steps(page).nth(3).tap();
  await expect(steps(page).nth(3)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("step-detail")).toContainText("4 / 5");
  await expectNoSidewaysScroll(page);
  await page.getByRole("button", { name: "Close guide" }).tap();
  await expect(steps(page)).toHaveCount(0);
});

test("the guide works with the keyboard alone", async ({ page }) => {
  const toggle = page.getByRole("button", {
    name: "Explore the filing process",
  });
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(steps(page).first()).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("step-detail")).toContainText("2 / 5");
  await page.getByRole("button", { name: "Next" }).press("Enter");
  await expect(page.getByTestId("step-detail")).toContainText("3 / 5");
  await page.keyboard.press("Escape");
  await expect(steps(page)).toHaveCount(0);
  await expect(toggle).toBeFocused();
});

test("the step description stays below the stack", async ({ page }) => {
  await page
    .getByRole("button", { name: "Explore the filing process" })
    .click();
  await page.waitForTimeout(900);
  const layers = await page
    .locator("[data-layer]")
    .evaluateAll((all) =>
      Math.max(...all.map((layer) => layer.getBoundingClientRect().bottom)),
    );
  const detail = await page
    .getByTestId("step-detail")
    .evaluate((element) => element.getBoundingClientRect().top);
  expect(detail - layers).toBeGreaterThanOrEqual(8);
});

test.describe("with reduced motion", () => {
  test.use({ contextOptions: { reducedMotion: "reduce" } });

  test("nothing moves, and the guide still works", async ({ page }, info) => {
    const running = await page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((animation) => animation.playState === "running").length,
    );
    expect(running).toBe(0);
    if (!touchOnly(info)) {
      await stack(page).hover();
      await page.waitForTimeout(400);
      await expect(steps(page)).toHaveCount(0);
    }
    await stack(page).click();
    await expect(steps(page)).toHaveCount(5);
  });
});
