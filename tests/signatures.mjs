// Signing: who may sign which revision, and what counts as evidence.
// Releases: which copy may reach whom, and when that stops.
import test from "node:test";
import assert from "node:assert/strict";
import { getToday } from "../src/lib/dates.js";
import {
  getFormGap,
  getSignatureState,
} from "../src/lib/workflow/signatures.js";
import { tables } from "../src/mocks/data/index.js";
import { createMockProvider } from "../src/mocks/provider.js";
import {
  createServices,
  customerOperations,
} from "../src/services/create-services.js";

const T1 = "eng_3220"; // Fatima's, approved by the scenario below.
const FATIMA = "cus_1023";
const T2 = "eng_3216"; // Approved. Nathan is the director.
const MILLER = "cus_1027";
const NATHAN = "cus_1024";

const failsWith = (code, field) => (error) => {
  assert.equal(error.code, code, error.stack);
  if (field) assert.ok(error.fields[field], JSON.stringify(error.fields));
  return true;
};
const ids = ({ id, version }) => ({ id, version });
function setup(changes = {}, settings = {}) {
  const provider = createMockProvider(
    { latency: 0, ...settings },
    { ...tables, ...changes },
  );
  provider.runScenario("approve");
  const staff = createServices(() => provider);
  const { access } = createServices(
    () => provider.customer,
    customerOperations,
  );
  const request = (values) =>
    staff.signatures.create({
      engagementId: T1,
      revision: 1,
      signerId: FATIMA,
      method: "portal",
      ...values,
    });
  const requestT2 = (method = "email") =>
    request({ engagementId: T2, signerId: NATHAN, method });
  const latest = async (engagementId = T1) =>
    (await staff.signatures.list({ engagementId })).items[0];
  const stateOf = async (engagementId = T1) =>
    (await staff.preparations.get({ engagementId })).state;
  const tasksOf = async (engagementId = T1) =>
    (await staff.followUps.list({ engagementId })).items.filter(
      ({ source }) => source === "signature",
    );
  // Approved work goes back to the preparer.
  async function reopen(engagementId = T1) {
    const { version } = await staff.preparations.get({ engagementId });
    return staff.preparations.sendBack({
      engagementId,
      version,
      checkKey: "summary",
      reason: "mismatch",
      note: "",
      dueOn: getToday(),
    });
  }
  async function verifyLatest(engagementId = T1) {
    return staff.signatures.verify({
      ...ids(await latest(engagementId)),
      confirmed: true,
    });
  }
  provider.openPortal(FATIMA);
  return {
    provider,
    staff,
    access,
    request,
    requestT2,
    latest,
    stateOf,
    tasksOf,
    reopen,
    verifyLatest,
  };
}

test("a state follows the approved revision and the date", () => {
  const request = { state: "pending", revision: 1, expiresAt: "2026-12-20" };
  const at = (date) => new Date(`${date}T12:00:00Z`);
  assert.equal(getSignatureState(request, 1, at("2026-12-17")), "pending");
  assert.equal(getSignatureState(request, 1, at("2026-12-21")), "expired");
  assert.equal(getSignatureState(request, 2, at("2026-12-17")), "superseded");
  const declined = { ...request, state: "declined" };
  assert.equal(getSignatureState(declined, 2, at("2026-12-17")), "declined");
  assert.equal(getFormGap("personal_t1", "QC"), "quebec");
  assert.equal(getFormGap("gst_hst", "ON"), "no_form");
  assert.equal(getFormGap("corporate_t2", "ON"), null);
});

