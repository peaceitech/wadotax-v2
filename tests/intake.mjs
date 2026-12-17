// The intake of every service: questions, checklist, drafts and submissions.
import test from "node:test";
import assert from "node:assert/strict";
import {
  accessModes,
  intakeSteps,
  serviceTypes,
} from "../src/lib/constants.js";
import { answerHints, answerLabels } from "../src/lib/labels.js";
import { createAnswersSchema } from "../src/lib/schemas.js";
import {
  getActiveAnswers,
  getChecklist,
  getReviewQuestions,
  getUnanswered,
  getVisibleQuestions,
} from "../src/lib/workflow/intake.js";
import { getQuestionnaire } from "../src/lib/workflow/questionnaires.js";
import { tables } from "../src/mocks/data/index.js";
import { createMockProvider } from "../src/mocks/provider.js";
import { createServices } from "../src/services/create-services.js";

const keys = (items) => items.map(({ key }) => key);
const failsWith =
  (code, ...fields) =>
  (error) => {
    assert.equal(error.code, code);
    if (fields.length) assert.deepEqual(Object.keys(error.fields), fields);
    return true;
  };
function setup(changes = {}) {
  const provider = createMockProvider(
    { latency: 0 },
    { ...structuredClone(tables), ...changes },
  );
  return { provider, ...createServices(() => provider) };
}
const everyContext = {
  returning: true,
  known: true,
  askSinChange: true,
  identityVerified: false,
  hasPeriod: true,
};

// The first option of every question that shows, until none is left.
function answerAll(questions, answers = {}) {
  const [next] = getUnanswered(questions, answers);
  if (!next) return answers;
  const value = {
    choice: next.options?.[0],
    multiple: [next.options?.[0]],
    date: next.min ?? "2026-12-20",
    text: "Fictional text",
  }[next.type];
  return answerAll(questions, { ...answers, [next.key]: value });
}

/* Definitions */

test("every service has a complete, consistent definition", () => {
  for (const service of serviceTypes)
    for (const context of [{}, everyContext, { hasOrganization: true }]) {
      const { steps, questions, documents } = getQuestionnaire({
        service,
        taxYear: 2025,
        context,
      });
      assert.deepEqual(keys(steps), intakeSteps);
      assert.equal(new Set(keys(questions)).size, questions.length, service);
      assert.equal(new Set(keys(documents)).size, documents.length, service);
      for (const [index, item] of questions.entries()) {
        assert.ok(intakeSteps.slice(0, 3).includes(item.step));
        for (const option of item.options ?? [])
          assert.ok(answerLabels[option], option);
        // A question can only depend on an earlier one.
        if (item.showWhen)
          assert.ok(
            keys(questions.slice(0, index)).includes(item.showWhen.key),
            item.key,
          );
      }
      const all = keys(
        getQuestionnaire({ service, taxYear: 2025, context: everyContext })
          .questions,
      ).concat(keys(getQuestionnaire({ service, taxYear: 2025 }).questions));
      for (const { when = [] } of documents)
        for (const { key } of when) assert.ok(all.includes(key), key);
      // Each of the first three steps asks something.
      for (const step of intakeSteps.slice(0, 3))
        assert.ok(
          questions.some((item) => item.step === step),
          `${service} ${step}`,
        );
    }
  for (const code of Object.keys(answerHints)) assert.ok(answerLabels[code]);
});

test("new and returning customers get different T1 questions", () => {
  const ask = (context) =>
    keys(
      getQuestionnaire({ service: "personal_t1", taxYear: 2025, context })
        .questions,
    );
  const first = ask({ identityVerified: true });
  const returning = ask({
    returning: true,
    known: true,
    identityVerified: true,
  });
  assert.ok(first.includes("movedToCanada"));
  assert.ok(!first.includes("addressCurrent"));
  assert.ok(!first.includes("contactCurrent"));
  assert.ok(returning.includes("addressCurrent"));
  assert.ok(!returning.includes("movedToCanada"));
  // The SIN question needs both an earlier return and the flag.
  assert.ok(!returning.includes("sinChange"));
  assert.ok(!ask({ askSinChange: true }).includes("sinChange"));
  assert.ok(ask(everyContext).includes("sinChange"));
});

/* Conditions and checklist */

const t1 = getQuestionnaire({ service: "personal_t1", taxYear: 2025 });
const checklist = (answers) => keys(getChecklist(t1, answers));

