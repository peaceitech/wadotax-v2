import { test, expect, expectNoSidewaysScroll } from "./fixtures";

const STORAGE_KEY = "wadotax-staff-preferences";
const isDesktop = (info) => info.project.name === "desktop";

const main = (page) => page.getByRole("main");
const header = (page) => page.getByRole("banner");
const panel = (page) => page.getByRole("dialog");
const metricCards = (page) => page.locator("a[data-metric]");
const queue = (page) =>
  main(page)
    .locator("section")
    .filter({ has: page.getByLabel("Search work queue") });
// One per work item, whether it is a table row or a card.
const actions = (page) =>
  queue(page)
    .getByRole("button", { name: / for .+, / })
    .filter({ visible: true });
const total = (page) =>
  queue(page)
    .getByRole("status", { name: /^\d+ items$/ })
    .textContent()
    .then(Number);

async function openDashboard(page) {
  await page.goto("/staff/dashboard");
  await expect(metricCards(page)).toHaveCount(4);
  await expect(actions(page).first()).toBeVisible();
}

async function choose(page, label, option) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

async function openProfile(page) {
  await page.getByRole("button", { name: "Profile settings, " }).click();
  await expect(panel(page).getByLabel("Display name")).toBeVisible();
}

const readPreferences = (page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key)), STORAGE_KEY);