test("a portal signature authorizes only after staff check it", async () => {
  const { access, request, stateOf, verifyLatest, tasksOf, latest } = setup();
  const made = await request();
  const { actions } = await access.getHome();
  assert.equal(actions[0].kind, "signature");
  assert.ok(!actions.some(({ kind }) => kind === "approval"));
  const shown = await access.getSignature({ id: made.id });
  assert.equal(shown.form, "t183");
  for (const key of ["history", "evidence", "block", "version", "token"])
    assert.ok(!(key in shown), key);

  await assert.rejects(
    access.sign({ id: made.id, revision: 1, confirmed: false }),
    failsWith("validation_failed"),
  );
  await assert.rejects(
    access.sign({ id: made.id, revision: 2, confirmed: true }),
    failsWith("stale_record"),
  );
  await access.sign({ id: made.id, revision: 1, confirmed: true });
  assert.equal(await stateOf(), "awaiting_authorization");
  assert.equal((await tasksOf()).length, 1);
  const { services } = await access.getHome();
  assert.equal(services[0].progress.status, "checking_approval");

  const signed = await latest();
  assert.ok(signed.evidence.certificate);
  assert.equal(signed.history[0].actorName, null);
  await verifyLatest();
  assert.equal(await stateOf(), "ready_to_file");
  assert.equal((await tasksOf()).length, 0);
});

test("only the approved revision and the right person can be asked", async () => {
  const { request, staff, provider } = setup();
  await assert.rejects(request({ revision: 2 }), failsWith("stale_record"));
  await assert.rejects(
    request({ signerId: NATHAN }),
    failsWith("validation_failed", "signerId"),
  );
  // The company itself cannot sign, and Nathan has no account.
  await assert.rejects(
    request({ engagementId: T2, signerId: MILLER, method: "paper" }),
    failsWith("validation_failed", "signerId"),
  );
  await assert.rejects(
    request({ engagementId: T2, signerId: NATHAN, method: "portal" }),
    failsWith("validation_failed", "method"),
  );
  // In review, so nothing is approved yet. It also has no form.
  await assert.rejects(
    request({ engagementId: "eng_3225", signerId: "cus_1042" }),
    failsWith("conflict"),
  );
  for (const role of ["reception", "document_reviewer"]) {
    provider.previewRole(role);
    await assert.rejects(request(), failsWith("forbidden"));
  }
  assert.equal(
    (await staff.signatures.list({ engagementId: T1 })).items.length,
    0,
  );
});

test("an invitation opens one document, and nothing else", async () => {
  const { access, requestT2, staff, provider, stateOf, verifyLatest } = setup();
  const { token, id } = await requestT2();
  // The portal of somebody else does not know it.
  await assert.rejects(access.getSignature({ id }), failsWith("not_found"));
  const shown = await access.openInvitation({ token });
  assert.equal(shown.subjectName, "Miller Home Care Inc.");
  await assert.rejects(access.getHome(), failsWith("unauthenticated"));
  await assert.rejects(access.getLink(), failsWith("guest_link_expired"));
  // A guest link never signs.
  await assert.rejects(
    access.openInvitation({ token: "sample-upload" }),
    failsWith("guest_link_expired"),
  );
  await access.openInvitation({ token });
  await access.sign({ revision: 1, confirmed: true });
  await verifyLatest(T2);
  assert.equal(await stateOf(T2), "ready_to_file");
  const { authorization } = await staff.preparations.get({ engagementId: T2 });
  assert.equal(authorization.method, "e_signature");
  provider.openPortal(null);
});

test("revoked authority closes an invitation and its evidence", async () => {
  const { access, requestT2, staff, latest, verifyLatest, stateOf } = setup();
  const { token } = await requestT2();
  await access.openInvitation({ token });
  await access.sign({ revision: 1, confirmed: true });
  const { company } = await staff.relationships.list({ customerId: MILLER });
  const director = company.members.find(({ role }) => role === "director");
  await staff.relationships.revoke(ids(director));
  await assert.rejects(
    access.getSignature({}),
    failsWith("guest_link_expired"),
  );
  assert.equal((await latest(T2)).block, "authority");
  await assert.rejects(
    verifyLatest(T2),
    failsWith("contact_blocked", "signerId"),
  );
  assert.equal(await stateOf(T2), "awaiting_authorization");
});

