import {
  approvePreparationSchema,
  changePreparationSchema,
  decideCheckSchema,
  listPreparationsSchema,
  returnPreparationSchema,
  submitPreparationSchema,
} from "../lib/schemas.js";
import { preparationViews } from "../lib/constants.js";
import { getToday } from "../lib/dates.js";
import { serviceLabels } from "../lib/labels.js";
import {
  filesWithCra,
  getFilingStatus,
  getPreparationState,
  isConfirmed,
  isAuthorized,
  isFlagged,
  isInPreparationView,
  isReadyForReview,
} from "../lib/workflow/preparation.js";
import { getPreparationChecks } from "../lib/workflow/preparation-checks.js";
import { byPriority } from "../lib/workflow/work-queue.js";
import { ServiceError } from "../services/errors.js";
import { permissionsOf } from "./permissions.js";
import { createPreparation } from "./records.js";

/*
 * The preparation and review part of the mock server. Nothing is filed and no
 * signature is collected. Reading a case first compares every decision with
 * the evidence of today, so changed evidence always sends its checks back.
 */
export function createPreparationOperations({
  store,
  parse,
  paginate,
  includes,
  allow,
  log,
  getUserId,
  openCase,
  getCaseDetails,
  checkAssignee,
  checkContact,
  presentEngagement,
  staffName,
  tasks,
  getSignatures,
}) {
  const recordOf = (engagementId) =>
    store
      .all("preparations")
      .find((item) => item.engagementId === engagementId);

  const addEvent = (record, event, values) =>
    record.history.push({
      event,
      checkKey: null,
      detail: null,
      note: null,
      evidence: null,
      revision: record.revision,
      at: new Date().toISOString(),
      actorId: getUserId(),
      ...values,
    });

  const deriveChecks = (engagement, record) =>
    getPreparationChecks({
      ...getCaseDetails(engagement),
      engagement,
      revision: record?.revision ?? 1,
      workingFile: record?.workingFile ?? null,
    });

  /*
   * The preparation and its checks, up to date. A decision that was made on
   * other evidence no longer counts. If the work was already in review or
   * approved, it goes back to the preparer as a new revision.
   */
  function open(engagement) {
    let record = recordOf(engagement.id);
    if (
      !record &&
      !engagement.closedAt &&
      ["in_progress", "awaiting_reply"].includes(engagement.stage)
    ) {
      record = store.insert(
        "preparations",
        createPreparation(engagement.id, { history: [] }),
      );
      addEvent(record, "started");
    }
    let derived = deriveChecks(engagement, record);
    if (!record) return { record: null, checks: derived };
    // Finished work keeps the decisions it was finished with.
    if (!engagement.closedAt) {
      const outdated = derived.filter(({ key, evidence }) => {
        const decision = record.checks[key];
        // Decisions that came with the fictional records.
        if (decision?.stamp === null) decision.stamp = evidence.stamp;
        return (
          decision && isConfirmed(decision) && decision.stamp !== evidence.stamp
        );
      });
      if (outdated.length) {
        const next = structuredClone(record);
        for (const { key } of outdated) {
          addEvent(next, "evidence_changed", { checkKey: key, actorId: null });
          next.checks[key] = { decision: "changed" };
        }
        if (next.state !== "preparing") startRevision(next);
        record = store.update("preparations", next);
        derived = deriveChecks(engagement, record);
      }
    }
    const checks = derived.map((item) => ({
      ...item,
      decision: null,
      reason: null,
      note: null,
      ...record.checks[item.key],
    }));
    return { record, checks };
  }

  // Approval and authorization belong to the revision they were given for. A
  // request to sign it is superseded, so nobody has to settle it any more.
  function startRevision(record) {
    getSignatures().closeTasks(record.engagementId);
    record.state = "preparing";
    record.revision += 1;
    record.submittedBy = null;
    record.submittedAt = null;
    record.reviewerId = null;
    record.approval = null;
    record.authorization = null;
    // The working file must be attached again for the new revision.
    record.workingFile = null;
    if (record.checks.summary) record.checks.summary = { decision: "changed" };
  }

  // Everyone whose work would be judged by the review.
  const preparersOf = (record) =>
    new Set(
      [
        record.submittedBy,
        record.workingFile?.by,
        ...Object.values(record.checks).map(({ by }) => by),
      ].filter(Boolean),
    );
  const reviewersFor = (record) => {
    const preparers = preparersOf(record);
    return store
      .all("staffUsers")
      .filter(
        ({ id, active, roles }) =>
          active &&
          !preparers.has(id) &&
          roles.some((role) => permissionsOf(role).includes("cases.review")),
      )
      .map(({ id, displayName }) => ({ id, displayName }));
  };
  const person = (id) => (id ? { id, displayName: staffName(id) } : null);

  const summarizeCase = (engagement) => {
    const { record, checks } = open(engagement);
    const signature = getSignatures().getVerified(engagement);
    const state = getPreparationState({ record, engagement, signature });
    return {
      state,
      revision: record?.revision ?? null,
      confirmed: checks.filter(isConfirmed).length,
      flagged: checks.filter(isFlagged).length,
      total: checks.length,
      reviewer: person(record?.reviewerId),
      filingStatus: getFilingStatus(engagement, state),
      // Why no signature can authorize this return yet, or null.
      filingGap: filesWithCra(engagement.service)
        ? getSignatures().getGap(engagement)
        : null,
    };
  };

  function present(engagement) {
    const { record, checks } = open(engagement);
    const userId = getUserId();
    return {
      engagementId: engagement.id,
      ...summarizeCase(engagement),
      version: record?.version ?? null,
      checks: checks.map(({ by, stamp, followUpId, ...item }) => ({
        ...item,
        decidedBy: staffName(by),
      })),
      readyForReview: Boolean(record) && isReadyForReview(checks),
      needsAuthorization: filesWithCra(engagement.service),
      workingFile: record?.workingFile && {
        name: record.workingFile.name,
        revision: record.workingFile.revision,
      },
      reviewers: record ? reviewersFor(record) : [],
      // The server decides who may approve. The screen only explains it.
      mayReview:
        record?.state === "in_review" &&
        record.reviewerId === userId &&
        !preparersOf(record).has(userId),
      submittedBy: person(record?.submittedBy),
      submittedAt: record?.submittedAt ?? null,
      approval: record?.approval && {
        ...record.approval,
        by: staffName(record.approval.by),
      },
      authorization: isAuthorized(
        record,
        getSignatures().getVerified(engagement),
      )
        ? {
            ...record.authorization,
            recordedBy: staffName(record.authorization.recordedBy),
          }
        : null,
      // An earlier record that no longer counts, or never had evidence.
      hasInvalidAuthorization:
        record?.state === "approved" &&
        Boolean(record.authorization?.recordedAt) &&
        !isAuthorized(record, getSignatures().getVerified(engagement)),
      history: (record?.history ?? [])
        .map(({ actorId, checkKey, ...entry }) => ({
          ...entry,
          checkKey,
          checkLabel: checks.find(({ key }) => key === checkKey)?.label ?? null,
          actorName: staffName(actorId),
        }))
        .toReversed(),
    };
  }

  /*
   * For a change: the permission, an open case that is being worked on, the
   * latest version and the expected step. Returns a copy to edit.
   */
  function edit({ engagementId, version }, permission, ...states) {
    allow(permission);
    const engagement = openCase(engagementId);
    const { record, checks } = open(engagement);
    if (!record || engagement.stage !== "in_progress")
      throw new ServiceError("conflict");
    if (record.version !== version) throw new ServiceError("stale_record");
    if (!states.includes(record.state)) throw new ServiceError("conflict");
    return { engagement, record: structuredClone(record), checks };
  }
  function saveChanges(engagement, record) {
    store.update("preparations", record);
    return present(engagement);
  }
  const refuse = (field, message) => {
    throw new ServiceError("validation_failed", {
      fields: { [field]: message },
    });
  };
  const record = (kind, { customerId, id }, subject = null) =>
    log(kind, customerId, id, { subject });

  // The flag of a check is also a task, with an owner and a date.
  function closeTask(decision) {
    const task = store
      .all("followUps")
      .find(({ id }) => id === decision?.followUpId);
    if (task?.status === "open") tasks.close(task);
  }
  function addTask(engagement, check, kind, { assignedTo, dueOn }) {
    if (dueOn < getToday()) refuse("dueOn", "Choose today or a later date.");
    checkAssignee(assignedTo);
    const task = tasks.add({
      customerId: engagement.customerId,
      engagementId: engagement.id,
      task: `${kind === "correction" ? "Correct" : "Follow up"}: ${check.label}`,
      checkKey: check.key,
      dueOn,
      assignedTo,
    });
    record("follow_up_scheduled", engagement, task.task);
    return task.id;
  }
  const findCheck = (checks, checkKey) =>
    checks.find(({ key }) => key === checkKey) ??
    refuse("checkKey", "Choose a check of this case.");

  const listCases = () =>
    store
      .all("engagements")
      .filter(({ closedAt }) => !closedAt)
      .map((engagement) => ({
        engagement,
        item: presentEngagement(engagement),
      }))
      .filter(
        ({ item }) =>
          item.status === "ready" ||
          ["in_progress", "awaiting_reply"].includes(item.stage),
      )
      .map(({ item }) => item);
  const countViews = (items) =>
    Object.fromEntries(
      preparationViews.map((view) => [
        view,
        items.filter(({ preparation }) =>
          isInPreparationView(view, preparation.state),
        ).length,
      ]),
    );

  const operations = {
    // Cases that are ready to start, in progress or approved.
    list(input) {
      const { search, view, ...page } = parse(listPreparationsSchema, input);
      const items = listCases().filter((item) =>
        includes(
          [
            item.customer.displayName,
            item.customer.reference,
            item.reference,
            serviceLabels[item.service],
          ],
          search,
        ),
      );
      return {
        ...paginate(
          items
            .filter(({ preparation }) =>
              isInPreparationView(view, preparation.state),
            )
            .toSorted(byPriority),
          page,
        ),
        viewCounts: countViews(items),
      };
    },
    get: ({ engagementId }) => present(store.find("engagements", engagementId)),

    // A decision about one check, on the evidence that was on screen.
    decide(input) {
      const values = parse(decideCheckSchema, input);
      const { engagement, record, checks } = edit(
        values,
        "cases.prepare",
        "preparing",
      );
      const check = findCheck(checks, values.checkKey);
      if (check.evidence.stamp !== values.stamp)
        throw new ServiceError("stale_record");
      const { decision } = values;
      const previous = record.checks[check.key];
      const evidence = {
        source: check.evidence.source,
        facts: check.evidence.facts,
        documents: check.evidence.documents,
      };
      if (decision === "confirmed") {
        if (check.blockers.length) refuse("checkKey", check.blockers[0]);
        if (isFlagged(check) && !values.resolution)
          refuse("resolution", "Describe how this was resolved.");
        closeTask(previous);
        record.checks[check.key] = {
          decision,
          by: getUserId(),
          at: new Date().toISOString(),
          stamp: values.stamp,
        };
        addEvent(record, decision, {
          checkKey: check.key,
          note: values.resolution || null,
          evidence,
        });
      } else {
        const followUpId = addTask(engagement, check, decision, values);
        closeTask(previous);
        record.checks[check.key] = {
          decision,
          reason: values.reason,
          note: values.note || null,
          by: getUserId(),
          at: new Date().toISOString(),
          followUpId,
        };
        addEvent(record, decision, {
          checkKey: check.key,
          detail: values.reason,
          note: values.note || null,
          evidence,
        });
      }
      return saveChanges(engagement, record);
    },

    // A sample name stands in for the file that the preparer worked in.
    attachWorkingFile(input) {
      const { engagement, record } = edit(
        parse(changePreparationSchema, input),
        "cases.prepare",
        "preparing",
      );
      const name = `${engagement.reference}_working_file_r${record.revision}.pdf`;
      record.workingFile = {
        name,
        revision: record.revision,
        by: getUserId(),
      };
      addEvent(record, "working_file", {
        checkKey: "summary",
        detail: name,
      });
      return saveChanges(engagement, record);
    },

    submit(input) {
      const values = parse(submitPreparationSchema, input);
      const {
        engagement,
        record: next,
        checks,
      } = edit(values, "cases.prepare", "preparing");
      if (!isReadyForReview(checks)) throw new ServiceError("conflict");
      next.submittedBy = getUserId();
      if (!reviewersFor(next).some(({ id }) => id === values.reviewerId))
        refuse("reviewerId", "Choose someone who did not prepare this case.");
      next.state = "in_review";
      next.submittedAt = new Date().toISOString();
      next.reviewerId = values.reviewerId;
      addEvent(next, "submitted", { detail: staffName(values.reviewerId) });
      record("preparation_submitted", engagement);
      return saveChanges(engagement, next);
    },

    // Only the chosen reviewer, and never someone who prepared the work.
    approve(input) {
      const values = parse(approvePreparationSchema, input);
      const {
        engagement,
        record: next,
        checks,
      } = edit(values, "cases.review", "in_review");
      checkReviewer(next);
      if (values.revision !== next.revision || !isReadyForReview(checks))
        throw new ServiceError("stale_record");
      next.state = "approved";
      next.approval = {
        by: getUserId(),
        at: new Date().toISOString(),
        revision: next.revision,
      };
      addEvent(next, "approved");
      record("preparation_approved", engagement);
      return saveChanges(engagement, next);
    },
    // Back to the preparer, with the check to correct. Approved work that
    // turns out to be wrong comes back the same way.
    sendBack(input) {
      const values = parse(returnPreparationSchema, input);
      const {
        engagement,
        record: next,
        checks,
      } = edit(values, "cases.review", "in_review", "approved");
      const reopening = next.state === "approved";
      if (!reopening) checkReviewer(next);
      const check = findCheck(checks, values.checkKey);
      const { reason, dueOn } = values;
      const assignedTo = next.submittedBy ?? getUserId();
      const followUpId = addTask(engagement, check, "correction", {
        assignedTo,
        dueOn,
      });
      addEvent(next, reopening ? "reopened" : "returned", {
        checkKey: check.key,
        detail: reason,
        note: values.note || null,
      });
      startRevision(next);
      next.checks[check.key] = {
        decision: "correction",
        reason,
        note: values.note || null,
        by: next.checks[check.key]?.by ?? assignedTo,
        at: new Date().toISOString(),
        followUpId,
      };
      record("preparation_returned", engagement, check.label);
      return saveChanges(engagement, next);
    },
  };
  function authorize(engagement, next, { signatureId, method, signedOn }) {
    next.authorization = {
      signatureId,
      revision: next.revision,
      method,
      signedOn,
      recordedAt: new Date().toISOString(),
      recordedBy: getUserId(),
    };
    addEvent(next, "authorization_recorded", { detail: method });
    record("authorization_recorded", engagement);
    return saveChanges(engagement, next);
  }

  function checkReviewer(record) {
    const userId = getUserId();
    if (record.reviewerId !== userId || preparersOf(record).has(userId))
      throw new ServiceError("forbidden");
  }

  return {
    operations,
    summarizeCase,
    // The approved revision of today, or null.
    getApproval(engagement) {
      const { record } = open(engagement);
      return record?.state === "approved"
        ? { revision: record.approval.revision }
        : null;
    },
    // The only way to authorize a return: after staff checked the evidence of a
    // signature. Nothing on the staff side can call it directly.
    recordSignature: (engagement, values) =>
      authorize(engagement, structuredClone(open(engagement).record), values),
    /*
     * For demonstrations only: the same case after its preparation and review
     * by two colleagues, so that signing can be shown at once.
     */
    approveSample(engagementId, preparerId, reviewerId) {
      const engagement = store.find("engagements", engagementId);
      const { record, checks } = open(engagement);
      if (record.state === "approved") return;
      const at = new Date().toISOString();
      const next = structuredClone(record);
      next.workingFile = {
        name: `${engagement.reference}_working_file_r${record.revision}.pdf`,
        revision: record.revision,
        by: preparerId,
      };
      store.update("preparations", next);
      const current = structuredClone(recordOf(engagementId));
      for (const { key, evidence } of deriveChecks(engagement, current))
        current.checks[key] = {
          decision: "confirmed",
          by: preparerId,
          at,
          stamp: evidence.stamp,
        };
      Object.assign(current, {
        state: "approved",
        submittedBy: preparerId,
        submittedAt: at,
        reviewerId,
        approval: { by: reviewerId, at, revision: current.revision },
      });
      checks.forEach(({ key }) => closeTask(record.checks[key]));
      addEvent(current, "approved", { actorId: reviewerId });
      store.update("preparations", current);
    },
    countViews: () => countViews(listCases()),
  };
}