test("the checklist follows the answers and has no duplicates", () => {
  assert.deepEqual(checklist({}), []);
  const both = {
    incomeSources: ["self_employment", "rideshare"],
    vehicle: "yes",
    gstRegistered: "yes",
  };
  assert.deepEqual(checklist(both), [
    "business_income",
    "platform_summary",
    "mileage_log",
    "vehicle_expenses",
    "gst_records",
  ]);
  // Self-employment still needs the vehicle records.
  assert.deepEqual(checklist({ ...both, incomeSources: ["self_employment"] }), [
    "business_income",
    "mileage_log",
    "vehicle_expenses",
    "gst_records",
  ]);
  // Nothing does after that, even while the old answers are still there.
  assert.deepEqual(checklist({ ...both, incomeSources: ["employment"] }), [
    "t4_slips",
  ]);
});

test("answers that no longer apply are cleared, however deep", () => {
  const answers = {
    dependants: "no",
    childcare: "yes",
    incomeSources: ["pension"],
    vehicle: "yes",
  };
  assert.deepEqual(getActiveAnswers(t1.questions, answers), {
    dependants: "no",
    incomeSources: ["pension"],
  });
  const chain = [
    { key: "a" },
    { key: "b", showWhen: { key: "a", anyOf: ["yes"] } },
    { key: "c", showWhen: { key: "b", anyOf: ["yes"] } },
  ];
  assert.deepEqual(
    keys(getVisibleQuestions(chain, { a: "no", b: "yes", c: "yes" })),
    ["a"],
  );
});

test("uncertain and sensitive answers go to staff", () => {
  const review = (answers) => keys(getReviewQuestions(t1.questions, answers));
  assert.deepEqual(review({ residence: "ontario", dependants: "no" }), []);
  assert.deepEqual(
    review({
      newAddress: "1 Sample Street",
      residence: "outside_canada",
      maritalChanged: "yes",
      maritalChangedOn: "unsure",
      incomeSources: ["unsure"],
    }),
    ["newAddress", "residence", "maritalChangedOn", "incomeSources"],
  );
});

test("answers are checked by type", () => {
  const problems = (answers) =>
    createAnswersSchema(t1.questions)
      .safeParse(answers)
      .error?.issues.map(({ path }) => path[0]) ?? [];
  assert.deepEqual(problems({ incomeSources: ["no_income"] }), []);
  for (const incomeSources of [
    ["no_income", "pension"],
    ["unsure", "pension"],
    ["pension", "pension"],
    ["lottery"],
  ])
    assert.deepEqual(problems({ incomeSources }), ["incomeSources"]);
  assert.deepEqual(problems({ maritalChangedOn: "2025-02-01" }), []);
  for (const maritalChangedOn of ["2024-12-31", "2025-02-30", "soon"])
    assert.deepEqual(problems({ maritalChangedOn }), ["maritalChangedOn"]);
  // Nine digits in a row, spaced or not, could be a SIN.
  const nine = Array(9).fill("1");
  for (const newAddress of [
    nine.join(""),
    `x ${nine.join(" ")}`,
    nine.join("-"),
  ])
    assert.deepEqual(problems({ newAddress }), ["newAddress"]);
  assert.deepEqual(
    problems({ newAddress: "1200 Sample St, Unit 300, L5N 2X7" }),
    [],
  );
});

/* Drafts */

const INQUIRY = "eng_3206"; // Sara Yusuf, a new customer. Nothing is started.

test("a draft keeps the answers, the step and who saved it", async () => {
  const { intake, engagements, activity } = setup();
  const engagementId = INQUIRY;
  const before = await intake.get({ engagementId });
  assert.deepEqual(before.answers, {});
  assert.equal(before.step, "details");
  assert.equal(before.returning, false);
  const find = () => engagements.get({ id: engagementId });
  assert.equal((await find()).intake.state, "not_started");

  const saved = await intake.saveDraft({
    engagementId,
    version: before.version,
    definitionVersion: before.definitionVersion,
    step: "situation",
    answers: { residence: "ontario", childcare: "yes" },
  });
  assert.equal(saved.step, "situation");
  assert.deepEqual(saved.answers, { residence: "ontario" });
  assert.deepEqual(saved.savedBy, {
    actorType: "staff",
    actorName: "Maya Bekele",
  });
  // The inquiry became work, and its history says so once.
  const after = await find();
  assert.equal(after.status, "intake");
  assert.equal(after.intake.state, "draft");
  await intake.saveDraft({
    engagementId,
    version: saved.version,
    answers: saved.answers,
  });
  const { items } = await activity.list({ customerId: after.customerId });
  assert.deepEqual(
    items.map(({ kind }) => kind),
    ["intake_started"],
  );
});