test("paper is recorded and checked, and staff never sign", async () => {
  const { access, requestT2, staff, latest, verifyLatest, stateOf } = setup();
  const made = await requestT2("paper");
  assert.equal(made.token, null);
  await staff.signatures.recordPaper({
    ...ids(made),
    pages: 3,
    location: "Tray A",
    signedOn: getToday(),
  });
  const signed = await latest(T2);
  assert.equal(signed.evidence.certificate, null);
  await verifyLatest(T2);
  assert.equal(await stateOf(T2), "ready_to_file");
  // Nothing on the staff side signs for a customer.
  assert.ok(!("sign" in staff.signatures));
  await assert.rejects(access.getSignature({ id: made.id }));
});

test("help, paper and a decline each leave one task", async () => {
  const { access, request, tasksOf, stateOf } = setup();
  const { id } = await request();
  await access.askAboutSignature({ id, help: "help" });
  await access.askAboutSignature({ id, help: "help" });
  assert.equal((await tasksOf()).length, 1);
  await access.askAboutSignature({ id, help: "paper" });
  const [task, ...others] = await tasksOf();
  assert.equal(others.length, 0);
  assert.match(task.task, /paper/i);
  assert.equal(task.mayComplete, false);
  await access.declineSignature({ id });
  assert.equal((await tasksOf()).length, 1);
  await assert.rejects(
    access.sign({ id, revision: 1, confirmed: true }),
    failsWith("conflict"),
  );
  // They can still approve with the team's help.
  const { actions } = await access.getHome();
  assert.ok(actions.some(({ kind, done }) => kind === "approval" && !done));
  assert.equal(await stateOf(), "awaiting_authorization");
});

test("a new revision keeps the old evidence and makes it useless", async () => {
  const { access, request, reopen, latest, tasksOf, staff } = setup();
  const { id } = await request();
  await access.sign({ id, revision: 1, confirmed: true });
  await reopen();
  const old = await latest();
  assert.equal(old.state, "superseded");
  assert.ok(old.evidence.file);
  assert.equal((await tasksOf()).length, 0);
  await assert.rejects(access.getSignature({ id }), failsWith("not_found"));
  await assert.rejects(
    staff.signatures.verify({ ...ids(old), confirmed: true }),
    failsWith("conflict"),
  );
});

test("changed contact details stop a request until someone confirms them", async () => {
  const { access, request, latest, provider } = setup();
  const { id } = await request();
  provider.runScenario("contact_changed");
  assert.equal((await latest()).block, "contact_changed");
  await assert.rejects(access.getSignature({ id }), failsWith("not_found"));
  await assert.rejects(request(), failsWith("contact_blocked", "signerId"));
  provider.runScenario("contact_confirmed");
  const next = await request();
  assert.equal((await access.getSignature({ id: next.id })).state, "pending");
  const items = (await latest()) && (await access.getHome()).actions;
  assert.equal(
    items.filter(({ kind, done }) => kind === "signature" && !done).length,
    1,
  );
});

test("a new request never replaces evidence that nobody checked", async () => {
  const { access, request, staff, latest } = setup();
  const { id } = await request();
  await access.sign({ id, revision: 1, confirmed: true });
  await assert.rejects(request(), failsWith("conflict"));
  await staff.signatures.void({
    ...ids(await latest()),
    reason: "evidence_mismatch",
  });
  assert.equal((await request()).state, "pending");
});

test("a repeated signature needs current access, and counts once", async () => {
  const { access, request, latest, provider } = setup();
  const { id } = await request();
  const input = { id, revision: 1, confirmed: true };
  const options = { idempotencyKey: "sign-once" };
  await access.sign(input, options);
  await access.sign(input, options);
  assert.equal(
    (await latest()).history.filter(({ event }) => event === "signed").length,
    1,
  );
  provider.openPortal("cus_1035");
  await assert.rejects(access.sign(input, options), failsWith("not_found"));
});

/* Review of SIG-01 to SIG-18 */

