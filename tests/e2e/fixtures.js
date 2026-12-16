import { test as base, expect } from "@playwright/test";

// Fails any test whose page logs an error or throws.
export const test = base.extend({
  page: async ({ page }, runTest) => {
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await runTest(page);
    expect(errors, "browser errors").toEqual([]);
  },
});

export async function expectNoSidewaysScroll(page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
}

export { expect };
