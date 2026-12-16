// Workflow rules, with no services or data involved.
import test from "node:test";
import assert from "node:assert/strict";
import * as codes from "../src/lib/constants.js";
import * as labels from "../src/lib/labels.js";
import { getRequiredDocuments } from "../src/lib/workflow/documents.js";
import {
  getIntakeQuestions,
  getOpenQuestions,
  getVisibleQuestions,
} from "../src/lib/workflow/intake.js";
import { getEngagementStatus } from "../src/lib/workflow/status.js";

const t1 = { service: "personal_t1", taxYear: 2026 };
const keys = (items) => items.map(({ key }) => key);

const complete = {
  identityVerified: true,
  intakeConfirmed: true,
  onHold: false,
  questions: getIntakeQuestions({ service: "bookkeeping", taxYear: 2026 }),
  answers: { period: "2026", scope: "Review", authorityConfirmed: "yes" },
  requirementStatuses: ["accepted", "not_needed"],
};
const statusWith = (changes) =>
  getEngagementStatus({ ...complete, ...changes });

test("incoming files cannot bypass intake", () => {
  const requirementStatuses = ["received"];
  assert.equal(
    statusWith({ identityVerified: false, requirementStatuses }),
    "intake",
  );
  assert.equal(
    statusWith({ intakeConfirmed: false, requirementStatuses }),
    "intake",
  );
});

test("returning customer with temporary identifier gets a change question", () => {
  const ask = (context) => keys(getIntakeQuestions({ ...t1, context }));
  const both = { hasPriorReturn: true, priorSinTemporary: true };
  assert.ok(ask(both).includes("temporarySinChange"));
  assert.ok(!ask({ hasPriorReturn: true }).includes("temporarySinChange"));
  assert.ok(!ask({ priorSinTemporary: true }).includes("temporarySinChange"));
});

test("self-employment and vehicle checklist", () => {
  const count = (answers) => getRequiredDocuments({ ...t1, answers }).length;
  assert.equal(count({}), 2);
  assert.equal(count({ selfEmployed: "yes" }), 3);
  assert.equal(count({ selfEmployed: "yes", vehicleForWork: "yes" }), 4);
  assert.equal(count({ selfEmployed: "no", vehicleForWork: "yes" }), 2);
});

test("uncertainty, a gap or a hold needs follow-up", () => {
  const { answers } = complete;
  assert.equal(
    statusWith({ answers: { ...answers, authorityConfirmed: "unsure" } }),
    "follow_up",
  );
  assert.equal(statusWith({ answers: { ...answers, scope: "" } }), "follow_up");
  assert.equal(statusWith({ onHold: true }), "follow_up");
});

test("missing and received differ, and review comes first", () => {
  assert.equal(
    statusWith({ requirementStatuses: ["accepted", "missing"] }),
    "missing_documents",
  );
  assert.equal(
    statusWith({ requirementStatuses: ["missing", "received"] }),
    "review",
  );
  assert.equal(statusWith({}), "ready");
});

test("hidden questions are neither shown nor counted as open", () => {
  const questions = getIntakeQuestions(t1);
  const answers = { selfEmployed: "no", vehicleForWork: "unsure" };
  assert.ok(
    !keys(getVisibleQuestions(questions, answers)).includes("vehicleForWork"),
  );
  assert.ok(
    !keys(getOpenQuestions(questions, answers)).includes("vehicleForWork"),
  );
});

test("a recorded stage decides the status until it is open", () => {
  for (const stage of ["inquiry", "in_progress", "awaiting_reply"])
    assert.equal(statusWith({ stage, intakeConfirmed: false }), stage);
  assert.equal(statusWith({ stage: "open" }), "ready");
});

test("every code has a label", () => {
  for (const [list, names] of [
    ["accessModes", "accessModeLabels"],
    ["customerTypes", "customerTypeLabels"],
    ["priorities", "priorityLabels"],
    ["workViews", "workViewLabels"],
    ["dueWindows", "dueWindowLabels"],
    ["languages", "languageLabels"],
    ["channels", "channelLabels"],
    ["serviceTypes", "serviceLabels"],
    ["engagementStatuses", "engagementStatusLabels"],
    ["craAuthorizations", "craAuthorizationLabels"],
    ["requirementStatuses", "requirementStatusLabels"],
    ["staffRoles", "staffRoleLabels"],
  ])
    assert.deepEqual(
      Object.keys(labels[names]).sort(),
      [...codes[list]].sort(),
    );
  for (const service of codes.serviceTypes) {
    assert.ok(
      getRequiredDocuments({ service }).every(({ label }) => label),
      service,
    );
    for (const { options = [] } of getIntakeQuestions({
      service,
      taxYear: 2026,
      context: { hasPriorReturn: true, priorSinTemporary: true },
    }))
      for (const option of options)
        assert.ok(labels.answerLabels[option], option);
  }
});