// A director may be confirmed again only with new evidence.
const freshProof = (organizationId, scope = "services") => ({
  ...tables.proofs.find(({ id }) => id === "director_1024"),
  id: `fresh_${organizationId}`,
  organizationId,
  scope,
});
// The approved T2 once more, for another company or another period.
function copyOfT2(id, changes) {
  const rename = (text) => text.replaceAll(T2, id);
  const copy = (name, owns, values) => [
    ...tables[name],
    ...tables[name].filter(owns).map((item) => ({
      ...JSON.parse(rename(JSON.stringify(item))),
      ...values,
    })),
  ];
  const ofCase = ({ engagementId }) => engagementId === T2;
  const documents = tables.documents.filter(ofCase);
  const fileId = (old) => `${old}_copy`;
  return {
    engagements: copy("engagements", (item) => item.id === T2, {
      reference: "E-9999",
      ...changes,
    }),
    preparations: copy("preparations", ofCase),
    intakeSubmissions: copy("intakeSubmissions", ofCase),
    documents: [
      ...tables.documents,
      ...documents.map((item) => ({
        ...item,
        id: fileId(item.id),
        engagementId: id,
      })),
    ],
    documentRequirements: [
      ...tables.documentRequirements,
      ...tables.documentRequirements.filter(ofCase).map((item) => ({
        ...item,
        id: `${item.id}_copy`,
        engagementId: id,
        documentIds: item.documentIds.map(fileId),
      })),
    ],
  };
}
// Nathan as a verified director, on a new link with its own evidence.
const directorOf = (organizationId) => ({
  ...tables.memberships.find(({ customerId }) => customerId === NATHAN),
  id: `mem_${organizationId}`,
  organizationId,
  proofId: `fresh_${organizationId}`,
});
// Staff can confirm a person for summaries, but not for signing.
async function confirmMember(staff, organizationId) {
  const added = await staff.relationships.addMembership({
    customerId: NATHAN,
    organizationId,
    role: "director",
    scope: "summaries",
  });
  await staff.relationships.verify({
    ...ids(added),
    proofId: `fresh_${organizationId}`,
  });
}

test("details that change and change back never revive an invitation", async () => {
  const { access, staff, provider, request, latest } = setup();
  const { token } = await request({ method: "email" });
  const { email } = await staff.customers.get({ id: FATIMA });
  for (const next of ["new.address@example.com", email]) {
    const { version } = await staff.customers.get({ id: FATIMA });
    await staff.customers.update({ id: FATIMA, version, email: next });
  }
  provider.runScenario("contact_confirmed");
  assert.equal((await latest()).block, "contact_changed");
  await assert.rejects(
    access.openInvitation({ token }),
    failsWith("guest_link_expired"),
  );
  const fresh = await request({ method: "email" });
  assert.equal(
    (await access.openInvitation({ token: fresh.token })).state,
    "pending",
  );
});

test("a director who is confirmed again needs a new invitation", async () => {
  const { access, staff, requestT2, latest } = setup({
    proofs: [...tables.proofs, freshProof("org_031")],
    memberships: [...tables.memberships, directorOf("org_031")],
  });
  const { token } = await requestT2();
  const { company } = await staff.relationships.list({ customerId: MILLER });
  // The link that the request used ends. The newer one is still valid.
  await staff.relationships.revoke(ids(company.members[0]));
  assert.equal((await latest(T2)).block, "authority");
  await assert.rejects(
    access.openInvitation({ token }),
    failsWith("guest_link_expired"),
  );
  const fresh = await requestT2();
  await access.openInvitation({ token: fresh.token });
});

