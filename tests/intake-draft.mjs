// Saving an intake while it is being answered.
import test from "node:test";
import assert from "node:assert/strict";
import {
  createDraft,
  openDraft,
  settleDraft,
} from "../src/features/intake/draft-store.js";

const record = (engagementId = "eng_1") => ({
  engagementId,
  definitionVersion: "v1",
  version: 1,
  answers: {},
  step: "details",
  savedAt: null,
});
// A server that answers when told to.
function createServer() {
  const requests = [];
  const save = (input, options) =>
    new Promise((resolve, reject) =>
      requests.push({
        input,
        options,
        accept: () => resolve({ version: input.version + 1 }),
        fail: (code) => reject(Object.assign(new Error(code), { code })),
      }),
    );
  return { requests, save };
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

test("quick answers are saved together", async () => {
  const { requests, save } = createServer();
  const draft = createDraft(record(), save, 1);
  draft.change({ answers: { a: "yes" } });
  draft.change({ answers: { a: "yes", b: "no" } });
  assert.equal(draft.getState().status, "pending");
  await tick();
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].input.answers, { a: "yes", b: "no" });
  assert.equal(draft.getState().status, "saving");
  requests[0].accept();
  await tick();
  assert.equal(draft.getState().status, "saved");
  assert.equal(draft.isDirty(), false);
});

test("an answer given during a save is saved next, with the new version", async () => {
  const { requests, save } = createServer();
  const draft = createDraft(record(), save, 1);
  draft.change({ answers: { a: "yes" } });
  await tick();
  draft.change({ answers: { a: "no" } });
  const done = draft.flush();
  assert.equal(requests.length, 1);
  requests[0].accept();
  await tick();
  assert.equal(requests.length, 2);
  assert.equal(requests[1].input.version, 2);
  assert.deepEqual(requests[1].input.answers, { a: "no" });
  requests[1].accept();
  assert.equal(await done, true);
  assert.equal(draft.getVersion(), 3);
});

test("after a failure nothing is lost and the same request is repeated", async () => {
  const { requests, save } = createServer();
  const draft = createDraft(record(), save, 1);
  draft.change({ answers: { a: "yes" } });
  const first = draft.flush();
  requests[0].fail("network_error");
  assert.equal(await first, false);
  assert.equal(draft.getState().status, "failed");
  assert.deepEqual(draft.getState().answers, { a: "yes" });

  const second = draft.flush();
  assert.deepEqual(requests[1].input, requests[0].input);
  assert.deepEqual(requests[1].options, requests[0].options);
  requests[1].accept();
  await tick();
  requests[2]?.accept();
  assert.equal(await second, true);
});

test("a refused save is not tried again", async () => {
  const { requests, save } = createServer();
  const draft = createDraft(record(), save, 1);
  draft.change({ answers: { a: "yes" } });
  const done = draft.flush();
  requests[0].fail("stale_record");
  await done;
  assert.equal(draft.getState().status, "refused");
  draft.change({ answers: { a: "no" } });
  assert.equal(await draft.flush(), false);
  await tick();
  assert.equal(requests.length, 1);
});

test("a late answer reaches only its own case", async () => {
  const { requests, save } = createServer();
  const first = openDraft(record("eng_a"), save);
  first.change({ answers: { a: "yes" } });
  const left = settleDraft("eng_a");
  const second = openDraft(record("eng_b"), save);
  requests[0].accept();
  assert.equal(await left, true);
  assert.deepEqual(second.getState().answers, {});
  assert.equal(second.getVersion(), 1);
});

test("unsaved answers come back, unless someone else saved", async () => {
  const { requests, save } = createServer();
  const draft = openDraft(record("eng_c"), save);
  draft.change({ answers: { a: "yes" } });
  const done = draft.flush();
  requests[0].fail("server_error");
  await done;
  assert.equal(openDraft(record("eng_c"), save), draft);
  const newer = { ...record("eng_c"), version: 4, answers: { a: "no" } };
  assert.deepEqual(openDraft(newer, save).getState().answers, { a: "no" });
});
