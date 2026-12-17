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
  // The layout needs a frame to settle after the window changes size.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(0);
}

export { expect };

// Text in the main area whose contrast with its own background is under 4.5:1.
// Runs in the browser. A canvas turns any CSS colour into red, green and blue.
export function findWeakText() {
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
    if (
      !text ||
      !element.checkVisibility() ||
      element.closest("[disabled], svg")
    )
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

// Slows down or fails chosen mock operations. See src/mocks/provider.js.
export const mock = (page, settings) =>
  page.addInitScript((value) => {
    window.__WADOTAX_MOCK__ = value;
  }, settings);
export const setFailures = (page, failures) =>
  page.evaluate((value) => {
    (window.__WADOTAX_MOCK__ ??= {}).failures = value;
  }, failures);