test("one director of two companies signs for one of them at a time", async () => {
  const OTHER = "eng_9999";
  const { access, staff, request, requestT2, stateOf, latest, verifyLatest } =
    setup({
      ...copyOfT2(OTHER, {
        customerId: "cus_1039",
        organizationId: "org_027",
      }),
      proofs: [...tables.proofs, freshProof("org_027")],
      memberships: [...tables.memberships, directorOf("org_027")],
    });
  assert.equal(await stateOf(OTHER), "awaiting_authorization");
  // A director of one company only is nobody at the other.
  await assert.rejects(
    request({ engagementId: OTHER, signerId: "cus_1042", method: "email" }),
    failsWith("validation_failed", "signerId"),
  );
  const first = await requestT2();
  const second = await request({
    engagementId: OTHER,
    signerId: NATHAN,
    method: "email",
  });
  const shown = await access.openInvitation({ token: first.token });
  assert.equal(shown.subjectName, "Miller Home Care Inc.");
  assert.doesNotMatch(JSON.stringify(shown), /Tesfaye/);
  // Another ID is ignored: the invitation decides which document it is.
  assert.equal((await access.getSignature({ id: second.id })).id, first.id);
  await access.sign({ id: second.id, revision: 1, confirmed: true });
  await verifyLatest(T2);
  assert.equal(await stateOf(T2), "ready_to_file");
  assert.equal(await stateOf(OTHER), "awaiting_authorization");
  assert.equal((await latest(OTHER)).state, "pending");
  const { files } = await staff.releases.list({ engagementId: OTHER });
  assert.ok(!files.some(({ key }) => key.startsWith("signature:")));
});

test("a signature counts for one fiscal period", async () => {
  const LATER = "eng_9999";
  const { access, staff, requestT2, stateOf, latest, verifyLatest } = setup(
    copyOfT2(LATER, { periodStart: "2026-10-01", periodEnd: "2027-09-30" }),
  );
  const { token } = await requestT2();
  await access.openInvitation({ token });
  await access.sign({ revision: 1, confirmed: true });
  await verifyLatest(T2);
  assert.equal(await stateOf(LATER), "awaiting_authorization");
  assert.equal(
    (await staff.signatures.list({ engagementId: LATER })).items.length,
    0,
  );
  // A corrected period is another return. The old signature stays as history.
  const { version } = await staff.engagements.get({ id: T2 });
  await staff.engagements.update({
    id: T2,
    version,
    periodStart: "2025-11-01",
    periodEnd: "2026-09-30",
  });
  assert.notEqual(await stateOf(T2), "ready_to_file");
  assert.equal((await latest(T2)).state, "superseded");
});

test("only a verified signature makes a return ready, in every other state it does not", async () => {
  const { access, request, staff, latest, stateOf } = setup();
  const blocked = async (state) => {
    assert.equal((await latest()).state, state);
    assert.equal(await stateOf(), "awaiting_authorization", state);
    const { authorization } = await staff.preparations.get({
      engagementId: T1,
    });
    assert.ok(!authorization?.recordedAt, state);
  };
  let { id } = await request();
  await blocked("pending");
  await access.declineSignature({ id });
  await blocked("declined");
  ({ id } = await request());
  await access.sign({ id, revision: 1, confirmed: true });
  await blocked("signed");
  await staff.signatures.void({
    ...ids(await latest()),
    reason: "evidence_mismatch",
  });
  await blocked("void");

  const late = setup();
  const made = await late.request();
  const expired = setup({
    signatures: [
      {
        ...made,
        contactRevision: 1,
        createdBy: "usr_daniel",
        history: [],
        expiresAt: "2026-01-01T00:00:00Z",
      },
    ],
  });
  assert.equal((await expired.latest()).state, "expired");
  assert.equal(await expired.stateOf(), "awaiting_authorization");
  await assert.rejects(
    expired.access.sign({ id: made.id, revision: 1, confirmed: true }),
    (error) => ["not_found", "conflict"].includes(error.code),
  );
  await assert.rejects(expired.verifyLatest(), failsWith("conflict"));
});

test("an outage leaves the request open, and paper still works", async () => {
  const settings = { failures: {} };
  const { access, staff, request, latest, tasksOf, verifyLatest, stateOf } =
    setup({}, settings);
  const { id } = await request();
  const { version } = await latest();
  settings.failures["customer.access.sign"] = "unavailable";
  await assert.rejects(
    access.sign({ id, revision: 1, confirmed: true }),
    failsWith("server_error"),
  );
  const after = await latest();
  assert.deepEqual([after.state, after.version], ["pending", version]);
  assert.equal(after.evidence, null);
  assert.equal((await tasksOf()).length, 0);
  // Staff prepare paper, which is never called an electronic signature.
  await staff.signatures.recordPaper({
    ...ids(await request({ method: "paper" })),
    pages: 2,
    location: "Tray A",
    signedOn: getToday(),
  });
  await verifyLatest();
  assert.equal(await stateOf(), "ready_to_file");
  const { authorization } = await staff.preparations.get({ engagementId: T1 });
  assert.equal(authorization.method, "signed_in_person");
});