test.describe("shell", () => {
  test("opens the dashboard from /staff and fits the screen", async ({
    page,
  }) => {
    await page.goto("/staff");
    await expect(page).toHaveURL(/\/staff\/dashboard$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Dashboard" }),
    ).toBeVisible();
    await expect(actions(page).first()).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  test("the sidebar opens, closes and collapses", async ({ page }, info) => {
    test.skip(!isDesktop(info), "The sidebar is a drawer on small screens");
    await openDashboard(page);
    const nav = page.getByRole("navigation", { name: "Staff navigation" });
    const workspace = nav.getByRole("button", { name: "Workspace" });
    const casework = nav.getByRole("button", { name: "Casework" });
    const urgent = nav.getByRole("link", { name: /Urgent cases/ });
    // Links of a closed section cannot be reached or clicked.
    const usable = nav.locator("a:not([inert] *)");

    await expect(workspace).toHaveAttribute("aria-expanded", "true");
    await workspace.click();
    await expect(workspace).toHaveAttribute("aria-expanded", "false");
    await expect(usable).toHaveCount(0);
    await workspace.click();
    await expect(workspace).toHaveAttribute("aria-expanded", "true");

    await casework.click();
    await expect(workspace).toHaveAttribute("aria-expanded", "false");
    await urgent.click();
    await expect(page).toHaveURL(/view=urgent/);
    await expect(urgent).toHaveAttribute("aria-current", "page");

    const rail = page.locator("aside");
    const wide = (await rail.boundingBox()).width;
    await page.getByRole("button", { name: "Collapse sidebar" }).click();
    await expect
      .poll(async () => (await rail.boundingBox()).width)
      .toBeLessThan(wide / 2);
    await expect(usable).toHaveCount(0);
    // Choosing a section while collapsed opens the sidebar at that section.
    await casework.click();
    await expect(urgent).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Collapse sidebar" }),
    ).toBeVisible();
  });

  test("small screens use a drawer", async ({ page }, info) => {
    test.skip(isDesktop(info), "Desktop shows the sidebar");
    await openDashboard(page);
    const opener = page.getByRole("button", { name: "Open navigation" });
    await opener.click();
    await expect(panel(page).getByRole("navigation")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    await expect(opener).toBeFocused();

    await opener.click();
    await panel(page).getByRole("button", { name: "Customers" }).click();
    await panel(page).getByRole("link", { name: "Directory" }).click();
    await expect(page).toHaveURL(/\/staff\/customers$/);
    await expect(panel(page)).toHaveCount(0);
    await expect(
      page.getByRole("heading", { level: 1, name: "Customers" }),
    ).toBeVisible();
    await expectNoSidewaysScroll(page);
  });

  test("Ctrl+K finds a customer by ID and Escape closes it", async ({
    page,
  }) => {
    await openDashboard(page);
    await page.keyboard.press("Control+k");
    const search = panel(page).getByLabel("Find a customer");
    await expect(search).toBeVisible();
    await search.fill("wt-1039");
    await expect(panel(page).getByText("Matches · 1")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);

    await page.getByRole("button", { name: "Find customer or ID" }).click();
    await search.fill("nobody at all");
    await expect(panel(page).getByText("No matching customers")).toBeVisible();
    await search.fill("WT-1039");
    await panel(page)
      .getByRole("button", { name: /Tesfaye Logistics/ })
      .click();
    await expect(
      panel(page).getByRole("heading", { name: "Customer", exact: true }),
    ).toBeVisible();
    await expect(panel(page).getByText("Corporation")).toBeVisible();
  });

  test("alerts list what the indicator counts", async ({ page }) => {
    await openDashboard(page);
    const bell = header(page).getByRole("button", { name: /Priority alerts/ });
    const count = Number((await bell.getAttribute("aria-label")).match(/\d+/));
    await bell.click();
    await expect(
      panel(page)
        .getByRole("list", { name: "Priority alerts" })
        .getByRole("listitem"),
    ).toHaveCount(count);
  });
});

test.describe("statistics", () => {
  // Follows every statistic in `links` and compares it with the list it opens.
  async function reconcile(page, links, getCount) {
    const found = [];
    for (const link of await links.all())
      found.push({
        href: await link.getAttribute("href"),
        count: await getCount(link),
      });
    for (const { href, count } of found) {
      await page.locator(`main a[href="${href}"]`).first().click();
      await expect(page).toHaveURL((url) => url.href.endsWith(href));
      await expect(
        queue(page).getByRole("status", { name: `${count} items` }),
      ).toBeVisible();
      await page.goBack();
      await expect(metricCards(page)).toHaveCount(4);
    }
    return found;
  }
  const sum = (found) => found.reduce((total, { count }) => total + count, 0);

  test("each card opens its own list with the same count", async ({ page }) => {
    await openDashboard(page);
    const found = await reconcile(page, metricCards(page), (card) =>
      card.locator("strong").textContent().then(Number),
    );
    expect(found).toHaveLength(4);
  });

  test("service and access counts add up to all open work", async ({
    page,
  }) => {
    await openDashboard(page);
    const all = await total(page);
    const count = (link) => link.locator("b").textContent().then(Number);
    const services = await reconcile(
      page,
      page.getByRole("region", { name: "Work by service type" }).locator("a"),
      count,
    );
    const access = await reconcile(
      page,
      page.getByRole("region", { name: "Service access" }).locator("a"),
      count,
    );
    expect(sum(services)).toBe(all);
    expect(sum(access)).toBe(all);
  });

  test("menu counts match their lists", async ({ page }, info) => {
    test.skip(!isDesktop(info), "The same menu is used in the drawer");
    await openDashboard(page);
    const nav = page.getByRole("navigation", { name: "Staff navigation" });
    for (const [group, name] of [
      ["Workspace", "My tasks"],
      ["Workspace", "Due today"],
      ["Customers", "Inquiries"],
      ["Customers", "Follow-ups"],
      ["Casework", "Engagements"],
      ["Casework", "File review"],
      ["Casework", "Urgent cases"],
    ]) {
      const button = nav.getByRole("button", { name: group });
      if ((await button.getAttribute("aria-expanded")) === "false")
        await button.click();
      const link = nav.getByRole("link", { name });
      const count = await link.locator("em").textContent();
      await link.click();
      await expect(link).toHaveAttribute("aria-current", "page");
      await expect(
        queue(page).getByRole("status", { name: `${count} items` }),
      ).toBeVisible();
    }
  });

  test("the trend changes period and metric, and works by keyboard", async ({
    page,
  }) => {
    await openDashboard(page);
    const trend = page.getByRole("region", { name: "Trend" });
    const graph = trend.getByRole("slider");
    const card = metricCards(page).first().locator("strong");
    await expect(graph).toHaveAttribute("aria-valuemax", "14");
    for (const days of [7, 30, 14]) {
      const button = trend.getByRole("button", { name: `${days} days` });
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(graph).toHaveAttribute("aria-valuemax", String(days));
    }
    // The newest day is the number on the card.
    await graph.focus();
    await expect(graph).toHaveAttribute(
      "aria-valuetext",
      new RegExp(`^[^:]+: ${await card.textContent()}\\.`),
    );
    await page.keyboard.press("ArrowLeft");
    await expect(graph).toHaveAttribute("aria-valuenow", "13");
    await page.keyboard.press("Home");
    await expect(graph).toHaveAttribute("aria-valuenow", "1");

    await choose(page, "Trend metric", "Urgent cases");
    await expect(graph).toHaveAccessibleName("Urgent cases by day");
  });
});

test.describe("customize", () => {
  const order = (page) =>
    metricCards(page).evaluateAll((cards) =>
      cards.map((card) => card.dataset.metric),
    );
  const customize = (page) =>
    page.getByRole("button", { name: "Customize" }).click();
  const save = (page) =>
    page.getByRole("button", { name: "Save layout" }).click();

  test("buttons and keys reorder, and the layout survives a reload", async ({
    page,
  }) => {
    await openDashboard(page);
    const [first, second, ...rest] = await order(page);
    await customize(page);
    await expect(
      page.getByRole("heading", { name: "Customize dashboard" }),
    ).toBeFocused();
    await page
      .getByRole("button", { name: "Move New inquiries earlier" })
      .click();
    const handle = page.getByRole("button", {
      name: "Move Work queue",
      exact: true,
    });
    await handle.focus();
    await page.keyboard.press("Alt+ArrowUp");
    await expect(
      page.getByText("Work queue moved to position 2 of 3"),
    ).toBeAttached();
    await expect(handle).toBeFocused();
    await save(page);

    const changed = [second, first, ...rest];
    await expect(metricCards(page)).toHaveCount(4);
    expect(await order(page)).toEqual(changed);
    await page.reload();
    await expect(actions(page).first()).toBeVisible();
    expect(await order(page)).toEqual(changed);
    const top = async (name) =>
      (await page.locator(`[data-section="${name}"]`).boundingBox()).y;
    expect(await top("queue")).toBeLessThan(await top("charts"));

    await customize(page);
    await page.getByRole("button", { name: "Reset layout" }).click();
    await save(page);
    await expect(metricCards(page)).toHaveCount(4);
    expect(await order(page)).toEqual([first, second, ...rest]);
  });

  test("charts can be hidden, and cancelling changes nothing", async ({
    page,
  }) => {
    await openDashboard(page);
    const trend = page.getByRole("region", { name: "Trend" });
    await customize(page);
    await page.getByRole("button", { name: "Hide charts" }).click();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(trend).toBeVisible();

    await customize(page);
    await page.getByRole("button", { name: "Hide charts" }).click();
    await save(page);
    await expect(metricCards(page)).toHaveCount(4);
    await expect(trend).toHaveCount(0);
    await page.reload();
    await expect(actions(page).first()).toBeVisible();
    await expect(trend).toHaveCount(0);

    await customize(page);
    await page.getByRole("button", { name: "Show charts" }).click();
    await save(page);
    await expect(trend).toBeVisible();
  });

  test("a card can be dragged by its handle", async ({ page }, info) => {
    await openDashboard(page);
    const before = await order(page);
    await customize(page);
    const names = ["Active engagements", "Files to review"];
    const [from, to] = await Promise.all(
      names.map(async (name) => {
        const handle = page.getByRole("button", {
          name: `Move ${name}`,
          exact: true,
        });
        await handle.scrollIntoViewIfNeeded();
        const box = await handle.boundingBox();
        return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      }),
    );
    const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    if (isDesktop(info)) {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(middle.x, middle.y, { steps: 4 });
      await page.mouse.move(to.x, to.y, { steps: 4 });
      await page.mouse.up();
    } else {
      const touch = await page.context().newCDPSession(page);
      const send = (type, points) =>
        touch.send("Input.dispatchTouchEvent", { type, touchPoints: points });
      await send("touchStart", [from]);
      await send("touchMove", [middle]);
      await send("touchMove", [to]);
      await send("touchEnd", []);
    }
    await save(page);
    await expect(metricCards(page)).toHaveCount(4);
    const [first, second, third, fourth] = before;
    expect(await order(page)).toEqual([second, third, first, fourth]);
  });
});

test.describe("profile", () => {
  test("checks and saves the name, phone and photo", async ({ page }) => {
    await openDashboard(page);
    await openProfile(page);
    const save = panel(page).getByRole("button", { name: "Save changes" });
    await expect(save).toBeDisabled();

    // Email and role are shown, but there is nothing to edit.
    await expect(panel(page).getByText("Account email")).toBeVisible();
    await expect(panel(page).getByRole("textbox")).toHaveCount(2);
    await expect(
      panel(page).getByRole("img", { name: "Cannot be changed here" }),
    ).toHaveCount(2);

    const phone = panel(page).getByLabel("Work phone (optional)");
    await phone.fill("12");
    await save.click();
    await expect(phone).toHaveAttribute("aria-invalid", "true");
    await phone.fill("416-555-0123");
    await panel(page).getByLabel("Display name").fill("Maya Sample");

    const file = panel(page).locator('input[type="file"]');
    await file.setInputFiles({
      name: "notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not a picture"),
    });
    await expect(panel(page).getByRole("alert")).toContainText("2 MB");
    const png = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 8;
      canvas.getContext("2d").fillRect(0, 0, 8, 8);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await file.setInputFiles({
      name: "photo.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
    await expect(
      panel(page).getByRole("button", { name: "Remove photo" }),
    ).toBeVisible();
    await expect(panel(page).getByRole("alert")).toHaveCount(0);

    await save.click();
    await expect(panel(page)).toHaveCount(0);
    await expect(page.getByText("Profile settings saved")).toBeVisible();
    const identity = page.getByRole("button", {
      name: "Profile settings, Maya Sample",
    });
    await expect(identity).toBeVisible();
    await expect(identity.locator("img")).toHaveAttribute("src", /^data:image/);
    // Nothing about the person is kept in the browser.
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(
      /Maya|416|data:image/,
    );
  });

  test("saves appearance, list length and the indicator", async ({ page }) => {
    await openDashboard(page);
    await expect(actions(page)).toHaveCount(7);
    await openProfile(page);
    await panel(page).getByRole("tab", { name: "Preferences" }).click();
    await panel(page).getByText("Dark", { exact: true }).click();
    await choose(page, "Work items per page", "10");
    await panel(page).getByRole("switch").click();
    await panel(page).getByRole("button", { name: "Save changes" }).click();

    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(actions(page)).toHaveCount(10);
    await expect(
      header(page).getByRole("button", {
        name: "Priority alerts",
        exact: true,
      }),
    ).toBeVisible();
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await expect(actions(page)).toHaveCount(10);
  });
});

test.describe("theme", () => {
  test("dark mode is ready before the page is drawn and stays in the staff area", async ({
    page,
  }) => {
    await openDashboard(page);
    await page.getByRole("button", { name: "Use dark theme" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);

    // Records the theme at the moment that the body first appears.
    await page.addInitScript(() => {
      new MutationObserver((_, observer) => {
        if (!document.querySelector("main")) return;
        window.firstTheme = document.documentElement.className;
        observer.disconnect();
      }).observe(document, { childList: true, subtree: true });
    });
    await page.reload();
    await expect(actions(page).first()).toBeVisible();
    expect(await page.evaluate(() => window.firstTheme)).toContain("dark");
    await expectNoSidewaysScroll(page);

    for (const path of ["/welcome", "/"]) {
      await page.goto(path);
      await expect(page.locator("html")).not.toHaveClass(/dark/);
    }
  });

  test("text stays readable in both themes", async ({ page }) => {
    await openDashboard(page);
    for (const theme of ["light", "dark"]) {
      if (theme === "dark")
        await page.getByRole("button", { name: "Use dark theme" }).click();
      await expect
        .poll(() => page.evaluate(findWeakText), `${theme} text under 4.5:1`)
        .toEqual([]);
    }
  });
});

// Text in the main area whose contrast with its own background is under 4.5:1.
// Runs in the browser. A canvas turns any CSS colour into red, green and blue.
function findWeakText() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const paint = (colours) => {
    context.clearRect(0, 0, 1, 1);
    for (const colour of colours) {
      context.fillStyle = colour;
      context.fillRect(0, 0, 1, 1);
    }
    return [...context.getImageData(0, 0, 1, 1).data];
  };
  const luminance = ([red, green, blue]) => {
    const [r, g, b] = [red, green, blue].map((channel) => {
      const value = channel / 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const weak = new Set();
  const walker = document.createTreeWalker(
    document.querySelector("main"),
    NodeFilter.SHOW_TEXT,
  );
  while (walker.nextNode()) {
    const text = walker.currentNode.textContent.trim();
    const element = walker.currentNode.parentElement;
    if (!text || !element.checkVisibility() || element.closest("[disabled]"))
      continue;
    const layers = [];
    for (let node = element; node; node = node.parentElement)
      layers.unshift(getComputedStyle(node).backgroundColor);
    const back = luminance(paint(["white", ...layers]));
    const ink = luminance(
      paint(["white", ...layers, getComputedStyle(element).color]),
    );
    const ratio = (Math.max(back, ink) + 0.05) / (Math.min(back, ink) + 0.05);
    if (ratio < 4.5) weak.add(`${text.slice(0, 30)} ${ratio.toFixed(2)}`);
  }
  return [...weak];
}

test.describe("work queue", () => {
  test.beforeEach(async ({ page }) => openDashboard(page));

  test("starts with urgent work", async ({ page }) => {
    await expect(
      queue(page)
        .getByText(/^Urgent$/)
        .filter({ visible: true })
        .first(),
    ).toBeVisible();
    const urgent = await metricCards(page)
      .and(page.locator('[data-metric="urgent"]'))
      .locator("strong")
      .textContent();
    await page.locator('a[data-metric="urgent"]').click();
    await expect(page).toHaveURL(/view=urgent/);
    await expect(actions(page)).toHaveCount(Number(urgent));
    const names = await actions(page).evaluateAll((all) =>
      all.map((button) => button.getAttribute("aria-label")),
    );
    await page.goBack();
    await expect(actions(page)).toHaveCount(7);
    const top = await actions(page).evaluateAll((all) =>
      all.map((button) => button.getAttribute("aria-label")),
    );
    for (const name of names) expect(top).toContain(name);
  });

  test("searches by permanent ID and clears an empty result", async ({
    page,
  }) => {
    const search = page.getByLabel("Search work queue");
    const all = await total(page);
    await search.fill("WT-1039");
    await expect(actions(page).first()).toHaveAccessibleName(/Tesfaye/);
    await expect.poll(() => total(page)).toBeLessThan(all);
    for (const action of await actions(page).all())
      await expect(action).toHaveAccessibleName(/Tesfaye Logistics/);

    await search.fill("nothing like this");
    await expect(page.getByText("No work matches this view")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await expect.poll(() => total(page)).toBe(all);
    await expect(search).toHaveValue("");
  });

  test("tabs and filters narrow the list", async ({ page }) => {
    const tabs = queue(page).getByRole("group", { name: "Show" });
    for (const name of ["My tasks", "Due today", "All work"]) {
      const tab = tabs.getByRole("button", { name });
      const count = Number(await tab.locator("small").textContent());
      await tab.click();
      await expect(tab).toHaveAttribute("aria-pressed", "true");
      await expect.poll(() => total(page)).toBe(count);
    }

    const all = await total(page);
    const opener = queue(page).getByRole("button", { name: "Filters" });
    await opener.click();
    await choose(page, "Service", "GST/HST");
    await choose(page, "Access", "Portal");
    await panel(page).getByRole("button", { name: "Apply filters" }).click();
    await expect(panel(page)).toHaveCount(0);
    await expect.poll(() => total(page)).toBeLessThan(all);
    for (const action of await actions(page).all())
      await expect(action).toHaveAccessibleName(/GST\/HST$/);
    await expect(opener).toContainText("2");

    await opener.click();
    await panel(page).getByRole("button", { name: "Reset filters" }).click();
    await expect.poll(() => total(page)).toBe(all);
  });

  test("pages cover every item once", async ({ page }) => {
    const all = await total(page);
    const next = page.getByRole("button", { name: "Next page" });
    const previous = page.getByRole("button", { name: "Previous page" });
    await expect(previous).toBeDisabled();
    let seen = 0;
    for (let first = 1; ; first += 7) {
      await expect(
        queue(page).getByText(new RegExp(`^${first}–\\d+ of ${all} items$`)),
      ).toBeVisible();
      seen += await actions(page).count();
      if (first + 7 > all) break;
      await next.click();
    }
    expect(seen).toBe(all);
    await expect(next).toBeDisabled();
    await previous.click();
    await expect(next).toBeEnabled();
  });

  test("columns sort up, down and back to priority", async ({ page }, info) => {
    test.skip(info.project.name === "mobile", "Phones show cards");
    const head = page.getByRole("columnheader", { name: "Customer" });
    const names = () =>
      actions(page).evaluateAll((all) =>
        all.map((button) =>
          button.getAttribute("aria-label").replace(/^.* for |,[^,]*$/g, ""),
        ),
      );
    const byPriority = await names();
    const sorted = (list) => [...list].sort((a, b) => a.localeCompare(b));

    await head.getByRole("button").click();
    await expect(head).toHaveAttribute("aria-sort", "ascending");
    await expect
      .poll(async () => JSON.stringify(await names()))
      .not.toBe(JSON.stringify(byPriority));
    const ascending = await names();
    expect(ascending).toEqual(sorted(ascending));

    await head.getByRole("button").click();
    await expect(head).toHaveAttribute("aria-sort", "descending");
    await expect.poll(async () => (await names())[0]).not.toBe(ascending[0]);
    const descending = await names();
    expect(descending).toEqual(sorted(descending).reverse());

    await head.getByRole("button").click();
    await expect(head).toHaveAttribute("aria-sort", "none");
    await expect.poll(names).toEqual(byPriority);
  });

  test("opens the engagement and returns focus", async ({ page }) => {
    const action = actions(page).first();
    await action.click();
    await expect(
      panel(page).getByRole("heading", { name: "Engagement", exact: true }),
    ).toBeVisible();
    await expect(panel(page).getByText(/^E-\d+$/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel(page)).toHaveCount(0);
    await expect(action).toBeFocused();
  });
});

test.describe("start service", () => {
  const start = (page) =>
    main(page).getByRole("button", { name: "Start service" }).click();

  test("adds a customer once the duplicate is checked", async ({ page }) => {
    await page.goto("/staff/work");
    await expect(actions(page).first()).toBeVisible();
    const before = await total(page);
    await start(page);
    await panel(page).getByRole("button", { name: "Create new" }).click();
    const create = panel(page).getByRole("button", {
      name: "Create customer & engagement",
    });
    await create.click();
    const name = panel(page).getByLabel("Customer name");
    await expect(name).toHaveAttribute("aria-invalid", "true");

    await name.fill("selam  BEKELE");
    await expect(panel(page).getByText(/Possible duplicate/)).toBeVisible();
    await expect(create).toBeDisabled();
    await panel(page).getByRole("checkbox").click();
    await create.click();
    await expect(
      panel(page).getByRole("heading", { name: "Engagement", exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/^E-\d+ created for WT-\d+$/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect.poll(() => total(page)).toBe(before + 1);
    // The queue, menu and cards read the same records, so they move together.
    await page.getByRole("link", { name: "Back to dashboard" }).click();
    await expect(metricCards(page)).toHaveCount(4);
    const cards = metricCards(page).locator("strong");
    const [active, inquiries] = await cards.allTextContents();
    expect(Number(active) + Number(inquiries)).toBe(await total(page));
  });

  test("refuses a second T1 for the same year", async ({ page }) => {
    await openDashboard(page);
    await start(page);
    await panel(page).getByLabel("Find a customer").fill("WT-1041");
    await panel(page)
      .getByRole("button", { name: /Daniel Tola/ })
      .click();
    await choose(page, "Tax year", "2025");
    await panel(page)
      .getByRole("button", { name: "Create engagement" })
      .click();
    await expect(panel(page).getByText(/already has E-\d+/)).toBeVisible();
    await expect(
      panel(page).getByRole("button", { name: "Create engagement" }),
    ).toBeEnabled();
  });

  test("offers T2 to corporations only", async ({ page }) => {
    await openDashboard(page);
    await start(page);
    await panel(page).getByRole("button", { name: "Create new" }).click();
    const service = panel(page).getByRole("combobox", {
      name: "Service",
      exact: true,
    });
    await service.click();
    await expect(
      page.getByRole("option", { name: "Personal T1" }),
    ).toBeVisible();
    await expect(
      page.getByRole("option", { name: "Corporate T2" }),
    ).toHaveCount(0);
    await page.keyboard.press("Escape");
    await choose(page, "Customer type", "Corporation");
    await service.click();
    await expect(
      page.getByRole("option", { name: "Corporate T2" }),
    ).toBeVisible();
    await expect(page.getByRole("option", { name: "Personal T1" })).toHaveCount(
      0,
    );
  });
});

test.describe("states", () => {
  const mock = (page, settings) =>
    page.addInitScript((value) => {
      window.__WADOTAX_MOCK__ = value;
    }, settings);

  test("shows placeholders while loading", async ({ page }) => {
    await mock(page, { latency: 2500 });
    await page.goto("/staff/dashboard");
    await expect(page.getByText("Loading summary")).toBeAttached();
    await expect(page.getByText("Loading work").first()).toBeAttached();
    await expectNoSidewaysScroll(page);
    await expect(metricCards(page)).toHaveCount(4, { timeout: 10_000 });
  });

  test("each part explains its own failure and can retry", async ({ page }) => {
    await mock(page, {
      failures: {
        "dashboard.getSummary": "server_error",
        "dashboard.getTrends": "server_error",
        "engagements.list": "server_error",
      },
    });
    await page.goto("/staff/dashboard");
    const retry = main(page).getByRole("button", { name: "Try again" });
    await expect(retry).toHaveCount(3);
    await page.evaluate(() => delete window.__WADOTAX_MOCK__.failures);
    for (let left = 3; left > 0; left--) {
      await expect(retry).toHaveCount(left);
      await retry.first().click();
    }
    await expect(retry).toHaveCount(0);
    await expect(metricCards(page)).toHaveCount(4);
    await expect(actions(page).first()).toBeVisible();
  });

  test("a failed save keeps what was typed", async ({ page }) => {
    await openDashboard(page);
    await openProfile(page);
    await page.evaluate(() => {
      (window.__WADOTAX_MOCK__ ??= {}).failures = {
        "currentUser.update": "server_error",
      };
    });
    const name = panel(page).getByLabel("Display name");
    await name.fill("Maya Sample");
    const save = panel(page).getByRole("button", { name: "Save changes" });
    await save.click();
    await expect(panel(page).getByRole("alert")).toBeVisible();
    await expect(name).toHaveValue("Maya Sample");
    await page.evaluate(() => delete window.__WADOTAX_MOCK__.failures);
    await save.click();
    await expect(panel(page)).toHaveCount(0);
  });

  test("ignores unknown filters and damaged preferences", async ({ page }) => {
    await page.addInitScript(
      (key) => localStorage.setItem(key, '{"theme":"pink","layout":{}}'),
      STORAGE_KEY,
    );
    await page.goto("/staff/work?view=everything&service=unknown");
    await expect(
      page.getByRole("heading", { level: 1, name: "All work" }),
    ).toBeVisible();
    await expect(actions(page)).toHaveCount(7);
  });
});

test.describe("privacy and access", () => {
  test("the browser keeps display settings only", async ({ page }) => {
    await openDashboard(page);
    await page.getByLabel("Search work queue").fill("Selam");
    await expect(actions(page).first()).toHaveAccessibleName(/Selam/);
    await page.getByRole("button", { name: "Use dark theme" }).click();
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys.filter((key) => key.startsWith("wadotax"))).toEqual([
      STORAGE_KEY,
    ]);
    expect(Object.keys(await readPreferences(page)).sort()).toEqual([
      "layout",
      "pageSize",
      "priorityIndicator",
      "theme",
    ]);
    expect(page.url()).not.toMatch(/selam/i);
  });

  test("stops moving when reduced motion is requested", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openDashboard(page);
    await page.getByRole("button", { name: "Customize" }).click();
    await page
      .getByRole("button", { name: "Move New inquiries earlier" })
      .click();
    const moving = await page.evaluate(() =>
      document
        .getAnimations()
        .filter(
          ({ playState, effect }) =>
            playState === "running" && effect.getComputedTiming().duration > 50,
        )
        .map(({ effect }) => effect.target?.className),
    );
    expect(moving).toEqual([]);
  });

  test("every control has a name, and touch targets are large enough", async ({
    page,
  }, info) => {
    await openDashboard(page);
    const controls = page
      .locator("button, a, input:not([aria-hidden]), [role=slider]")
      .filter({
        visible: true,
      });
    for (const control of await controls.all())
      await expect(control).toHaveAccessibleName(/\S/);
    if (isDesktop(info)) return;
    for (const control of await header(page)
      .getByRole("button")
      .filter({ visible: true })
      .all())
      expect((await control.boundingBox()).height).toBeGreaterThanOrEqual(38);
  });
});