test("an old draft never replaces a newer one", async () => {
  const { intake } = setup();
  const { version } = await intake.get({ engagementId: INQUIRY });
  const save = (values) =>
    intake.saveDraft({
      engagementId: INQUIRY,
      version,
      answers: { residence: "quebec" },
      ...values,
    });
  await assert.rejects(
    save({ definitionVersion: "personal_t1-2025-v0" }),
    failsWith("stale_record"),
  );
  await save();
  await assert.rejects(save(), failsWith("stale_record"));
});

test("a repeated request is answered once", async () => {
  const { intake } = setup();
  const { version } = await intake.get({ engagementId: INQUIRY });
  const save = () =>
    intake.saveDraft(
      { engagementId: INQUIRY, version, answers: { residence: "quebec" } },
      { idempotencyKey: "same" },
    );
  assert.deepEqual(await save(), await save());
});

test("each case keeps its own answers and history", async () => {
  const { intake, engagements } = setup();
  const current = await intake.get({ engagementId: "eng_3202" });
  assert.equal(current.step, "activity");
  assert.equal(current.returning, true);
  // The return of 2024, not 2023 or the GST/HST work. Only suggestions.
  assert.equal(current.baseline.taxYear, 2024);
  assert.deepEqual(Object.keys(current.baseline.answers), [
    "residence",
    "maritalStatus",
    "incomeSources",
  ]);
  const older = await engagements.create({
    customerId: "cus_1042",
    service: "personal_t1",
    taxYear: 2021,
    intakeChannel: "phone",
  });
  const other = await intake.get({ engagementId: older.id });
  assert.deepEqual(other.answers, {});
  assert.equal(other.baseline, null);
  const gst = await intake.get({ engagementId: "eng_3225" });
  assert.equal(gst.baseline, null);
  assert.equal(gst.subject.service, "gst_hst");
  assert.equal(gst.subject.periodStart, "2026-07-01");
});

test("the SIN flag is asked as a question and never leaves as data", async () => {
  const { intake, customers } = setup();
  const selam = await intake.get({ engagementId: "eng_3202" });
  assert.ok(keys(selam.questions).includes("sinChange"));
  const daniel = await intake.get({ engagementId: "eng_3207" });
  assert.equal(daniel.returning, true);
  assert.ok(!keys(daniel.questions).includes("sinChange"));
  for (const record of [selam, await customers.get({ id: "cus_1042" })])
    assert.doesNotMatch(JSON.stringify(record), /askSinChange|sinTemporary/i);
});

/* Submission */

for (const service of serviceTypes)
  test(`${service} goes from the first question to a submission`, async () => {
    const { intake, engagements, documentRequirements } = setup();
    const corporate = service === "corporate_t2";
    const { id: engagementId } = await engagements.create({
      customerId: corporate ? "cus_1042" : "cus_1036",
      organizationId: corporate ? "org_018" : null,
      service,
      taxYear: 2026,
      intakeChannel: "phone",
      ...(corporate && { periodStart: "2025-04-01", periodEnd: "2026-03-31" }),
    });
    const { version, questions } = await intake.get({ engagementId });
    const answers = answerAll(questions);
    const { versions } = await intake.submit({
      engagementId,
      version,
      answers,
      confirmed: true,
    });
    assert.equal(versions.length, 1);
    assert.deepEqual(versions[0].answers, answers);
    const { items } = await documentRequirements.list({ engagementId });
    assert.ok(items.length > 0);
    assert.deepEqual(keys(items), keys(versions[0].documents));
  });

async function submitInquiry(services, changes) {
  const { intake } = services;
  const { version, questions } = await intake.get({ engagementId: INQUIRY });
  const input = {
    engagementId: INQUIRY,
    version,
    answers: {
      ...answerAll(questions),
      newAddress: "1 Sample Street",
      incomeSources: ["unsure"],
      ...changes,
    },
  };
  await assert.rejects(
    intake.submit(input),
    failsWith("validation_failed", "confirmed"),
  );
  return intake.submit({ ...input, confirmed: true });
}