test("a restricted contact is neither asked nor shown the document", async () => {
  const restricted = (tables) =>
    tables.customers.map((item) =>
      item.id === FATIMA ? { ...item, contactRestricted: true } : item,
    );
  const { request, staff } = setup({ customers: restricted(tables) });
  for (const method of ["portal", "email", "paper"])
    await assert.rejects(
      request({ method }),
      failsWith("contact_blocked", "signerId"),
    );
  const { signers } = await staff.signatures.list({ engagementId: T1 });
  assert.deepEqual(signers[0].methods, []);
});

test("nothing but a signature authorizes, and its entries hold no amounts", async () => {
  const { access, staff, request, stateOf, verifyLatest, tasksOf } = setup();
  // The intake is sent and confirmed. That is not an authorization.
  const { submission } = await staff.intake
    .get({ engagementId: T1 })
    .then((answer) => ({ submission: answer.submission ?? answer }));
  assert.equal(submission.state, "submitted");
  assert.equal(await stateOf(), "awaiting_authorization");
  const { craAccess } = await staff.customers.get({ id: FATIMA });
  const { id } = await request();
  await access.askAboutSignature({ id, help: "help" });
  await access.sign({ id, revision: 1, confirmed: true });
  const texts = (await tasksOf()).map(({ task }) => task);
  await verifyLatest();
  // Access to the CRA account is another permission.
  assert.equal(
    (await staff.customers.get({ id: FATIMA })).craAccess,
    craAccess,
  );
  const { items } = await staff.activity.list({ customerId: FATIMA });
  const subjects = items
    .filter(({ kind }) => kind.startsWith("signature"))
    .map(({ subject }) => subject);
  assert.ok(subjects.length >= 3);
  for (const text of [...texts, ...subjects])
    assert.doesNotMatch(text, /\d{4}|\$/);
});

/* Nothing else makes a return ready to file */

const EVIDENCE = { file: "signed.pdf", certificate: "certificate.pdf" };
const LEGACY = {
  revision: 1,
  method: "signed_form",
  signedOn: getToday(),
  recordedAt: "2026-12-01T15:00:00Z",
  recordedBy: "usr_daniel",
};
// The approved T2 as an earlier version of the app could have left it.
const legacy = ({ authorization = LEGACY, signature } = {}) => ({
  preparations: tables.preparations.map((item) =>
    item.engagementId === T2 ? { ...item, authorization } : item,
  ),
  signatures: signature
    ? [
        {
          id: "sig_1",
          version: 1,
          engagementId: T2,
          revision: 1,
          form: "t183corp",
          signerId: NATHAN,
          membershipId: null,
          contactRevision: 1,
          method: "email",
          state: "verified",
          token: null,
          help: null,
          reason: null,
          createdBy: "usr_daniel",
          expiresAt: "2099-01-01T00:00:00Z",
          signedOn: getToday(),
          evidence: EVIDENCE,
          history: [],
          ...signature,
        },
      ]
    : [],
});

test("an earlier approval without a checked signature does not count", async () => {
  const { staff, stateOf, requestT2, access, verifyLatest } = setup(legacy());
  const before = await staff.preparations.get({ engagementId: T2 });
  assert.equal(before.state, "awaiting_authorization");
  assert.equal(before.filingStatus, "not_filed");
  assert.equal(before.authorization, null);
  assert.equal(before.hasInvalidAuthorization, true);
  // The same case goes on with a real signature.
  const { token } = await requestT2();
  await access.openInvitation({ token });
  await access.sign({ revision: 1, confirmed: true });
  assert.equal(await stateOf(T2), "awaiting_authorization");
  await verifyLatest(T2);
  assert.equal(await stateOf(T2), "ready_to_file");
});

