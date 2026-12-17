import { createPracticeOperations } from "./practice-operations.js";
import { createReportOperations } from "./report-operations.js";
import { createRelationshipOperations } from "./relationship-operations.js";
import {
  accessModes,
  billingKinds,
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
  createNoteSchema,
  customerFields,
  findMatchesSchema,
  customerPositionSchema,
  listActivitySchema,
  listCustomersSchema,
  listEngagementsSchema,
  reopenIntakeSchema,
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
import { getRequirementStatus } from "../lib/workflow/document-files.js";
import { getRequiredDocuments } from "../lib/workflow/documents.js";
import {
  findDuplicate,
  getStageAction,
  isServiceFor,
  usesPeriod,
} from "../lib/workflow/engagements.js";
import {
  getActiveAnswers,
  getChecklist,
  getIntakeQuestions,
  getOpenQuestions,
  getReviewQuestions,
  getUnanswered,
  getVisibleQuestions,
} from "../lib/workflow/intake.js";
import { getQuestionnaire } from "../lib/workflow/questionnaires.js";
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
  createSampleInvoice,
  createRequirement,
  createSubmission,
} from "./records.js";
import { createAppointmentOperations } from "./appointment-operations.js";
import { createConversationOperations } from "./conversation-operations.js";
import { createCustomerAccess } from "./customer-access-operations.js";
import { createTaskOperations } from "./task-operations.js";
import { createDeliveryOperations } from "./delivery-operations.js";
import { createSignatureOperations } from "./signature-operations.js";
import { createTicketOperations } from "./ticket-operations.js";
import { createDocumentOperations } from "./document-operations.js";
import { createBillingOperations } from "./billing-operations.js";
import { createPreparationOperations } from "./preparation-operations.js";
import { createStore } from "./store.js";

const DEFAULT_LATENCY = 120;