test("a submission is kept, and only once", async () => {
  const services = setup();
  const { intake, followUps, engagements, activity } = services;
  const submitted = await submitInquiry(services);
  assert.equal(submitted.state, "submitted");
  const input = {
    engagementId: INQUIRY,
    version: submitted.version,
    answers: submitted.answers,
    confirmed: true,
  };
  await assert.rejects(intake.submit(input), failsWith("conflict"));
  await assert.rejects(
    intake.saveDraft({ engagementId: INQUIRY, version: 2, answers: {} }),
    failsWith("conflict"),
  );

  // What staff must check is on the case, without the answers themselves.
  const { items } = await followUps.list({ engagementId: INQUIRY });
  assert.deepEqual(items.map(({ questionKey }) => questionKey).sort(), [
    "identityHelp",
    "incomeSources",
    "newAddress",
  ]);
  assert.doesNotMatch(JSON.stringify(items), /Sample Street/);
  const history = await activity.list({ customerId: "cus_1038" });
  assert.doesNotMatch(JSON.stringify(history), /Sample Street/);
  // An unverified identity comes before everything else.
  const { status, stage } = await engagements.get({ id: INQUIRY });
  assert.deepEqual([stage, status], ["open", "intake"]);
});

test("a correction makes a new version and keeps the old one", async () => {
  const services = setup();
  const { intake, followUps } = services;
  const first = await submitInquiry(services);
  const address = (await followUps.list({ engagementId: INQUIRY })).items.find(
    ({ questionKey }) => questionKey === "newAddress",
  );
  await followUps.complete(address);

  const draft = await intake.reopen({
    engagementId: INQUIRY,
    version: first.version,
  });
  assert.equal(draft.state, "draft");
  assert.equal(draft.versions.length, 1);
  const second = await intake.submit({
    engagementId: INQUIRY,
    version: draft.version,
    answers: { ...draft.answers, incomeSources: ["pension"] },
    confirmed: true,
  });
  assert.deepEqual(
    second.versions.map(({ number, answers }) => [
      number,
      answers.incomeSources,
    ]),
    [
      [2, ["pension"]],
      [1, ["unsure"]],
    ],
  );
  // The corrected answer needs no check, and the checked address stays done.
  const { items } = await followUps.list({ engagementId: INQUIRY });
  assert.deepEqual(
    items.map(({ questionKey }) => questionKey),
    ["identityHelp"],
  );
});

test("intake never files, contacts anyone or changes the customer", async () => {
  const services = setup();
  const { customers, engagements, activity } = services;
  const before = await customers.get({ id: "cus_1038" });
  const work = await engagements.get({ id: INQUIRY });
  await submitInquiry(services, { contactCurrent: "no" });
  assert.deepEqual(await customers.get({ id: "cus_1038" }), before);
  const after = await engagements.get({ id: INQUIRY });
  for (const key of ["dueOn", "priority", "assignedTo", "craAuthorization"])
    assert.equal(after[key], work[key], key);
  const { items } = await activity.list({ customerId: "cus_1038" });
  assert.deepEqual(
    items.map(({ kind }) => kind),
    ["intake_submitted", "intake_started"],
  );
});

/* Who may do what */

test("roles: reception may save, only a preparer may settle a check", async () => {
  const services = setup();
  const { provider, intake, followUps } = services;
  const input = { engagementId: INQUIRY, version: 1, answers: {} };
  provider.previewRole("document_reviewer");
  await assert.rejects(intake.saveDraft(input), failsWith("forbidden"));
  assert.equal((await intake.get({ engagementId: INQUIRY })).version, 1);

  provider.previewRole("reception");
  await submitInquiry(services);
  const { items } = await followUps.list({ engagementId: INQUIRY });
  await assert.rejects(followUps.complete(items[0]), failsWith("forbidden"));
  provider.previewRole("tax_preparer");
  assert.equal((await followUps.complete(items[0])).status, "done");
});

test("a correction by reception leaves the check to a preparer", async () => {
  const services = setup();
  const { provider, intake, followUps } = services;
  await submitInquiry(services);
  const list = async () =>
    (await followUps.list({ engagementId: INQUIRY })).items.filter(
      ({ questionKey }) => questionKey,
    );
  const before = await list();
  assert.ok(before.length);

  // Answers every uncertain question with something certain.
  async function correct() {
    const record = await intake.get({ engagementId: INQUIRY });
    const draft = await intake.reopen({
      engagementId: INQUIRY,
      version: record.version,
    });
    const plain = Object.fromEntries(
      Object.entries(draft.answers).filter(([, value]) => value !== "unsure"),
    );
    return intake.submit({
      engagementId: INQUIRY,
      version: draft.version,
      answers: answerAll(draft.questions, plain),
      confirmed: true,
    });
  }
  provider.previewRole("reception");
  await correct();
  for (const { id } of before)
    assert.ok((await list()).some((item) => item.id === id));
  assert.equal(
    new Set((await list()).map(({ questionKey }) => questionKey)).size,
    (await list()).length,
  );
});