test("a saved approval needs its own, complete and valid signature", async () => {
  const authorization = { ...LEGACY, signatureId: "sig_1" };
  const stateWith = (signature, values = authorization) =>
    setup(legacy({ authorization: values, signature })).stateOf(T2);
  assert.equal(await stateWith({}), "ready_to_file");
  for (const broken of [
    { state: "pending" },
    { state: "pending", expiresAt: "2026-01-01T00:00:00Z" },
    { state: "signed" },
    { state: "declined" },
    { state: "void" },
    { revision: 2 },
    { form: "t183" },
    { signerId: "cus_1042" },
    { membershipId: "mem_ended" },
    { evidence: null },
    { evidence: { file: "signed.pdf", certificate: null } },
    { method: "paper", evidence: { file: "scan.pdf" } },
    { signedOn: null },
  ])
    assert.equal(
      await stateWith(broken),
      "awaiting_authorization",
      JSON.stringify(broken),
    );
  assert.equal(
    await stateWith({}, { ...authorization, signatureId: "sig_9" }),
    "awaiting_authorization",
  );
});

test("a director who leaves ends a verified approval, and the invitation", async () => {
  const { access, staff, requestT2, stateOf, verifyLatest, latest } = setup();
  const { token } = await requestT2();
  await access.openInvitation({ token });
  await access.sign({ revision: 1, confirmed: true });
  await verifyLatest(T2);
  assert.equal(await stateOf(T2), "ready_to_file");
  const { company } = await staff.relationships.list({ customerId: MILLER });
  await staff.relationships.revoke(ids(company.members[0]));
  assert.equal(await stateOf(T2), "awaiting_authorization");
  // The evidence stays in the history, with the reason.
  const { state, block, evidence } = await latest(T2);
  assert.deepEqual([state, block], ["verified", "authority"]);
  assert.ok(evidence.file);
  await assert.rejects(
    access.getSignature({}),
    failsWith("guest_link_expired"),
  );
});

test("a Quebec return waits, also when it was signed before", async () => {
  const inQuebec = {
    customers: tables.customers.map((item) =>
      item.id === MILLER ? { ...item, province: "QC" } : item,
    ),
  };
  const { staff, requestT2, stateOf } = setup({
    ...legacy({
      authorization: { ...LEGACY, signatureId: "sig_1" },
      signature: {},
    }),
    ...inQuebec,
  });
  assert.equal(await stateOf(T2), "awaiting_authorization");
  const { filingGap, filingStatus } = await staff.preparations.get({
    engagementId: T2,
  });
  assert.deepEqual([filingGap, filingStatus], ["quebec", "not_filed"]);
  await assert.rejects(requestT2(), failsWith("conflict"));
});

/* Releases */

const releaseOf = (values) => ({
  engagementId: T1,
  fileKeys: ["work:1"],
  recipientId: FATIMA,
  method: "portal",
  confirmed: true,
  ...values,
});

test("only approved files of the same case can be released", async () => {
  const { staff, provider, access, request, verifyLatest } = setup();
  const { files } = await staff.releases.list({ engagementId: T1 });
  assert.equal(files[0].key, "work:1");
  for (const key of ["work:2", "document:doc_7001", "signature:sig_1"])
    await assert.rejects(
      staff.releases.create(releaseOf({ fileKeys: [key] })),
      failsWith("validation_failed", "fileKeys"),
    );
  // Work that is still in review has no approved copy.
  const draft = await staff.releases.list({ engagementId: "eng_3225" });
  assert.ok(!draft.files.some(({ key }) => key.startsWith("work:")));
  for (const role of ["reception", "document_reviewer"]) {
    provider.previewRole(role);
    await assert.rejects(
      staff.releases.create(releaseOf()),
      failsWith("forbidden"),
    );
  }
  provider.previewRole(null);
  // The signed copy joins the list, and its certificate never does.
  const { id } = await request();
  await access.sign({ id, revision: 1, confirmed: true });
  await verifyLatest();
  const after = await staff.releases.list({ engagementId: T1 });
  assert.ok(after.files.some(({ key }) => key === `signature:${id}`));
  assert.doesNotMatch(JSON.stringify(after.files), /certificate/i);
});

