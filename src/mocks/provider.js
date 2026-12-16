import {
  accessModes,
  dashboardMetrics,
  serviceTypes,
  workScopes,
  workViews,
} from "../lib/constants.js";
import { addDays, getDueWindow, getToday } from "../lib/dates.js";
import { serviceLabels } from "../lib/labels.js";
import {
  createAnswersSchema,
  createCustomerSchema,
  createEngagementSchema,
  listCustomersSchema,
  listEngagementsSchema,
  saveIntakeSchema,
  submitIntakeSchema,
  updateCurrentUserSchema,
  updateCustomerSchema,
  updateEngagementSchema,
  updateRequirementSchema,
} from "../lib/schemas.js";
import { getRequiredDocuments } from "../lib/workflow/documents.js";
import {
  findDuplicate,
  getStageAction,
  isServiceFor,
} from "../lib/workflow/engagements.js";
import { getIntakeQuestions } from "../lib/workflow/intake.js";
import { getEngagementStatus } from "../lib/workflow/status.js";
import { countView, isInView, sortWork } from "../lib/workflow/work-queue.js";
import { ServiceError, errorStatus } from "../services/errors.js";
import { tables as staffTables } from "./data/index.js";
import { currentUserId } from "./data/staff-users.js";
import {
  createCustomer,
  createEngagement,
  createInvoice,
  createRequirement,
  createSubmission,
} from "./records.js";
import { createStore } from "./store.js";

const DEFAULT_LATENCY = 120;

/*
 * Stands in for Developer 1's server: it validates, calculates status and
 * rejects stale changes. Its rules are assumptions, listed in
 * docs/API-CONTRACT.md.
 *
 * `settings` is read on every call:
 *   latency   delay in milliseconds
 *   failures  operations that should fail, such as
 *             { "engagements.list": "server_error" }
 */
