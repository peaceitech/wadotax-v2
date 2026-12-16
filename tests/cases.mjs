import test from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  seed,
  checklist,
  status,
  questions,
  modes,
} from "../src/components/demo.mjs";
test("incoming files cannot bypass intake", () =>
  assert.equal(status(seed()[0]), "Intake"));
test("returning customer with temporary identifier gets a change question", () =>
  assert.ok(questions(seed()[0]).some(([k]) => k === "changed")));
test("self-employment and vehicle checklist", () =>
  assert.equal(
    checklist({ ...blank(), self: "Yes", vehicle: "Yes" }).length,
    4,
  ));
test("ready case uses same workflow for all routes", () =>
  modes.forEach((mode) =>
    assert.equal(status({ ...seed()[7], mode }), "Ready"),
  ));
test("uncertainty needs follow-up", () =>
  assert.equal(status({ ...seed()[1], gst: "Unsure" }), "Follow-up"));
test("missing and received differ", () => {
  assert.equal(status(seed()[2]), "Missing files");
  assert.equal(status(seed()[3]), "Review");
});
