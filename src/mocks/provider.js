import { serviceLabels } from "../lib/labels.js";
import {
  createAnswersSchema,
  createCustomerSchema,
  createEngagementSchema,
  listCustomersSchema,
  listEngagementsSchema,
  saveIntakeSchema,
  submitIntakeSchema,
  updateCustomerSchema,
  updateEngagementSchema,
  updateRequirementSchema,
} from "../lib/schemas.js";
import { getRequiredDocuments } from "../lib/workflow/documents.js";
import {
  getDefinitionVersion,
  getIntakeQuestions,
} from "../lib/workflow/intake.js";
import { getEngagementStatus } from "../lib/workflow/status.js";
import { ServiceError, errorStatus } from "../services/errors.js";
import { newRequirement } from "./data/document-requirements.js";
import { newInvoice } from "./data/invoices.js";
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
export function createMockProvider(settings = {}) {
  const store = createStore();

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
        store.insert("documentRequirements", newRequirement(id, key));
      return { ...record, label };
    });
  }

  const questionsOf = ({ service, taxYear }, context) =>
    getIntakeQuestions({ service, taxYear, context });

  function presentEngagement(engagement) {
    const customer = store.find("customers", engagement.customerId);
    const { answers, context, state } = submissionOf(engagement.id);
    return {
      ...engagement,
      status: getEngagementStatus({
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
        return store.insert("customers", {
          id: `cus_${number}`,
          reference: `C-${number}`,
          ...values,
          version: 1,
        });
      },
      update: (input) =>
        store.update("customers", parse(updateCustomerSchema, input)),
    },

    engagements: {
      list(input) {
        const query = parse(listEngagementsSchema, input);
        return paginate(
          store
            .all("engagements")
            .filter(
              (item) =>
                (query.includeClosed || !item.closedAt) &&
                ["customerId", "service", "taxYear"].every(
                  (key) => !query[key] || item[key] === query[key],
                ),
            )
            .map(presentEngagement)
            .filter(
              (item) =>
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
            ),
          query,
        );
      },
      get: ({ id }) => presentEngagement(store.find("engagements", id)),
      create(input) {
        const values = parse(createEngagementSchema, input);
        store.find("customers", values.customerId);
        checkAssignee(values.assignedTo);
        const number = nextNumber("engagements");
        const engagement = store.insert("engagements", {
          id: `eng_${number}`,
          reference: `WT-${number}`,
          ...values,
          closedAt: null,
          version: 1,
        });
        store.insert("intakeSubmissions", {
          id: `int_${number}`,
          engagementId: engagement.id,
          definitionVersion: getDefinitionVersion(
            values.service,
            values.taxYear,
          ),
          state: "draft",
          context: { hasPriorReturn: false, priorSinTemporary: false },
          answers: {},
          submittedAt: null,
          version: 1,
        });
        store.insert("invoices", newInvoice(engagement));
        return presentEngagement(engagement);
      },
      update(input) {
        const changes = parse(updateEngagementSchema, input);
        checkAssignee(changes.assignedTo);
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
      list: () => ({ items: store.all("staffUsers") }),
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