// Everything a guest link or portal session may call.
const customerOperations = [
  "intake.get",
  "intake.saveDraft",
  "intake.submit",
  "documentRequirements.list",
  "documents.upload",
];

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
  // Who is using the workspace. A demonstration can become a colleague, to
  // show that nobody reviews their own work.
  let userId = currentUserId;
  // The role to preview, or null for the person's own role.
  let previewedRole = null;
  // A customer's limited session, or null for staff. See openSession below.
  let session = null;
  // True while a customer signs, asks or opens something themselves. Unlike a
  // session it changes only whose name an entry gets.
  let byCustomer = false;
  const completed = new Map();

  const currentRole = () =>
    previewedRole ?? store.find("staffUsers", userId).roles[0];
  const mayDo = (permission) =>
    permissionsOf(currentRole()).includes(permission);
  function allow(permission) {
    if (!mayDo(permission)) throw new ServiceError("forbidden");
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

  const getActor = () =>
    session || byCustomer
      ? { actorType: "customer", actorId: null }
      : { actorType: "staff", actorId: userId };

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
      actorId: getActor().actorId,
      occurredAt: new Date().toISOString(),
      ...values,
    });
  const presentActivity = (item) => ({
    ...item,
    actorName: staffName(item.actorId),
    engagement: summaryOf(item.engagementId),
    // No provider is connected, so nothing that staff write leaves the demo.
    delivery: item.direction === "outbound" ? "not_sent" : null,
  });
  const describeTask = (item) => {
    const { id, displayName, reference, accessMode } = store.find(
      "customers",
      item.customerId,
    );
    return {
      ...item,
      ownerName: staffName(item.assignedTo),
      engagement: summaryOf(item.engagementId),
      customer: { id, displayName, reference, accessMode },
    };
  };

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

  // The last T1 that was completed for an earlier year than this one.
  const lastReturnOf = ({ customerId, service, taxYear }) =>
    service === "personal_t1"
      ? store
          .all("engagements")
          .filter(
            (item) =>
              item.customerId === customerId &&
              item.service === service &&
              item.closedAt &&
              item.taxYear < taxYear,
          )
          .toSorted((a, b) => b.taxYear - a.taxYear)[0]
      : undefined;

  // What the questions depend on, worked out from the records each time.
  function contextOf(engagement) {
    const { id, customerId, organizationId, periodStart } = engagement;
    return {
      returning: Boolean(lastReturnOf(engagement)),
      known: store
        .all("engagements")
        .some((item) => item.customerId === customerId && item.id !== id),
      askSinChange: store.all("sinChangePrompts").includes(customerId),
      identityVerified: store.find("customers", customerId).identityVerified,
      hasPeriod: Boolean(periodStart),
      hasOrganization: Boolean(organizationId),
    };
  }

  const definitionOf = (engagement, context) =>
    tables.sample
      ? { questions: getIntakeQuestions({ ...engagement, context }) }
      : getQuestionnaire({ ...engagement, context: contextOf(engagement) });

  // The checklist for the current answers. Records for documents that no
  // longer apply are kept, so going back loses nothing. Files that already
  // arrived stay in the list, marked as not suggested, until staff decide.
  function requirementsOf(engagement) {
    const { id } = engagement;
    const { answers, context } = submissionOf(id);
    const definition = definitionOf(engagement, context);
    const needed = tables.sample
      ? getRequiredDocuments({ ...engagement, answers })
      : getChecklist(definition, answers);
    const recordOf = (key) =>
      store
        .all("documentRequirements")
        .find((item) => item.engagementId === id && item.key === key) ??
      store.insert("documentRequirements", createRequirement(id, key));
    const filesOf = (key) =>
      store
        .all("documents")
        .filter(
          (item) => item.engagementId === id && item.requirementKey === key,
        );
    const others = tables.sample
      ? []
      : definition.documents.filter(
          ({ key }) =>
            !needed.some((item) => item.key === key) &&
            getRequirementStatus(filesOf(key), null),
        );
    return [
      ...needed.map((item) => ({ ...item, suggested: true })),
      ...others.map((item) => ({ ...item, suggested: false })),
    ].map(({ key, label, suggested }) => {
      const record = recordOf(key);
      if (!tables.sample) {
        const files = filesOf(key);
        const status = getRequirementStatus(files, record.status);
        const rejected = files.find((item) => item.status === "rejected");
        return {
          ...record,
          label,
          suggested,
          status,
          // Why a new copy is needed, when every earlier one was rejected.
          replacementReason:
            status === "missing" ? (rejected?.rejectionReason ?? null) : null,
          documentIds: files.map((item) => item.id),
          // Customers see the list and not how staff handled each file.
          documents: session
            ? []
            : files.map((item) => ({
                id: item.id,
                reference: item.reference,
                fileName: item.fileName,
                status: item.status,
                source: item.source,
                receivedAt: item.receivedAt,
              })),
          engagement: summaryOf(id),
        };
      }
      return {
        ...record,
        label,
        suggested,
        documents: store
          .all("documents")
          .filter((item) => record.documentIds.includes(item.id)),
        engagement: summaryOf(id),
      };
    });
  }

  // Answers that staff still have to check, as follow-ups on the case.
  const openReviewsOf = (engagementId) =>
    store
      .all("followUps")
      .filter(
        (item) =>
          item.engagementId === engagementId &&
          item.questionKey &&
          item.status === "open",
      );

  function presentEngagement(engagement) {
    const customer = store.find("customers", engagement.customerId);
    const submission = submissionOf(engagement.id);
    const { answers, context, state } = submission;
    const { questions } = definitionOf(engagement, context);
    const owner = store
      .all("staffUsers")
      .find(({ id }) => id === engagement.assignedTo);
    return {
      ...engagement,
      preparation: tables.sample
        ? null
        : preparationWork.summarizeCase(engagement),
      organization: organizationOf(engagement.organizationId),
      owner: owner ? { id: owner.id, displayName: owner.displayName } : null,
      intake: {
        state:
          state === "draft" && !Object.keys(answers).length
            ? "not_started"
            : state,
        unanswered: getUnanswered(questions, answers).length,
        openQuestions: getOpenQuestions(questions, answers).length,
        savedAt: submission.savedAt,
        submittedAt: submission.submittedAt,
      },
      status: getEngagementStatus({
        stage: engagement.stage,
        identityVerified: customer.identityVerified,
        intakeConfirmed: state === "submitted",
        onHold: engagement.onHold,
        reviewsOpen: openReviewsOf(engagement.id).length > 0,
        questions,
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

  const presentActor = (actor) =>
    actor && {
      actorType: actor.actorType,
      // Customers see that staff helped, not who.
      ...(!session && { actorName: staffName(actor.actorId) }),
    };

  const versionsOf = (engagementId) =>
    store
      .all("intakeVersions")
      .filter((item) => item.engagementId === engagementId);

  // Keeps what was submitted, with the questions as they were asked.
  function recordVersion(engagement, submission, actor) {
    const definition = definitionOf(engagement);
    const answers = getActiveAnswers(definition.questions, submission.answers);
    return store.insert("intakeVersions", {
      id: `${submission.id}_${versionsOf(engagement.id).length + 1}`,
      engagementId: engagement.id,
      number: versionsOf(engagement.id).length + 1,
      definitionVersion: submission.definitionVersion,
      submittedAt: submission.submittedAt,
      submittedBy: actor,
      steps: definition.steps,
      questions: getVisibleQuestions(definition.questions, answers),
      answers,
      reviewKeys: getReviewQuestions(definition.questions, answers).map(
        ({ key }) => key,
      ),
      documents: requirementsOf(engagement).map(({ key, label, status }) => ({
        key,
        label,
        status,
      })),
    });
  }

  function presentIntake(submission) {
    const engagement = store.find("engagements", submission.engagementId);
    if (tables.sample)
      return { ...submission, ...definitionOf(engagement, submission.context) };
    const { context, ...values } = submission;
    const submitted = submission.state === "submitted";
    // Submissions that came with the fictional records have no version yet.
    if (submitted && !versionsOf(engagement.id).length)
      recordVersion(engagement, submission, null);
    const earlier = session ? null : (lastReturnOf(engagement) ?? null);
    const { returning, known } = contextOf(engagement);
    const customer = store.find("customers", engagement.customerId);
    const definition = definitionOf(engagement);
    return {
      ...values,
      ...definition,
      answers: getActiveAnswers(definition.questions, submission.answers),
      returning: returning || known,
      // Suggestions from the last return. They are never filled in.
      baseline: earlier && {
        reference: earlier.reference,
        taxYear: earlier.taxYear,
        answers: getActiveAnswers(
          definitionOf(earlier).questions.filter(({ key }) =>
            ["residence", "maritalStatus", "incomeSources"].includes(key),
          ),
          submissionOf(earlier.id).answers,
        ),
      },
      savedBy: presentActor(submission.savedBy),
      subject: {
        displayName: customer.displayName,
        preferredLanguage: customer.preferredLanguage,
        service: engagement.service,
        taxYear: engagement.taxYear,
        periodStart: engagement.periodStart,
        periodEnd: engagement.periodEnd,
        organizationName:
          organizationOf(engagement.organizationId)?.displayName ?? null,
        closed: Boolean(engagement.closedAt),
      },
      versions: versionsOf(engagement.id).map((item) => ({
        ...item,
        submittedBy: presentActor(item.submittedBy),
      })),
    };
  }

  /*
   * The engagement whose intake may be opened here. Staff need a permission
   * to change it. A customer's session reaches one engagement, and only when
   * it was opened for the intake. Work for a company also needs a verified
   * membership, checked again each time, before any company detail is read.
   */
  function openIntake(engagementId, { change = false } = {}) {
    if (session && session.engagementId !== engagementId)
      throw new ServiceError("not_found");
    if (session && session.scope !== "intake")
      throw new ServiceError("forbidden");
    if (!session && change) allow("intake.manage");
    const engagement = store.find("engagements", engagementId);
    checkAuthority(engagement);
    if (change) checkOpen(engagement);
    return engagement;
  }

  // Practice events exclude contact details, private notes and document contents.
  function audit(action, targets, changes, reason = null) {
    store.insert("practiceEvents", {
      id: "evt_" + (store.all("practiceEvents").length + 1),
      actorId: userId,
      actorName: staffName(userId),
      at: new Date().toISOString(),
      action,
      targets,
      changes,
      reason,
    });
  }
  const practiceContext = {
    store,
    allow,
    parse,
    audit,
    getUserId: () => userId,
  };
  const links = createRelationshipOperations(practiceContext);

  // Work for a company requires current authority for company services.
  function checkAuthority(engagement) {
    const { organizationId, customerId } = engagement;
    if (
      organizationId &&
      organizationOf(organizationId).customerId !== customerId &&
      !links.mayStart(customerId, organizationId)
    )
      throw new ServiceError("forbidden");
  }

  /*
   * Turns the answers to check into follow-ups. One that is still right stays
   * as it is, finished or not. One whose answer changed is closed, but only
   * by a person who may settle it. Otherwise it stays open for them.
   */
  function updateReviews(engagement, questions, answers, previous) {
    const { id, customerId, assignedTo, dueOn } = engagement;
    const same = (key) =>
      JSON.stringify(previous?.answers[key]) === JSON.stringify(answers[key]);
    const wanted = getReviewQuestions(questions, answers);
    const maySettle = !session && mayDo("engagements.update");
    for (const item of openReviewsOf(id))
      if (
        maySettle &&
        (!same(item.questionKey) ||
          !wanted.some(({ key }) => key === item.questionKey))
      )
        tasks.close(item);
    const today = getToday();
    for (const { key, label } of wanted) {
      if (previous?.reviewKeys.includes(key) && same(key)) continue;
      if (openReviewsOf(id).some((item) => item.questionKey === key)) continue;
      tasks.add({
        customerId,
        engagementId: id,
        // The question only. The answer stays in the intake.
        task: `Check the answer: ${label}`,
        questionKey: key,
        dueOn: dueOn && dueOn > today ? dueOn : today,
        assignedTo: assignedTo ?? getActor().actorId,
      });
    }
  }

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
    const isMember = links.mayStart(customerId, organizationId);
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

  const workContext = () => ({ today: getToday(), userId });

  function saveIntake(input, { state }) {
    const { engagementId, version, definitionVersion } = input;
    const engagement = openIntake(engagementId, { change: true });
    const submission = submissionOf(engagementId);
    // What was submitted stays as it was. Staff reopen it to correct it.
    if (submission.state === "submitted") throw new ServiceError("conflict");
    if (definitionVersion && definitionVersion !== submission.definitionVersion)
      throw new ServiceError("stale_record");
    const submitting = state === "submitted";
    if (submitting && !input.confirmed)
      throw new ServiceError("validation_failed", {
        fields: { confirmed: "Confirm the review before submitting." },
      });
    const { questions } = definitionOf(engagement);
    const schema = createAnswersSchema(questions, { complete: submitting });
    const answers = getActiveAnswers(questions, parse(schema, input.answers));
    const first = !submission.savedAt && !versionsOf(engagementId).length;
    const actor = getActor();
    const now = new Date().toISOString();
    const saved = store.update("intakeSubmissions", {
      id: submission.id,
      version,
      answers,
      step: input.step ?? submission.step,
      state,
      savedAt: now,
      savedBy: actor,
      submittedAt: submitting ? now : null,
    });
    const { customerId } = engagement;
    if (first) log("intake_started", customerId, engagementId);
    // Answering the questions is what turns an inquiry into work.
    if (engagement.stage === "inquiry")
      store.update("engagements", {
        id: engagement.id,
        version: engagement.version,
        stage: "open",
      });
    if (submitting) {
      const [previous] = versionsOf(engagementId);
      updateReviews(engagement, questions, answers, previous);
      recordVersion(engagement, saved, actor);
      log("intake_submitted", customerId, engagementId);
    }
    return presentIntake(saved);
  }

  // The short questions of the prototype. They can be saved again at any time.
  function saveSampleIntake(
    { engagementId, version, context, answers },
    { state, complete },
  ) {
    const engagement = store.find("engagements", engagementId);
    const submission = submissionOf(engagementId);
    const nextContext = { ...submission.context, ...context };
    const schema = createAnswersSchema(
      definitionOf(engagement, nextContext).questions,
      { complete },
    );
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
    defaultLanguage: store.all("offices")[0]?.language ?? "en",
    // Only here: someone is continuing as a colleague. See previewPerson.
    isPreview: user.id !== currentUserId,
  });

  const byEngagement = (table, { engagementId }) =>
    store
      .all(table)
      .filter((item) => !engagementId || item.engagementId === engagementId);

  // Who and what a case is, for lists of documents.
  function getCase(engagementId) {
    const engagement = store.find("engagements", engagementId);
    const { id, displayName, reference, accessMode, contactRestricted } =
      store.find("customers", engagement.customerId);
    const { documents = [] } = tables.sample ? {} : definitionOf(engagement);
    return {
      summary: {
        ...summaryOf(engagementId),
        periodStart: engagement.periodStart,
        periodEnd: engagement.periodEnd,
        customer: {
          id,
          displayName,
          reference,
          accessMode,
          contactRestricted,
        },
      },
      labels: Object.fromEntries(
        documents.map(({ key, label }) => [key, label]),
      ),
    };
  }
  const tasks = createTaskOperations({
    store,
    parse,
    paginate,
    includes,
    allow,
    mayDo,
    log,
    getUserId: () => userId,
    checkOwnership,
    checkAssignee,
    describe: describeTask,
  });
  const appointmentWork = createAppointmentOperations({
    store,
    parse,
    paginate,
    allow,
    log,
    getActorId: () => getActor().actorId,
    checkOwnership,
    checkAssignee,
    checkContact,
    checkOpen,
    tasks,
    staffName,
    summaryOf,
  });
  const conversationWork = createConversationOperations({
    store,
    parse,
    paginate,
    includes,
    allow,
    presentEngagement,
    requirementsOf,
  });

  // A case for a change: the customer's authority, and work that is open.
  function openCase(engagementId) {
    const engagement = store.find("engagements", engagementId);
    checkAuthority(engagement);
    checkOpen(engagement);
    return engagement;
  }
  const documentWork = createDocumentOperations({
    store,
    parse,
    paginate,
    includes,
    allow,
    log,
    getActor,
    getSession: () => session,
    getCase,
    openCase,
    requirementsOf,
    staffName,
    tasks,
    describeTicket(id) {
      if (!id) return null;
      const { reference, customerId } = store.find("tickets", id);
      const { displayName } = store.find("customers", customerId);
      return { id, reference, customer: { id: customerId, displayName } };
    },
    // The case's owner, if they may review files. Otherwise the team.
    getReviewer({ assignedTo }) {
      const owner = store.all("staffUsers").find(({ id }) => id === assignedTo);
      return owner?.active &&
        owner.roles.some((role) =>
          permissionsOf(role).includes("documents.review"),
        )
        ? owner.id
        : null;
    },
  });

  const billingWork = createBillingOperations({
    store,
    parse,
    paginate,
    includes,
    allow,
    log,
    getUserId: () => userId,
    getCase: (engagementId) => getCase(engagementId).summary,
    nextNumber,
    staffName,
  });

  const preparationWork = createPreparationOperations({
    store,
    parse,
    paginate,
    includes,
    allow,
    log,
    getUserId: () => userId,
    openCase,
    getCaseDetails(engagement) {
      const { answers, state } = submissionOf(engagement.id);
      const { questions } = definitionOf(engagement);
      return {
        customer: store.find("customers", engagement.customerId),
        organization: organizationOf(engagement.organizationId),
        questions: getVisibleQuestions(questions, answers),
        answers,
        intakeState: state,
        requirements: requirementsOf(engagement),
        openReviews: openReviewsOf(engagement.id).map(
          ({ questionKey }) => questionKey,
        ),
      };
    },
    checkAssignee,
    checkContact,
    presentEngagement,
    staffName,
    tasks,
    getSignatures: () => signatureWork,
  });

  // An unguessable secret. It is shown once, when it is made.
  const createToken = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
  const signatureWork = createSignatureOperations({
    store,
    parse,
    allow,
    log,
    getActor,
    openCase,
    organizationOf,
    staffName,
    createToken,
    tasks,
    links,
    getApproval: preparationWork.getApproval,
    recordSignature: preparationWork.recordSignature,
  });
  const deliveryWork = createDeliveryOperations({
    store,
    parse,
    allow,
    log,
    getActor,
    checkAuthority,
    requirementsOf,
    staffName,
    links,
    getApproval: preparationWork.getApproval,
    getVerifiedSignature: signatureWork.getVerified,
  });
  const ticketWork = createTicketOperations({
    store,
    parse,
    allow,
    mayDo,
    log,
    getActor,
    checkOwnership,
    checkAssignee,
    staffName,
    summaryOf,
    nextNumber,
    tasks,
    receiveAttachment: documentWork.receiveWith,
  });

  const handlers = {
    preparations: preparationWork.operations,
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
            preferredLanguage:
              input.preferredLanguage ??
              store.all("offices")[0]?.language ??
              values.preferredLanguage,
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
        // New contact details are not confirmed until someone checks them.
        if (changed("email") || changed("phone")) {
          values.contactVerified = false;
          values.contactRevision = before.contactRevision + 1;
        }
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
        if (values.assignedTo && values.assignedTo !== userId)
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
        store.insert(
          "intakeSubmissions",
          createSubmission(engagement, {}, tables.sample),
        );
        store.insert(
          "invoices",
          tables.sample
            ? createSampleInvoice(engagement, store.all("serviceOfferings"))
            : createInvoice(
                engagement,
                store.all("serviceOfferings"),
                nextNumber("invoices"),
              ),
        );
        log("engagement_opened", engagement.customerId, engagement.id);
        return presentEngagement(engagement);
      },
      update(input) {
        const changes = parse(updateEngagementSchema, input);
        const current = store.find("engagements", changes.id);
        checkOpen(current);
        const changed = (key) =>
          key in changes && changes[key] !== current[key];
        const reassigned = changed("assignedTo");
        if (reassigned) {
          allow("engagements.reassign");
          checkAssignee(changes.assignedTo);
        }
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
        openIntake(engagementId);
        return presentIntake(submissionOf(engagementId));
      },
      saveDraft: (input) =>
        (tables.sample ? saveSampleIntake : saveIntake)(
          parse(saveIntakeSchema, input),
          { state: "draft" },
        ),
      submit(input) {
        const values = parse(submitIntakeSchema, input);
        return (tables.sample ? saveSampleIntake : saveIntake)(values, {
          state: "submitted",
          complete: !values.acceptIncomplete,
        });
      },
      // Staff correct an answer. The earlier version stays as it was, and the
      // answers must be confirmed again.
      reopen(input) {
        const { engagementId, version } = parse(reopenIntakeSchema, input);
        if (session) throw new ServiceError("forbidden");
        const engagement = openIntake(engagementId, { change: true });
        const submission = submissionOf(engagementId);
        if (submission.state !== "submitted")
          throw new ServiceError("conflict");
        presentIntake(submission);
        const saved = store.update("intakeSubmissions", {
          id: submission.id,
          version,
          state: "draft",
          step: "review",
          submittedAt: null,
        });
        log("intake_reopened", engagement.customerId, engagementId);
        return presentIntake(saved);
      },
    },

    documentRequirements: {
      // For one engagement, or for all of a customer's open work.
      list({ engagementId, customerId }) {
        if (session && session.engagementId !== engagementId)
          throw new ServiceError("not_found");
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
        // Only a document can make an item received or accepted.
        if (!tables.sample) {
          const { status } = requirementsOf(engagement).find(
            ({ id }) => id === changes.id,
          );
          if (
            !["missing", "not_needed"].includes(changes.status) ||
            !["missing", "not_needed"].includes(status)
          )
            throw new ServiceError("conflict");
        }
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
      // Asks the customer for missing documents on a channel they agreed to. Nothing
      // is sent.
      request(input) {
        allow("documents.request");
        const { engagementId, keys, message, channel } = parse(
          requestDocumentsSchema,
          input,
        );
        const engagement = store.find("engagements", engagementId);
        checkOpen(engagement);
        checkContact(store.find("customers", engagement.customerId), channel);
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
        if (!tables.sample)
          store.insert("documentRequests", {
            id: `drq_${store.all("documentRequests").length + 1}`,
            engagementId,
            keys,
            channel,
            message,
            requestedBy: userId,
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

    documents: tables.sample
      ? { list: (input) => ({ items: byEngagement("documents", input) }) }
      : documentWork.operations,
    ...(tables.sample
      ? {
          invoices: {
            list: (input) => ({
              items: byEngagement("invoices", input).map((item) => ({
                ...item,
                engagement: summaryOf(item.engagementId),
              })),
            }),
          },
        }
      : { invoices: billingWork.invoices, payments: billingWork.payments }),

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
                (!query.kinds || query.kinds.includes(item.kind)) &&
                (!billingKinds.includes(item.kind) || mayDo("billing.view")),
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
        const { templateKey, ...values } = parse(
          createCommunicationSchema,
          input,
        );
        const { channel, customerId, engagementId, subject } = values;
        checkContact(checkOwnership({ customerId, engagementId }), channel);
        const body = conversationWork.resolveBody({ ...values, templateKey });
        return presentActivity(
          log(channel, customerId, engagementId, {
            direction: "outbound",
            subject,
            body,
          }),
        );
      },
    },
    followUps: tasks.operations,
    appointments: appointmentWork.operations,
    conversations: conversationWork.operations,
    relationships: links.operations,
    practice: createPracticeOperations({
      ...practiceContext,
      paginate,
      includes,
    }),
    reports: createReportOperations({
      ...practiceContext,
      paginate,
      presentEngagement,
      collectedFor: billingWork.collectedFor,
    }),
    signatures: signatureWork.operations,
    releases: deliveryWork.operations,
    tickets: ticketWork.operations,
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
      get: () => presentMe(store.find("staffUsers", userId)),
      update: (input) =>
        presentMe(
          store.update("staffUsers", {
            ...parse(updateCurrentUserSchema, input),
            id: userId,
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
          documents: tables.sample ? null : documentWork.summarize(),
          inbox: conversationWork.summarize(),
          tasks: tasks.summarize(),
          appointments: appointmentWork.summarize(),
          preparations: tables.sample ? null : preparationWork.countViews(),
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

  const access = createCustomerAccess({
    store,
    parse,
    allow,
    log,
    getUserId: () => userId,
    staffName,
    checkOpen,
    checkAuthority,
    requirementsOf,
    presentEngagement,
    organizationOf,
    listIssuedInvoices: billingWork.listIssued,
    tasks,
    confirmAppointment: appointmentWork.confirm,
    createToken,
    signer: signatureWork.signer,
    latestSignature: signatureWork.latestOf,
    copies: deliveryWork,
    tickets: ticketWork.own,
    handlers,
    asCustomer(run) {
      byCustomer = true;
      try {
        return run();
      } finally {
        byCustomer = false;
      }
    },
    // Handlers run without waiting, so staff calls never see this session.
    runAsCustomer(limits, run) {
      const before = session;
      session = limits;
      try {
        return run();
      } finally {
        session = before;
      }
    },
  });
  handlers.guestLinks = access.guestLinks;
  handlers.customers.listActions = access.listActions;

  const changeContact = (changes) => {
    const { id, version, contactRevision } = store.find(
      "customers",
      "cus_1023",
    );
    store.update("customers", {
      id,
      version,
      contactRevision: contactRevision + (changes.phone ? 1 : 0),
      ...changes,
    });
  };
  const scenarios = {
    // Fatima's T1 was prepared by Daniel and approved by Maya.
    approve: () =>
      preparationWork.approveSample("eng_3220", "usr_daniel", "usr_maya"),
    // She has a new phone number, and later someone confirms it with her.
    contact_changed: () =>
      changeContact({ phone: "416-555-0199", contactVerified: false }),
    contact_confirmed: () => changeContact({ contactVerified: true }),
  };

  // Adds the delay and simulated failure, and copies everything in and out so
  // that a screen can never change a stored record directly.
  const operation =
    (name, handler, getScope = () => "") =>
    async (input, { signal, idempotencyKey } = {}) => {
      await wait(settings.latency ?? DEFAULT_LATENCY, signal);
      if (session && !customerOperations.includes(name))
        throw new ServiceError("forbidden");
      const failure = settings.failures?.[name];
      if (failure)
        throw new ServiceError(
          failure in errorStatus ? failure : "server_error",
        );
      const key = idempotencyKey && `${name} ${getScope()} ${idempotencyKey}`;
      if (completed.has(key)) {
        if (name.startsWith("customer.")) access.checkRetry(input);
        return structuredClone(completed.get(key));
      }
      const result = structuredClone(handler(structuredClone(input)));
      if (key) completed.set(key, result);
      return result;
    };

  const wrap = (groups, prefix = "", getScope) =>
    Object.fromEntries(
      Object.entries(groups).map(([entity, group]) => [
        entity,
        Object.fromEntries(
          Object.entries(group).map(([name, handler]) => [
            name,
            operation(`${prefix}${entity}.${name}`, handler, getScope),
          ]),
        ),
      ]),
    );
  return {
    ...wrap(handlers, "", () =>
      [userId, currentRole(), session?.engagementId, session?.scope].join("/"),
    ),
    // The same records for a guest or a registered customer, with their own
    // few operations. Failures are named "customer.access.getHome".
    customer: wrap(access.customer, "customer.", access.getGrantKey),
    /*
     * Opens the portal as one customer, for demonstrations and tests. A real
     * server decides this from the sign-in. null signs out.
     */
    openPortal: (customerId) =>
      access.setGrant(customerId && { kind: "portal", customerId }),
    // Situations that take many steps to reach, for demonstrations and tests.
    runScenario: (name) => scenarios[name](),
    previewRole: (role) => {
      previewedRole = role;
    },
    // Continues as a colleague, with their own role. null returns to the
    // first person.
    previewPerson(id) {
      if (id && !store.find("staffUsers", id).active)
        throw new ServiceError("forbidden");
      userId = id ?? currentUserId;
      previewedRole = null;
    },
    /*
     * Limits every later call to what a customer may do, for demonstrations
     * and tests. `grant`: { engagementId, scope: "intake" or "upload" }.
     * null returns to staff.
     */
    openSession: (grant) => {
      session = grant;
    },
    reset() {
      store.reset();
      access.setGrant(null);
      completed.clear();
      previewedRole = null;
      userId = currentUserId;
      session = null;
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