export function createMockProvider(settings = {}, tables = staffTables) {
  const store = createStore(tables);

  function parse(schema, input) {
    const result = schema.safeParse(input);
    if (result.success) return result.data;
    const fields = {};
    for (const { path, message } of result.error.issues)
      fields[path.join(".") || "form"] ??= message;
    throw new ServiceError("validation_failed", { fields });
  }

  const paginate = (records, { cursor, limit }) => {
    const start = Number(cursor ?? 0);
    const end = start + limit;
    return {
      items: records.slice(start, end),
      nextCursor: end < records.length ? String(end) : null,
      totalCount: records.length,
    };
  };

  const nextNumber = (table) =>
    Math.max(
      ...store.all(table).map(({ reference }) => +reference.split("-")[1]),
    ) + 1;

  const includes = (values, search) =>
    values.join(" ").toLowerCase().includes(search.trim().toLowerCase());

  const submissionOf = (engagementId) =>
    store
      .all("intakeSubmissions")
      .find((item) => item.engagementId === engagementId);

  // The checklist for the current answers. Records for documents that no
  // longer apply are kept but not returned, so going back loses nothing.
  function requirementsOf({ id, service }) {
    const { answers } = submissionOf(id);
    return getRequiredDocuments({ service, answers }).map(({ key, label }) => {
      const record =
        store
          .all("documentRequirements")
          .find((item) => item.engagementId === id && item.key === key) ??
        store.insert("documentRequirements", createRequirement(id, key));
      return { ...record, label };
    });
  }

  const questionsOf = ({ service, taxYear }, context) =>
    getIntakeQuestions({ service, taxYear, context });

  function presentEngagement(engagement) {
    const customer = store.find("customers", engagement.customerId);
    const { answers, context, state } = submissionOf(engagement.id);
    const owner = store
      .all("staffUsers")
      .find(({ id }) => id === engagement.assignedTo);
    return {
      ...engagement,
      owner: owner ? { id: owner.id, displayName: owner.displayName } : null,
      status: getEngagementStatus({
        stage: engagement.stage,
        identityVerified: customer.identityVerified,
        intakeConfirmed: state === "submitted",
        onHold: engagement.onHold,
        questions: questionsOf(engagement, context),
        answers,
        requirementStatuses: requirementsOf(engagement).map(
          ({ status }) => status,
        ),
      }),
      customer: {
        id: customer.id,
        reference: customer.reference,
        displayName: customer.displayName,
        accessMode: customer.accessMode,
        identityVerified: customer.identityVerified,
      },
    };
  }

  const presentIntake = (submission) => ({
    ...submission,
    questions: questionsOf(
      store.find("engagements", submission.engagementId),
      submission.context,
    ),
  });

  function checkAssignee(id) {
    if (id && !store.all("staffUsers").some((user) => user.id === id))
      throw new ServiceError("validation_failed", {
        fields: { assignedTo: "Select a staff member." },
      });
  }

  function checkDuplicate(candidate) {
    const history = store
      .all("engagements")
      .filter((item) => item.customerId === candidate.customerId);
    const duplicate = findDuplicate(history, candidate);
    if (duplicate)
      throw new ServiceError("conflict", {
        fields: {
          [candidate.service === "personal_t1" ? "taxYear" : "periodStart"]:
            `This customer already has ${duplicate.reference} for it.`,
        },
      });
  }

  const openWork = () =>
    store
      .all("engagements")
      .filter(({ closedAt }) => !closedAt)
      .map(presentEngagement);

  const workContext = () => ({ today: getToday(), userId: currentUserId });

  function saveIntake(
    { engagementId, version, context, answers },
    { state, complete },
  ) {
    const engagement = store.find("engagements", engagementId);
    const submission = submissionOf(engagementId);
    const nextContext = { ...submission.context, ...context };
    const schema = createAnswersSchema(questionsOf(engagement, nextContext), {
      complete,
    });
    return presentIntake(
      store.update("intakeSubmissions", {
        id: submission.id,
        version,
        context: nextContext,
        answers: parse(schema, answers),
        state,
        submittedAt: state === "submitted" ? new Date().toISOString() : null,
      }),
    );
  }

  const byEngagement = (table, { engagementId }) =>
    store
      .all(table)
      .filter((item) => !engagementId || item.engagementId === engagementId);

  const handlers = {
    customers: {
      list(input) {
        const query = parse(listCustomersSchema, input);
        return paginate(
          store
            .all("customers")
            .filter(
              (item) =>
                (!query.accessMode || item.accessMode === query.accessMode) &&
                includes(
                  [item.displayName, item.reference, item.email, item.phone],
                  query.search,
                ),
            ),
          query,
        );
      },
      get: ({ id }) => store.find("customers", id),
      create(input) {
        const values = parse(createCustomerSchema, input);
        const number = nextNumber("customers");
        return store.insert(
          "customers",
          createCustomer(number, values.displayName, values),
        );
      },
      update: (input) =>
        store.update("customers", parse(updateCustomerSchema, input)),
    },

    engagements: {
      list(input) {
        const query = parse(listEngagementsSchema, input);
        const context = workContext();
        const items = store
          .all("engagements")
          .filter(
            (item) =>
              (query.includeClosed || !item.closedAt) &&
              ["customerId", "service", "taxYear"].every(
                (key) => !query[key] || item[key] === query[key],
              ) &&
              (!query.ownerId || item.assignedTo === query.ownerId) &&
              (!query.due ||
                getDueWindow(item.dueOn, context.today) === query.due),
          )
          .map(presentEngagement)
          .filter(
            (item) =>
              isInView(query.view, item, context) &&
              (!query.status || item.status === query.status) &&
              (!query.accessMode ||
                item.customer.accessMode === query.accessMode) &&
              includes(
                [
                  item.customer.displayName,
                  item.customer.reference,
                  item.reference,
                  serviceLabels[item.service],
                ],
                query.search,
              ),
          );
        const inScope = items.filter((item) =>
          isInView(query.scope, item, context),
        );
        return {
          ...paginate(sortWork(inScope, query), query),
          scopeCounts: Object.fromEntries(
            workScopes.map((scope) => [
              scope,
              countView(scope, items, context),
            ]),
          ),
        };
      },
      get: ({ id }) => presentEngagement(store.find("engagements", id)),
      create(input) {
        const values = parse(createEngagementSchema, input);
        const { type } = store.find("customers", values.customerId);
        if (!isServiceFor(values.service, type))
          throw new ServiceError("validation_failed", {
            fields: {
              service:
                type === "corporation"
                  ? "A personal T1 is for an individual."
                  : "A corporate T2 is for a corporation.",
            },
          });
        checkAssignee(values.assignedTo);
        checkDuplicate(values);
        const engagement = store.insert(
          "engagements",
          createEngagement(
            nextNumber("engagements"),
            values.customerId,
            values.service,
            values,
          ),
        );
        store.insert("intakeSubmissions", createSubmission(engagement));
        store.insert(
          "invoices",
          createInvoice(engagement, store.all("serviceOfferings")),
        );
        return presentEngagement(engagement);
      },
      update(input) {
        const changes = parse(updateEngagementSchema, input);
        checkAssignee(changes.assignedTo);
        const current = store.find("engagements", changes.id);
        checkDuplicate({ ...current, ...changes });
        if (changes.stage && changes.stage !== current.stage) {
          const { status } = presentEngagement(current);
          if (getStageAction(status)?.stage !== changes.stage)
            throw new ServiceError("validation_failed", {
              fields: { stage: "This step is not available yet." },
            });
        }
        return presentEngagement(store.update("engagements", changes));
      },
    },

    intake: {
      get({ engagementId }) {
        store.find("engagements", engagementId);
        return presentIntake(submissionOf(engagementId));
      },
      saveDraft: (input) =>
        saveIntake(parse(saveIntakeSchema, input), { state: "draft" }),
      submit(input) {
        const values = parse(submitIntakeSchema, input);
        return saveIntake(values, {
          state: "submitted",
          complete: !values.acceptIncomplete,
        });
      },
    },

    documentRequirements: {
      list: ({ engagementId }) => ({
        items: requirementsOf(store.find("engagements", engagementId)),
      }),
      update(input) {
        const changes = parse(updateRequirementSchema, input);
        const { engagementId } = store.find("documentRequirements", changes.id);
        store.update("documentRequirements", changes);
        return requirementsOf(store.find("engagements", engagementId)).find(
          ({ id }) => id === changes.id,
        );
      },
    },

    documents: {
      list: (input) => ({ items: byEngagement("documents", input) }),
    },
    invoices: {
      list: (input) => ({ items: byEngagement("invoices", input) }),
    },
    serviceOfferings: {
      list: () => ({ items: store.all("serviceOfferings") }),
    },
    staffUsers: {
      // Colleagues see a name and role, not the account details.
      list: () => ({
        items: store
          .all("staffUsers")
          .map(({ id, displayName, userType, roles, active }) => ({
            id,
            displayName,
            userType,
            roles,
            active,
          })),
      }),
    },

    currentUser: {
      get: () => store.find("staffUsers", currentUserId),
      update: (input) =>
        store.update("staffUsers", {
          ...parse(updateCurrentUserSchema, input),
          id: currentUserId,
        }),
    },

    dashboard: {
      getSummary() {
        const context = workContext();
        const items = openWork();
        const tally = (codes, codeOf) =>
          Object.fromEntries(
            codes.map((code) => [
              code,
              items.filter((item) => codeOf(item) === code).length,
            ]),
          );
        const metric = (view) => {
          const members = items.filter((item) => isInView(view, item, context));
          return {
            count: members.length,
            assignedToMe: countView("my_tasks", members, context),
            dueToday: countView("due_today", members, context),
            overdue: countView("overdue", members, context),
            staffAssisted: members.filter(
              ({ customer }) => customer.accessMode === "staff_assisted",
            ).length,
          };
        };
        return {
          asOf: context.today,
          metrics: Object.fromEntries(
            dashboardMetrics.map((view) => [view, metric(view)]),
          ),
          views: Object.fromEntries(
            workViews.map((view) => [view, countView(view, items, context)]),
          ),
          byService: tally(serviceTypes, ({ service }) => service),
          byAccessMode: tally(
            accessModes,
            ({ customer }) => customer.accessMode,
          ),
        };
      },
      // The last point is today's real count, so it matches the summary.
      getTrends() {
        const context = workContext();
        const items = openWork();
        const series = (view) => {
          const values = [
            ...(store.all("dailySnapshots")[view] ?? []),
            countView(view, items, context),
          ];
          return values.map((value, index) => ({
            date: addDays(context.today, index + 1 - values.length),
            value,
          }));
        };
        return {
          metrics: Object.fromEntries(
            dashboardMetrics.map((view) => [view, series(view)]),
          ),
        };
      },
    },
  };

  // Adds the delay and simulated failure, and copies everything in and out so
  // that a screen can never change a stored record directly.
  const operation =
    (name, handler) =>
    async (input, { signal } = {}) => {
      await wait(settings.latency ?? DEFAULT_LATENCY, signal);
      const failure = settings.failures?.[name];
      if (failure)
        throw new ServiceError(
          failure in errorStatus ? failure : "server_error",
        );
      return structuredClone(handler(structuredClone(input)));
    };

  const provider = Object.fromEntries(
    Object.entries(handlers).map(([entity, group]) => [
      entity,
      Object.fromEntries(
        Object.entries(group).map(([name, handler]) => [
          name,
          operation(`${entity}.${name}`, handler),
        ]),
      ),
    ]),
  );
  return { ...provider, reset: store.reset };
}

function wait(milliseconds, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const stop = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, milliseconds);
    signal?.addEventListener("abort", stop, { once: true });
  });
}

// Browser tests set this global to slow down or fail chosen operations.
export const provider = createMockProvider(
  (globalThis.__WADOTAX_MOCK__ ??= {}),
);