test("a released copy opens for its recipient only", async () => {
  const { staff, access, provider } = setup();
  assert.deepEqual((await access.getHome()).downloads, []);
  const released = await staff.releases.create(releaseOf());
  assert.equal(released.state, "released");
  assert.equal(released.deliveredAt, null);
  await assert.rejects(
    staff.releases.create(releaseOf()),
    failsWith("validation_failed", "fileKeys"),
  );
  const [copy] = (await access.getHome()).downloads;
  provider.openPortal("cus_1035");
  await assert.rejects(
    access.openFile({ id: copy.id }),
    failsWith("not_found"),
  );
  provider.openPortal(FATIMA);
  await access.openFile({ id: copy.id });
  const { items } = await staff.releases.list({ engagementId: T1 });
  assert.equal(items[0].state, "opened");
  await staff.releases.withdraw(ids(items[0]));
  await assert.rejects(
    access.openFile({ id: copy.id }),
    failsWith("not_found"),
  );
  assert.deepEqual((await access.getHome()).downloads, []);
});

test("a changed recipient or revision stops a copy, and the record stays", async () => {
  const { staff, access, provider, reopen } = setup();
  await staff.releases.create(releaseOf());
  const [copy] = (await access.getHome()).downloads;
  const latest = async () =>
    (await staff.releases.list({ engagementId: T1 })).items[0];
  provider.runScenario("contact_changed");
  assert.equal((await latest()).block, "contact_changed");
  await assert.rejects(
    access.openFile({ id: copy.id }),
    failsWith("not_found"),
  );
  provider.runScenario("contact_confirmed");
  // Confirming the new details does not revive the old approval.
  assert.equal((await latest()).state, "on_hold");
  const next = await staff.releases.create(releaseOf());
  assert.equal(next.state, "released");
  await reopen();
  assert.equal((await latest()).block, "file_changed");
  assert.equal(
    (await staff.releases.list({ engagementId: T1 })).items.length,
    2,
  );
});

test("a company receives through a verified member, without an account", async () => {
  const { staff } = setup();
  const { recipients } = await staff.releases.list({ engagementId: T2 });
  assert.deepEqual(recipients.find(({ id }) => id === MILLER).methods, []);
  const release = await staff.releases.create(
    releaseOf({ engagementId: T2, recipientId: NATHAN, method: "pickup" }),
  );
  // Approved and delivered are separate facts.
  assert.equal(release.state, "approved");
  const done = await staff.releases.recordDelivery(ids(release));
  assert.equal(done.state, "delivered");
  await assert.rejects(
    staff.releases.withdraw(ids(done)),
    failsWith("conflict"),
  );
});

test("a copy stays closed when details change back or a member returns", async () => {
  const { staff, access, provider } = setup({
    proofs: [...tables.proofs, freshProof("org_031", "summaries")],
  });
  await staff.releases.create(releaseOf());
  const [copy] = (await access.getHome()).downloads;
  const { phone } = await staff.customers.get({ id: FATIMA });
  for (const next of ["416-555-0198", phone]) {
    const { version } = await staff.customers.get({ id: FATIMA });
    await staff.customers.update({ id: FATIMA, version, phone: next });
  }
  provider.runScenario("contact_confirmed");
  const { items } = await staff.releases.list({ engagementId: T1 });
  assert.equal(items[0].block, "contact_changed");
  await assert.rejects(
    access.openFile({ id: copy.id }),
    failsWith("not_found"),
  );
  await staff.releases.create(
    releaseOf({ engagementId: T2, recipientId: NATHAN, method: "pickup" }),
  );
  const { company } = await staff.relationships.list({ customerId: MILLER });
  await staff.relationships.revoke(ids(company.members[0]));
  await confirmMember(staff, "org_031");
  const held = await staff.releases.list({ engagementId: T2 });
  assert.equal(held.items[0].block, "authority");
});
