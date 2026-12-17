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
  createCommunicationSchema,
  createCustomerSchema,
  createEngagementSchema,
  createFollowUpSchema,
  createNoteSchema,
  customerFields,
  findMatchesSchema,
  customerPositionSchema,
  listActivitySchema,
  listCustomersSchema,
  listEngagementsSchema,
  requestDocumentsSchema,
  saveIntakeSchema,
  submitIntakeSchema,
  updateCurrentUserSchema,
  updateCustomerSchema,
  updateEngagementSchema,
  updateRequirementSchema,
} from "../lib/schemas.js";
import {
  findSharedDetails,
  getContactBlock,
  maskEmail,
  maskPhone,
} from "../lib/workflow/contact.js";
import { getRequiredDocuments } from "../lib/workflow/documents.js";
import {
  findDuplicate,
  getStageAction,
  isServiceFor,
  usesPeriod,
} from "../lib/workflow/engagements.js";
import { getIntakeQuestions } from "../lib/workflow/intake.js";
import { getEngagementStatus } from "../lib/workflow/status.js";
import { countView, isInView, sortWork } from "../lib/workflow/work-queue.js";
import { ServiceError, errorStatus } from "../services/errors.js";
import { tables as staffTables } from "./data/index.js";
import { currentUserId } from "./data/staff-users.js";
import { permissionsOf } from "./permissions.js";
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
  // The role to preview, or null for the person's own role.
  let previewedRole = null;
  const completed = new Map();

  const currentRole = () =>
    previewedRole ?? store.find("staffUsers", currentUserId).roles[0];
  function allow(permission) {
    if (!permissionsOf(currentRole()).includes(permission))
      throw new ServiceError("forbidden");
  }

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
      0,
      ...store.all(table).map(({ reference }) => +reference.split("-")[1]),
    ) + 1;

  const includes = (values, search) =>
    values.join(" ").toLowerCase().includes(search.trim().toLowerCase());

  // Phone numbers are found with or without their dashes.
  const digitsOf = (text) => text.replace(/\D/g, "");
  const matchesCustomer = (item, search) =>
    includes(
      [item.displayName, item.reference, item.email, item.phone],
      search,
    ) ||
    (/^[\d\s()+-]{4,}$/.test(search.trim()) &&
      digitsOf(item.phone ?? "").includes(digitsOf(search)));
  const findCustomers = ({ search, ...filters }) =>
    store
      .all("customers")
      .filter(
        (item) =>
          Object.entries(filters).every(
            ([key, value]) => !value || item[key] === value,
          ) && matchesCustomer(item, search),
      );

  // Lists show just enough to tell similar names apart.
  const presentListed = ({ email, phone, ...customer }) => ({
    ...customer,
    emailHint: maskEmail(email),
    phoneHint: maskPhone(phone),
    openEngagements: store
      .all("engagements")
      .filter((item) => item.customerId === customer.id && !item.closedAt)
      .length,
  });

  const organizationOf = (id) =>
    store.all("organizations").find((item) => item.id === id) ?? null;
  const ownCompanyOf = (customerId) =>
    store.all("organizations").find((item) => item.customerId === customerId);

  const summaryOf = (engagementId) => {
    if (!engagementId) return null;
    const { id, reference, service, taxYear, closedAt, organizationId } =
      store.find("engagements", engagementId);
    const organization = organizationOf(organizationId);
    return { id, reference, service, taxYear, closedAt, organization };
  };
  const staffName = (id) =>
    store.all("staffUsers").find((user) => user.id === id)?.displayName ?? null;

  // Adds one entry to the customer's history.
  const log = (kind, customerId, engagementId, values) =>
    store.insert("activities", {
      id: `act_${store.all("activities").length + 1}`,
      customerId,
      engagementId,
      kind,
      direction: null,
      subject: null,
      body: null,
      actorId: currentUserId,
      occurredAt: new Date().toISOString(),
      ...values,
    });
  const presentActivity = (item) => ({
    ...item,
    actorName: staffName(item.actorId),
    engagement: summaryOf(item.engagementId),
  });
  const presentFollowUp = (item) => ({
    ...item,
    ownerName: staffName(item.assignedTo),
    engagement: summaryOf(item.engagementId),
  });

  // An entry may only refer to the customer's own work.
  function checkOwnership({ customerId, engagementId }) {
    const customer = store.find("customers", customerId);
    if (
      engagementId &&
      store.find("engagements", engagementId).customerId !== customerId
    )
      throw new ServiceError("validation_failed", {
        fields: { engagementId: "Choose one of this customer's services." },
      });
    return customer;
  }
  function checkContact(customer, channel) {
    const reason = getContactBlock(customer, channel);
    if (reason)
      throw new ServiceError("contact_blocked", {
        fields: { channel: reason },
      });
  }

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
      return {
        ...record,
        label,
        documents: store
          .all("documents")
          .filter((item) => record.documentIds.includes(item.id)),
        engagement: summaryOf(id),
      };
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
      organization: organizationOf(engagement.organizationId),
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

  // Completed work is a record of what was done, so it stays as it is.
  function checkOpen({ closedAt }) {
    if (closedAt) throw new ServiceError("conflict");
  }

  function checkAssignee(id) {
    if (
      id &&
      !store.all("staffUsers").some((user) => user.id === id && user.active)
    )
      throw new ServiceError("validation_failed", {
        fields: { assignedTo: "Select a staff member." },
      });
  }

  function checkDuplicate(candidate) {
    const duplicate = findDuplicate(store.all("engagements"), candidate);
    if (duplicate)
      throw new ServiceError("conflict", {
        fields: {
          [candidate.service === "personal_t1" ? "taxYear" : "periodStart"]:
            // Another person's work for the same company is not described.
            duplicate.customerId === candidate.customerId
              ? `This customer already has ${duplicate.reference} for it.`
              : "This company already has work for these dates. Ask a supervisor to review it.",
        },
      });
  }

  /*
   * The company that new work belongs to. A corporation works for itself. A
   * person may only start work for a company whose membership staff verified,
   * and not for one that has its own customer record.
   */
  function resolveOrganization({ customerId, organizationId, service }, type) {
    const refuse = (message) => {
      throw new ServiceError("validation_failed", {
        fields: { organizationId: message },
      });
    };
    const own = ownCompanyOf(customerId)?.id ?? null;
    if (type === "corporation") {
      if (organizationId && organizationId !== own)
        refuse("Choose this company's own record.");
      return usesPeriod(service) ? own : null;
    }
    if (!organizationId) return null;
    if (!usesPeriod(service)) refuse("This service belongs to a person.");
    const isMember = store
      .all("memberships")
      .some(
        (item) =>
          item.customerId === customerId &&
          item.organizationId === organizationId &&
          item.verified,
      );
    // The same answer for an unknown company, so that nothing is revealed.
    if (!isMember) refuse("Verify this person's authority for the company.");
    if (organizationOf(organizationId).customerId)
      refuse("Start this service on the company's own record.");
    return organizationId;
  }

  const findMatches = (details) =>
    store
      .all("customers")
      .map((customer) => ({
        customer,
        matchedOn: findSharedDetails(details, customer),
      }))
      .filter(({ matchedOn }) => matchedOn.length);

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

  const presentMe = (user) => ({
    ...user,
    roles: [currentRole()],
    permissions: permissionsOf(currentRole()),
  });

  const byEngagement = (table, { engagementId }) =>
    store
      .all(table)
      .filter((item) => !engagementId || item.engagementId === engagementId);

  const handlers = {
    customers: {
      list(input) {
        const query = parse(listCustomersSchema, input);
        const { cursor, limit, ...filters } = query;
        const result = paginate(findCustomers(filters), { cursor, limit });
        return { ...result, items: result.items.map(presentListed) };
      },
      get: ({ id }) => store.find("customers", id),
      // The neighbours of one customer in a list, for "1 of 24".
      getPosition(input) {
        const { id, ...filters } = parse(customerPositionSchema, input);
        store.find("customers", id);
        let items = findCustomers(filters);
        // Opened from somewhere else: use the whole list.
        if (!items.some((item) => item.id === id))
          items = store.all("customers");
        const index = items.findIndex((item) => item.id === id);
        return {
          position: index + 1,
          totalCount: items.length,
          previousId: items[index - 1]?.id ?? null,
          nextId: items[index + 1]?.id ?? null,
        };
      },
      // Existing customers who share a name, phone or email with a new one.
      findMatches(input) {
        allow("customers.manage");
        return {
          items: findMatches(parse(findMatchesSchema, input)).map(
            ({ customer, matchedOn }) => ({
              ...presentListed(customer),
              matchedOn,
            }),
          ),
        };
      },
      create(input) {
        allow("customers.manage");
        const { reviewedMatches, ...values } = parse(
          createCustomerSchema,
          input,
        );
        // Someone else may have added the same person a moment ago.
        if (
          reviewedMatches &&
          findMatches(values).some(
            ({ customer }) => !reviewedMatches.includes(customer.id),
          )
        )
          throw new ServiceError("conflict", {
            fields: { matches: "Check the possible matches." },
          });
        const customer = store.insert(
          "customers",
          createCustomer(nextNumber("customers"), values.displayName, {
            ...values,
            firstChannel: values.firstChannel ?? "phone",
            customerSince: Number(getToday().slice(0, 4)),
          }),
        );
        if (customer.type === "corporation") {
          const number = String(nextNumber("organizations")).padStart(3, "0");
          store.insert("organizations", {
            id: `org_${number}`,
            reference: `ORG-${number}`,
            displayName: customer.displayName,
            fiscalYearEnd: null,
            customerId: customer.id,
          });
        }
        return customer;
      },
      update(input) {
        const values = parse(updateCustomerSchema, input);
        const before = structuredClone(store.find("customers", values.id));
        const changed = (key) => key in values && values[key] !== before[key];
        if (changed("accessMode")) allow("customers.change_access");
        const details = Object.keys(customerFields).filter(
          (key) => key !== "accessMode",
        );
        if (details.some(changed)) allow("customers.manage");
        const after = store.update("customers", values);
        if (changed("accessMode"))
          log("access_changed", after.id, null, { subject: after.accessMode });
        if (changed("preferredLanguage") || changed("preferredChannel"))
          log("preferences_updated", after.id, null);
        return after;
      },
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
        allow("engagements.create");
        const values = parse(createEngagementSchema, input);
        const { type } = store.find("customers", values.customerId);
        values.organizationId = resolveOrganization(values, type);
        if (!isServiceFor(values.service, type) && !values.organizationId)
          throw new ServiceError("validation_failed", {
            fields: {
              service:
                type === "corporation"
                  ? "A personal T1 is for an individual."
                  : "A corporate T2 is for a corporation.",
            },
          });
        checkAssignee(values.assignedTo);
        // Giving work to someone else, or marking it urgent, needs the same
        // permission here as later. A CRA notice is urgent by nature.
        if (values.assignedTo && values.assignedTo !== currentUserId)
          allow("engagements.reassign");
        if (values.priority === "urgent" && values.service !== "cra_letter")
          allow("engagements.set_priority");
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
        log("engagement_opened", engagement.customerId, engagement.id);
        return presentEngagement(engagement);
      },
      update(input) {
        const changes = parse(updateEngagementSchema, input);
        checkAssignee(changes.assignedTo);
        const current = store.find("engagements", changes.id);
        checkOpen(current);
        const changed = (key) =>
          key in changes && changes[key] !== current[key];
        const reassigned = changed("assignedTo");
        if (reassigned) allow("engagements.reassign");
        if (changed("priority")) allow("engagements.set_priority");
        const others = Object.keys(changes).filter(
          (key) => !["id", "version", "assignedTo", "priority"].includes(key),
        );
        if (others.some(changed)) allow("engagements.update");
        checkDuplicate({ ...current, ...changes });
        if (changes.stage && changes.stage !== current.stage) {
          const { status } = presentEngagement(current);
          if (getStageAction(status)?.stage !== changes.stage)
            throw new ServiceError("validation_failed", {
              fields: { stage: "This step is not available yet." },
            });
        }
        const saved = store.update("engagements", changes);
        log(
          reassigned ? "engagement_assigned" : "engagement_updated",
          saved.customerId,
          saved.id,
          { subject: reassigned ? staffName(saved.assignedTo) : null },
        );
        return presentEngagement(saved);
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
      // For one engagement, or for all of a customer's open work.
      list({ engagementId, customerId }) {
        if (engagementId)
          return {
            items: requirementsOf(store.find("engagements", engagementId)),
          };
        store.find("customers", customerId);
        return {
          items: store
            .all("engagements")
            .filter((item) => item.customerId === customerId && !item.closedAt)
            .flatMap(requirementsOf),
        };
      },
      update(input) {
        const changes = parse(updateRequirementSchema, input);
        allow("documents.review");
        const { engagementId } = store.find("documentRequirements", changes.id);
        const engagement = store.find("engagements", engagementId);
        checkOpen(engagement);
        store.update("documentRequirements", changes);
        const saved = requirementsOf(engagement).find(
          ({ id }) => id === changes.id,
        );
        const kind = {
          received: "document_received",
          accepted: "document_reviewed",
        }[changes.status];
        if (kind)
          log(kind, engagement.customerId, engagementId, {
            subject: saved?.label,
          });
        return saved;
      },
      // Asks the customer for missing documents by email. Nothing is sent.
      request(input) {
        allow("documents.request");
        const { engagementId, keys, message } = parse(
          requestDocumentsSchema,
          input,
        );
        const engagement = store.find("engagements", engagementId);
        checkOpen(engagement);
        checkContact(store.find("customers", engagement.customerId), "email");
        const wanted = requirementsOf(engagement).filter(
          ({ key, status }) => keys.includes(key) && status === "missing",
        );
        if (wanted.length !== keys.length)
          throw new ServiceError("validation_failed", {
            fields: { keys: "Choose documents that are still missing." },
          });
        for (const { id, version } of wanted)
          store.update("documentRequirements", {
            id,
            version,
            requestedAt: new Date().toISOString(),
          });
        log("file_request", engagement.customerId, engagementId, {
          direction: "outbound",
          subject: wanted.map(({ label }) => label).join(", "),
          body: message || null,
        });
        return { items: requirementsOf(engagement) };
      },
    },

    documents: {
      list: (input) => ({ items: byEngagement("documents", input) }),
    },
    invoices: {
      list({ customerId, ...input }) {
        allow("billing.view");
        return {
          items: byEngagement("invoices", input)
            .filter((item) => !customerId || item.customerId === customerId)
            .map((item) => ({
              ...item,
              engagement: summaryOf(item.engagementId),
            })),
        };
      },
    },

    activity: {
      list(input) {
        const query = parse(listActivitySchema, input);
        store.find("customers", query.customerId);
        const result = paginate(
          store
            .all("activities")
            .filter(
              (item) =>
                item.customerId === query.customerId &&
                (!query.engagementId ||
                  item.engagementId === query.engagementId) &&
                (!query.kinds || query.kinds.includes(item.kind)),
            ),
          query,
        );
        return { ...result, items: result.items.map(presentActivity) };
      },
    },
    notes: {
      create(input) {
        allow("notes.create");
        const { customerId, engagementId, body } = parse(
          createNoteSchema,
          input,
        );
        checkOwnership({ customerId, engagementId });
        return presentActivity(log("note", customerId, engagementId, { body }));
      },
    },
    // Records what was said. The mock never calls or sends anything.
    communications: {
      create(input) {
        allow("customers.contact");
        const { channel, customerId, engagementId, subject, body } = parse(
          createCommunicationSchema,
          input,
        );
        checkContact(checkOwnership({ customerId, engagementId }), channel);
        return presentActivity(
          log(channel, customerId, engagementId, {
            direction: "outbound",
            subject,
            body,
          }),
        );
      },
    },
    followUps: {
      list: ({ customerId, engagementId }) => ({
        items: store
          .all("followUps")
          .filter(
            (item) =>
              item.status === "open" &&
              (!customerId || item.customerId === customerId) &&
              (!engagementId || item.engagementId === engagementId),
          )
          .toSorted((a, b) => a.dueOn.localeCompare(b.dueOn))
          .map(presentFollowUp),
      }),
      create(input) {
        allow("follow_ups.manage");
        const values = parse(createFollowUpSchema, input);
        checkOwnership(values);
        if (values.dueOn < getToday())
          throw new ServiceError("validation_failed", {
            fields: { dueOn: "Choose today or a later date." },
          });
        const followUp = store.insert("followUps", {
          id: `fol_${store.all("followUps").length + 1}`,
          ...values,
          status: "open",
          assignedTo: currentUserId,
          completedAt: null,
          version: 1,
        });
        log("follow_up_scheduled", values.customerId, values.engagementId, {
          subject: values.task,
        });
        return presentFollowUp(followUp);
      },
      complete({ id, version }) {
        allow("follow_ups.manage");
        const saved = store.update("followUps", {
          id,
          version,
          status: "done",
          completedAt: new Date().toISOString(),
        });
        log("follow_up_completed", saved.customerId, saved.engagementId, {
          subject: saved.task,
        });
        return presentFollowUp(saved);
      },
    },
    relationships: {
      list({ customerId }) {
        store.find("customers", customerId);
        const nameOf = (id) => {
          const { reference, displayName } = store.find("customers", id);
          return { id, reference, displayName };
        };
        const companies = store.all("organizations");
        const ownCompany = companies.find(
          (item) => item.customerId === customerId,
        );
        return {
          people: store
            .all("relationships")
            .filter(({ customerIds }) => customerIds.includes(customerId))
            .map(({ id, kind, authorized, customerIds }) => ({
              id,
              kind,
              authorized,
              customer: nameOf(customerIds.find((item) => item !== customerId)),
            })),
          organizations: store
            .all("memberships")
            .filter((item) => item.customerId === customerId)
            .map(({ id, role, verified, organizationId }) => ({
              id,
              role,
              verified,
              organization: companies.find(
                (item) => item.id === organizationId,
              ),
            })),
          // For a company's own record: the people who act for it.
          company: ownCompany
            ? {
                ...ownCompany,
                members: store
                  .all("memberships")
                  .filter((item) => item.organizationId === ownCompany.id)
                  .map(({ id, role, verified, ...item }) => ({
                    id,
                    role,
                    verified,
                    customer: nameOf(item.customerId),
                  })),
              }
            : null,
        };
      },
    },
    tickets: {
      list: ({ customerId }) => ({
        items: store
          .all("tickets")
          .filter((item) => item.customerId === customerId)
          .map((item) => ({ ...item, ownerName: staffName(item.assignedTo) })),
      }),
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
      get: () => presentMe(store.find("staffUsers", currentUserId)),
      update: (input) =>
        presentMe(
          store.update("staffUsers", {
            ...parse(updateCurrentUserSchema, input),
            id: currentUserId,
          }),
        ),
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
    async (input, { signal, idempotencyKey } = {}) => {
      await wait(settings.latency ?? DEFAULT_LATENCY, signal);
      const failure = settings.failures?.[name];
      if (failure)
        throw new ServiceError(
          failure in errorStatus ? failure : "server_error",
        );
      const key = idempotencyKey && `${name} ${idempotencyKey}`;
      if (completed.has(key)) return structuredClone(completed.get(key));
      const result = structuredClone(handler(structuredClone(input)));
      if (key) completed.set(key, result);
      return result;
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
  return {
    ...provider,
    previewRole: (role) => {
      previewedRole = role;
    },
    reset() {
      store.reset();
      completed.clear();
      previewedRole = null;
    },
  };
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
