// Display settings read from the browser are never trusted.
import test from "node:test";
import assert from "node:assert/strict";
import {
  defaultPreferences,
  moveItem,
  parsePreferences,
} from "../src/lib/preferences.js";

const parse = (value) => parsePreferences(JSON.stringify(value));

test("missing or damaged settings fall back to the defaults", () => {
  for (const text of [null, "", "{", "[]", "null", '"dark"', "7"])
    assert.deepEqual(parsePreferences(text), defaultPreferences, text);
});

test("one bad setting does not lose the others", () => {
  const { theme, pageSize } = parse({ theme: "dark", pageSize: 5000 });
  assert.equal(theme, "dark");
  assert.equal(pageSize, 7);
});

test("a layout must hold every card and section once", () => {
  const { layout } = defaultPreferences;
  const reversed = { ...layout, metrics: [...layout.metrics].reverse() };
  assert.deepEqual(parse({ layout: reversed }).layout, reversed);
  for (const sections of [
    ["summary", "charts"],
    ["summary", "charts", "charts"],
    ["summary", "charts", "unknown"],
  ])
    assert.deepEqual(parse({ layout: { ...layout, sections } }).layout, layout);
});

test("unknown fields are dropped, so nothing else can be kept here", () =>
  assert.ok(!("customer" in parse({ customer: "Someone" }))));

test("an item moves to its new position", () => {
  assert.deepEqual(moveItem(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
  assert.deepEqual(moveItem(["a", "b", "c"], 2, 0), ["c", "a", "b"]);
});