test("completed work keeps its answers", async () => {
  const { intake } = setup();
  const { version, state } = await intake.get({ engagementId: "eng_3101" });
  assert.equal(state, "submitted");
  await assert.rejects(
    intake.reopen({ engagementId: "eng_3101", version }),
    failsWith("conflict"),
  );
});

test("company intake needs a membership that is still verified", async () => {
  const { provider, intake, engagements } = setup();
  const { id: engagementId } = await engagements.create({
    customerId: "cus_1042",
    organizationId: "org_018",
    service: "corporate_t2",
    taxYear: 2026,
    periodStart: "2025-04-01",
    periodEnd: "2026-03-31",
    intakeChannel: "phone",
  });
  const { subject } = await intake.get({ engagementId });
  assert.equal(subject.organizationName, "Selam Studio Inc.");
  assert.ok(provider);

  // The same case after the membership was withdrawn.
  const withdrawn = setup({
    memberships: [],
    engagements: tables.engagements.map((item) =>
      item.id === "eng_3225" ? { ...item, organizationId: "org_018" } : item,
    ),
  });
  await assert.rejects(
    withdrawn.intake.get({ engagementId: "eng_3225" }),
    failsWith("forbidden"),
  );
});

test("staff help keeps a portal or guest customer's access", async () => {
  for (const accessMode of accessModes) {
    const { intake, customers, engagements } = setup({
      customers: tables.customers.map((item) => ({ ...item, accessMode })),
    });
    const { version } = await intake.get({ engagementId: INQUIRY });
    const { savedBy } = await intake.saveDraft({
      engagementId: INQUIRY,
      version,
      answers: { residence: "ontario" },
    });
    assert.equal(savedBy.actorType, "staff");
    const { customerId } = await engagements.get({ id: INQUIRY });
    const customer = await customers.get({ id: customerId });
    assert.equal(customer.accessMode, accessMode);
  }
});

test("a guest link opens one intake and nothing else", async () => {
  const services = setup();
  const { provider, intake } = services;
  provider.openSession({ engagementId: INQUIRY, scope: "intake" });
  const record = await intake.get({ engagementId: INQUIRY });
  const saved = await intake.saveDraft({
    engagementId: INQUIRY,
    version: record.version,
    answers: { residence: "ontario" },
  });
  assert.deepEqual(saved.savedBy, { actorType: "customer" });
  await assert.rejects(
    intake.get({ engagementId: "eng_3202" }),
    failsWith("not_found"),
  );
  await assert.rejects(
    services.documentRequirements.list({ customerId: "cus_1038" }),
    failsWith("not_found"),
  );
  for (const call of [
    () => services.customers.get({ id: "cus_1038" }),
    () => services.engagements.list(),
    () => services.followUps.list({ engagementId: INQUIRY }),
    () => services.relationships.list({ customerId: "cus_1038" }),
    () => intake.reopen({ engagementId: INQUIRY, version: 2 }),
  ])
    await assert.rejects(call(), failsWith("forbidden"));

  // Staff then see the same draft, entered by the customer.
  provider.openSession(null);
  const seen = await intake.get({ engagementId: INQUIRY });
  assert.deepEqual(seen.answers, { residence: "ontario" });
  assert.equal(seen.savedBy.actorType, "customer");
});

test("a customer never sees earlier returns or staff names", async () => {
  const { provider, intake } = setup();
  provider.openSession({ engagementId: "eng_3202", scope: "intake" });
  const record = await intake.get({ engagementId: "eng_3202" });
  assert.equal(record.baseline, null);
  assert.doesNotMatch(JSON.stringify(record), /Maya|usr_/);
});

test("an upload link shows the file list and no answers", async () => {
  const { provider, intake, documentRequirements } = setup();
  const engagementId = "eng_3203";
  provider.openSession({ engagementId, scope: "upload" });
  assert.ok((await documentRequirements.list({ engagementId })).items.length);
  await assert.rejects(intake.get({ engagementId }), failsWith("forbidden"));
  await assert.rejects(
    intake.saveDraft({ engagementId, version: 1, answers: {} }),
    failsWith("forbidden"),
  );
});
