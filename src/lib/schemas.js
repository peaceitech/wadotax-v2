import { z } from "zod";
import {
  companyRoles,
  companyScopes,
  familyKinds,
  staffRoles,
  reportViews,
  officeZones,
  accessModes,
  activityKinds,
  appointmentKinds,
  channels,
  contactChannels,
  correctionReasons,
  craAuthorizations,
  customerTypes,
  documentSorts,
  documentSources,
  documentViews,
  dueWindows,
  engagementStages,
  engagementStatuses,
  followUpReasons,
  guestLinkDays,
  callbackTopics,
  guestScopes,
  intakeSteps,
  invoiceFilters,
  invoiceSorts,
  languages,
  messageChannels,
  paperLocations,
  paymentMethods,
  noticeKinds,
  deliveryMethods,
  signatureMethods,
  signatureVoidReasons,
  ticketDispositions,
  ticketKinds,
  preparationViews,
  priorities,
  provinces,
  rejectionReasons,
  requirementStatuses,
  sampleFiles,
  serviceTypes,
  taskViews,
  taxModes,
  workScopes,
  workSorts,
  workViews,
} from "./constants.js";
import { appointmentTimes, isWorkday } from "./workflow/appointments.js";
import { MAX_LINES } from "./workflow/billing.js";
import { getUnanswered } from "./workflow/intake.js";

/*
 * Validation shared by forms and the mock server. Forms validate first to help
 * the user; the real server must validate again.
 * Unknown fields are rejected, so a SIN cannot be sent by mistake in one.
 */
const nameOf = (message, max) =>
  z
    .string(message)
    .trim()
    .min(1, message)
    .max(max, `Use ${max} characters or fewer.`);
const phone = z
  .string()
  .regex(/^\d{3}-\d{3}-\d{4}$/, "Use the format 416-555-0100.");
// Nine digits are how a SIN looks, with or without spaces and dashes.
const looksLikeSin = (text) => /(?:\d[ .-]?){9}/.test(text);
const version = z.int().positive();
const id = z.string().min(1);
const date = z.iso.date("Enter a valid date.").nullable();

export const customerFields = {
  displayName: nameOf("Enter the customer name.", 75),
  email: z.email("Enter a valid email address.").nullable(),
  phone: phone.nullable(),
  province: z.enum(provinces, "Select a province.").nullable(),
  preferredLanguage: z.enum(languages, "Select a language."),
  // Customers choose a contact channel. Older records hold the first channel.
  preferredChannel: z.enum(
    [...new Set([...contactChannels, ...channels])],
    "Select a contact channel.",
  ),
  accessMode: z.enum(accessModes, "Select a service route."),
  identityVerified: z.boolean(),
};

export const createCustomerSchema = z.strictObject({
  ...customerFields,
  type: z.enum(customerTypes).default("individual"),
  email: customerFields.email.default(null),
  phone: customerFields.phone.default(null),
  province: customerFields.province.default(null),
  preferredLanguage: customerFields.preferredLanguage.default("en"),
  firstChannel: z.enum(channels).optional(),
  identityVerified: customerFields.identityVerified.default(false),
  // The possible matches that staff compared and ruled out. The server then
  // refuses when it finds another one.
  reviewedMatches: z.array(id).optional(),
});
export const findMatchesSchema = z.strictObject({
  displayName: z.string().default(""),
  phone: z.string().nullable().default(null),
  email: z.string().nullable().default(null),
});

export const updateCustomerSchema = z
  .strictObject(customerFields)
  .partial()
  .extend({ id, version });

const engagementFields = {
  intakeChannel: z.enum(channels, "Select a contact channel."),
  assignedTo: id.nullable(),
  onHold: z.boolean(),
  craAuthorization: z.enum(craAuthorizations),
  priority: z.enum(priorities, "Select a priority."),
  stage: z.enum(engagementStages),
  dueOn: date,
  periodStart: date,
  periodEnd: date,
};

// A period has both dates, in order, or neither: "not confirmed yet".
function checkPeriod({ periodStart, periodEnd }, issues) {
  if (!periodStart && !periodEnd) return;
  if (periodStart && periodEnd && periodStart <= periodEnd) return;
  issues.addIssue({
    code: "custom",
    path: [periodStart ? "periodEnd" : "periodStart"],
    message:
      periodStart && periodEnd
        ? "The end date must be after the start date."
        : "Enter both dates, or leave both empty.",
  });
}

export const createEngagementSchema = z
  .strictObject({
    customerId: id,
    // The company the work is for, when that is not the customer.
    organizationId: id.nullable().default(null),
    service: z.enum(serviceTypes, "Select a service."),
    taxYear: z
      .int("Select a tax year.")
      .min(2000, "Select a tax year.")
      .max(2100, "Select a tax year."),
    intakeChannel: engagementFields.intakeChannel,
    assignedTo: engagementFields.assignedTo.default(null),
    onHold: engagementFields.onHold.default(false),
    craAuthorization: engagementFields.craAuthorization.default("unchecked"),
    priority: engagementFields.priority.default("normal"),
    stage: engagementFields.stage.default("open"),
    dueOn: date.default(null),
    periodStart: date.default(null),
    periodEnd: date.default(null),
  })
  .superRefine(checkPeriod);

// The service and year identify an engagement, so they cannot be changed.
export const updateEngagementSchema = z
  .strictObject(engagementFields)
  .partial()
  .extend({ id, version })
  .superRefine(checkPeriod);

const MAX_PHOTO_CHARACTERS = 2_800_000; // About 2 MB as a data URL.
export const currentUserFields = {
  displayName: nameOf("Enter a display name.", 48),
  workPhone: phone.nullable(),
  photoUrl: z
    .string()
    .regex(/^data:image\/(png|jpeg|webp);base64,/, "Choose another image.")
    .max(MAX_PHOTO_CHARACTERS, "Choose an image up to 2 MB.")
    .nullable(),
};

// Email and role belong to the account, so staff cannot change them here.
export const updateCurrentUserSchema = z
  .strictObject(currentUserFields)
  .partial()
  .extend({ version });

const page = {
  cursor: z.string().nullish(),
  limit: z.int().min(1).max(100).default(25),
};

const customerFilters = {
  search: z.string().default(""),
  accessMode: z.enum(accessModes).optional(),
  preferredLanguage: z.enum(languages).optional(),
  type: z.enum(customerTypes).optional(),
};
export const listCustomersSchema = z.strictObject({
  ...customerFilters,
  ...page,
});
export const customerPositionSchema = z.strictObject({
  id,
  ...customerFilters,
});

export const listActivitySchema = z.strictObject({
  customerId: id,
  engagementId: id.optional(),
  kinds: z.array(z.enum(activityKinds)).optional(),
  ...page,
});

// Text that staff type. It belongs to a customer and, where it applies, to
// one of that customer's engagements.
const entry = { customerId: id, engagementId: id.nullable().default(null) };
export const createNoteSchema = z.strictObject({
  ...entry,
  body: nameOf("Write the note first.", 500),
});
export const createCommunicationSchema = z
  .strictObject({
    ...entry,
    channel: z.enum(contactChannels),
    subject: nameOf("Enter a subject.", 90).nullable().default(null),
    body: nameOf("Write the message first.", 1000).optional(),
    // An approved text, for WhatsApp. The server fills in the words.
    templateKey: z.string().min(1).optional(),
  })
  .refine(({ body, templateKey }) => body || templateKey, {
    path: ["body"],
    message: "Write the message first.",
  })
  .refine(({ channel, subject }) => channel !== "email" || subject, {
    path: ["subject"],
    message: "Enter a subject.",
  });
export const listConversationsSchema = z.strictObject({
  search: z.string().default(""),
  unread: z.boolean().default(false),
  ...page,
});
export const markReadSchema = z.strictObject({
  customerId: id,
  // The newest entry that was on screen.
  activityId: id,
});

/* Tasks and appointments */

const taskFields = {
  task: nameOf("Describe what needs following up.", 180),
  dueOn: z.iso.date("Choose a date."),
  assignedTo: id,
  priority: z.enum(priorities, "Select a priority."),
  remind: z.boolean(),
};
export const createFollowUpSchema = z.strictObject({
  ...entry,
  ...taskFields,
  assignedTo: id.optional(),
  priority: taskFields.priority.default("normal"),
  remind: taskFields.remind.default(true),
});
export const updateFollowUpSchema = z
  .strictObject(taskFields)
  .partial()
  .extend({ id, version });
export const changeFollowUpSchema = z.strictObject({ id, version });
export const listFollowUpsSchema = z.strictObject({
  search: z.string().default(""),
  customerId: id.optional(),
  engagementId: id.optional(),
  ownerId: id.optional(),
  view: z.enum(taskViews).default("open"),
  ...page,
  limit: page.limit.default(100),
});

const appointmentFields = {
  assignedTo: z.string("Select a staff member.").min(1),
  kind: z.enum(appointmentKinds, "Choose a visit type."),
  date: z.iso
    .date("Choose a date.")
    .refine(isWorkday, "Choose a weekday. The office is closed on weekends."),
  time: z.enum(appointmentTimes, "Choose a time."),
};
export const bookAppointmentSchema = z.strictObject({
  ...entry,
  ...appointmentFields,
});
export const moveAppointmentSchema = z.strictObject({
  id,
  version,
  ...appointmentFields,
});
export const changeAppointmentSchema = z.strictObject({ id, version });
export const listAppointmentsSchema = z
  .strictObject({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    customerId: id.optional(),
    engagementId: id.optional(),
    // "booked", or "history" for completed and cancelled ones.
    view: z.enum(["booked", "history"]).default("booked"),
    ...page,
    limit: page.limit.default(100),
  })
  .refine(({ from, to }) => !from || !to || from <= to, { path: ["to"] });
export const appointmentDaySchema = z.strictObject({
  date: z.iso.date(),
  assignedTo: id,
  customerId: id.nullable().default(null),
  // The appointment being moved, which does not block itself.
  exceptId: id.optional(),
});

/* Customer access */

export const createGuestLinkSchema = z
  .strictObject({
    engagementId: id,
    scope: z.enum(guestScopes, "Choose what the link is for."),
    requirementKey: z.string().min(1).nullable().default(null),
    days: z
      .int()
      .refine((days) => guestLinkDays.includes(days), "Choose how long.")
      .default(7),
  })
  .refine(
    ({ scope, requirementKey }) => (scope === "upload") === !!requirementKey,
    { path: ["requirementKey"], message: "Choose the document." },
  );
export const revokeGuestLinkSchema = z.strictObject({ id, version });
export const customerUploadSchema = z.strictObject({
  engagementId: id,
  requirementKey: z.string().min(1),
  sample: z.enum(["pdf", "photo", "unsupported"]).default("pdf"),
});
export const guestUploadSchema = customerUploadSchema.pick({ sample: true });
export const confirmOwnAppointmentSchema = z.strictObject({ id });
export const requestCallbackSchema = z.strictObject({
  topic: z.enum(callbackTopics, "Choose what we should call about."),
});

export const requestDocumentsSchema = z.strictObject({
  engagementId: id,
  keys: z.array(z.string()).min(1, "Choose at least one document."),
  message: z.string().trim().max(500, "Use 500 characters or fewer."),
  channel: z.enum(["email", ...messageChannels]).default("email"),
});

/* Documents */

const listed = { search: z.string().default(""), ...page };
export const addFamilySchema = z.strictObject({
  customerId: id,
  relativeId: id,
  kind: z.enum(familyKinds),
});
export const linkChangeSchema = z.strictObject({ id, version });
export const membershipSchema = z.strictObject({
  customerId: id,
  organizationId: id,
  role: z.enum(companyRoles),
  scope: z.enum(companyScopes),
});
export const verifyMembershipSchema = linkChangeSchema.extend({ proofId: id });
export const reportSchema = z.strictObject({
  period: z.union([z.literal(7), z.literal(30), z.literal("all")]).default(30),
  service: z.enum(serviceTypes).optional(),
  accessMode: z.enum(accessModes).optional(),
  view: z.enum(reportViews).default("all"),
});
export const listReportSchema = reportSchema.extend(page);
export const listAuditSchema = z.strictObject(listed);
const changeReason = nameOf("Enter a reason for this change.", 120);
export const updateStaffSchema = z.strictObject({
  id,
  version,
  role: z.enum(staffRoles),
  active: z.boolean(),
  reason: changeReason,
});
export const officeSchema = z.strictObject({
  version,
  name: nameOf("Enter the business name.", 75),
  phone: z
    .string()
    .trim()
    .regex(
      /^(?:\+?1[ .-]?)?(?:\(\d{3}\)|\d{3})[ .-]?\d{3}[ .-]?\d{4}$/,
      "Enter a ten-digit phone number.",
    ),
  address: nameOf("Enter the street address.", 75),
  suite: z.string().trim().max(75),
  city: nameOf("Enter the city.", 75),
  province: z.enum(provinces),
  zone: z.enum(officeZones),
  language: z.enum(languages),
  reason: changeReason,
});
export const listDocumentsSchema = z.strictObject({
  ...listed,
  view: z.enum(documentViews).default("all"),
  source: z.enum(documentSources).optional(),
  engagementId: id.optional(),
  customerId: id.optional(),
  sort: z.enum(documentSorts).default("newest"),
});
export const listDocumentWorkSchema = z.strictObject(listed);

const target = {
  engagementId: id,
  requirementKey: z.string().min(1, "Choose the document type."),
};
const pages = z
  .int("Enter the number of pages.")
  .min(1, "Enter at least 1 page.")
  .max(200, "Record 200 pages or fewer at a time.");
// Checked by a person, so it cannot be left out.
const confirmed = z.literal(true, "Confirm the check first.");

export const receiveDocumentSchema = z
  .strictObject({
    source: z.enum(documentSources, "Choose how it arrived."),
    engagementId: id.nullable(),
    requirementKey: target.requirementKey.nullable(),
    // Only for a demonstration. A real file is checked by the server.
    sample: z.enum(sampleFiles).default("pdf"),
    pages: pages.optional(),
    location: z.enum(paperLocations, "Choose where it is kept.").optional(),
    // The source's own ID for the arrival.
    eventId: z.string().min(1).optional(),
  })
  .refine((item) => !item.engagementId === !item.requirementKey, {
    path: ["requirementKey"],
    message: "Choose the document type.",
  })
  .refine((item) => item.source !== "paper" || item.pages, {
    path: ["pages"],
    message: "Enter the number of pages.",
  })
  .refine((item) => item.source !== "paper" || item.location, {
    path: ["location"],
    message: "Choose where it is kept.",
  })
  .refine(
    (item) => ["whatsapp", "email"].includes(item.source) || item.engagementId,
    { path: ["engagementId"], message: "Choose the customer and case." },
  );
export const uploadDocumentSchema = z.strictObject({
  ...target,
  sample: z.enum(["pdf", "photo", "unsupported"]).default("pdf"),
});
export const changeDocumentSchema = z.strictObject({ id, version });
export const scanDocumentSchema = changeDocumentSchema.extend({ pages });
export const matchDocumentSchema = changeDocumentSchema.extend({
  ...target,
  confirmed,
});
export const verifyDocumentSchema = changeDocumentSchema.extend({ confirmed });
export const rejectDocumentSchema = changeDocumentSchema.extend({
  reason: z.enum(rejectionReasons, "Choose a reason."),
});

/* Billing. Every amount is in whole cents. */

export const listInvoicesSchema = z.strictObject({
  ...listed,
  status: z.enum(invoiceFilters).default("all"),
  customerId: id.optional(),
  engagementId: id.optional(),
  sort: z.enum(invoiceSorts).default("number"),
  direction: z.enum(["asc", "desc"]).default("desc"),
});
export const listPaymentsSchema = z.strictObject({
  ...listed,
  customerId: id.optional(),
});
const invoiceLine = z.strictObject({
  description: z
    .string()
    .trim()
    .min(1, "Describe the service.")
    .max(120, "Use 120 characters or fewer."),
  quantity: z
    .int("Enter a whole number.")
    .min(1, "Enter 1 or more.")
    .max(999, "Enter 999 or less."),
  unitCents: z
    .int("Enter an amount such as 120.00.")
    .min(0, "Enter an amount such as 120.00.")
    .max(100_000_00, "Enter 100,000.00 or less."),
});
// A draft can be incomplete. Issuing it checks the date and the amount.
const invoiceDraft = {
  dueOn: z.iso.date("Choose a date.").nullable(),
  taxMode: z.enum(taxModes, "Choose how tax applies."),
  lines: z
    .array(invoiceLine)
    .max(MAX_LINES, `Use ${MAX_LINES} items or fewer.`),
};
export const createInvoiceSchema = z.strictObject({
  engagementId: z.string("Choose a case.").min(1),
  ...invoiceDraft,
});
export const updateInvoiceSchema = z.strictObject({
  id,
  version,
  ...invoiceDraft,
});
export const issueInvoiceSchema = z.strictObject({ id, version, confirmed });
export const recordPaymentSchema = z
  .strictObject({
    id,
    version,
    amountCents: z
      .int("Enter an amount such as 50.00.")
      .positive("Enter more than 0."),
    method: z.enum(paymentMethods, "Choose a method."),
    reference: z
      .string()
      .trim()
      .max(40, "Use 40 characters or fewer.")
      .default(""),
    receivedOn: z.iso.date("Choose a date."),
  })
  .refine(({ method, reference }) => method === "cash" || reference, {
    path: ["reference"],
    message: "Enter the reference of this payment.",
  });

/* Preparation and review. `version` is that of the preparation. */

export const listPreparationsSchema = z.strictObject({
  ...listed,
  view: z.enum(preparationViews).default("all"),
});
export const changePreparationSchema = z.strictObject({
  engagementId: id,
  version,
});
const note = z
  .string()
  .trim()
  .max(300, "Use 300 characters or fewer.")
  .default("");
const followedUp = {
  note,
  assignedTo: z.string("Choose who resolves it.").min(1),
  dueOn: z.iso.date("Choose a date."),
};
const decided = {
  ...changePreparationSchema.shape,
  checkKey: z.string().min(1),
  // The evidence that was on screen.
  stamp: z.string().min(1),
};
export const decideCheckSchema = z.discriminatedUnion("decision", [
  z.strictObject({
    ...decided,
    decision: z.literal("confirmed"),
    // What was done about a flag. Needed only when there is one.
    resolution: note,
  }),
  z.strictObject({
    ...decided,
    ...followedUp,
    decision: z.literal("correction"),
    reason: z.enum(correctionReasons, "Choose a reason."),
  }),
  z.strictObject({
    ...decided,
    ...followedUp,
    decision: z.literal("follow_up"),
    reason: z.enum(followUpReasons, "Choose a reason."),
  }),
]);
export const submitPreparationSchema = changePreparationSchema.extend({
  reviewerId: z.string("Choose a reviewer.").min(1, "Choose a reviewer."),
});
const onRevision = changePreparationSchema.extend({
  revision: z.int().positive(),
  confirmed,
});
export const approvePreparationSchema = onRevision;
export const returnPreparationSchema = changePreparationSchema.extend({
  checkKey: z.string("Choose a check.").min(1, "Choose a check."),
  reason: z.enum(correctionReasons, "Choose a reason."),
  note,
  dueOn: z.iso.date("Choose a date."),
});

/* Signatures. `version` is that of the request. */

export const createSignatureSchema = z.strictObject({
  engagementId: id,
  revision: z.int().positive(),
  signerId: z.string("Choose who signs.").min(1, "Choose who signs."),
  method: z.enum(signatureMethods, "Choose how they sign."),
});
export const voidSignatureSchema = z.strictObject({
  id,
  version,
  reason: z.enum(signatureVoidReasons, "Choose a reason."),
});
export const paperSignatureSchema = z.strictObject({
  id,
  version,
  pages,
  location: z.enum(paperLocations, "Choose where it is kept."),
  signedOn: z.iso.date("Choose a date."),
});
export const verifySignatureSchema = z.strictObject({ id, version, confirmed });
// From the signer. The session already says whose request it is.
export const signSchema = z.strictObject({
  id: id.optional(),
  revision: z.int().positive(),
  confirmed,
});
export const askSignatureSchema = z.strictObject({
  id: id.optional(),
  help: z.enum(["help", "paper"]),
});
export const declineSignatureSchema = z.strictObject({ id: id.optional() });

/* Released copies */

export const createReleaseSchema = z.strictObject({
  engagementId: id,
  fileKeys: z.array(z.string()).min(1, "Choose at least one file."),
  recipientId: z.string("Choose who receives it.").min(1),
  method: z.enum(deliveryMethods, "Choose how it is delivered."),
  confirmed,
});
export const changeReleaseSchema = z.strictObject({ id, version });

/* Questions and requests */

const words = (max, message) =>
  nameOf(message, max).refine(
    (value) => !looksLikeSin(value),
    "Never enter a SIN here.",
  );
const asked = {
  kind: z.enum(ticketKinds, "Choose what it is about."),
  subject: words(80, "Enter a short subject."),
  body: words(1000, "Describe the question."),
  engagementId: id.nullable().default(null),
  // For a letter: what the customer reads on it, and a sample copy.
  noticeKind: z.enum(noticeKinds).nullable().default(null),
  customerDate: date.default(null),
  attach: z.boolean().default(false),
};
export const askTicketSchema = z.strictObject(asked);
export const createTicketSchema = z.strictObject({
  ...asked,
  customerId: id,
  channel: z.enum(channels, "Choose how it arrived."),
  // The message that it came from, in the same customer's history.
  activityId: id.nullable().default(null),
});
const ticket = { id, version };
export const updateTicketSchema = z.strictObject({
  ...ticket,
  assignedTo: z.string().min(1, "Choose who takes it."),
  priority: z.enum(priorities),
  engagementId: id.nullable(),
  escalated: z.boolean(),
});
export const reviewNoticeSchema = z.strictObject({
  ...ticket,
  noticeKind: z.enum(noticeKinds, "Choose the type of notice."),
  period: words(40, "Enter the tax year or period."),
  deadline: z.iso.date("Choose the deadline on the notice."),
  confirmed,
});
export const ticketTextSchema = z.strictObject({
  ...ticket,
  body: words(1000, "Write something first."),
});
export const ownTicketTextSchema = z.strictObject({
  id,
  body: words(1000, "Write something first."),
});
export const closeTicketSchema = z.strictObject({
  ...ticket,
  disposition: z.enum(ticketDispositions, "Choose how it ended."),
});
export const changeTicketSchema = z.strictObject(ticket);

export const listEngagementsSchema = z.strictObject({
  search: z.string().default(""),
  customerId: id.optional(),
  status: z.enum(engagementStatuses).optional(),
  accessMode: z.enum(accessModes).optional(),
  service: z.enum(serviceTypes).optional(),
  taxYear: z.int().optional(),
  includeClosed: z.boolean().default(false),
  view: z.enum(workViews).default("all"),
  scope: z.enum(workScopes).default("all"),
  ownerId: id.optional(),
  due: z.enum(dueWindows).optional(),
  sort: z.enum(workSorts).optional(),
  direction: z.enum(["asc", "desc"]).default("asc"),
  ...page,
});

export const updateRequirementSchema = z.strictObject({
  id,
  version,
  status: z.enum(requirementStatuses, "Select a document status."),
});

export const saveIntakeSchema = z.strictObject({
  engagementId: id,
  version,
  context: z
    .strictObject({
      hasPriorReturn: z.boolean(),
      priorSinTemporary: z.boolean(),
    })
    .partial()
    .default({}),
  answers: z.record(z.string(), z.unknown()),
  // Where to continue next time, and the questions that were answered.
  step: z.enum(intakeSteps).optional(),
  definitionVersion: z.string().optional(),
});

export const submitIntakeSchema = saveIntakeSchema.extend({
  acceptIncomplete: z.boolean().default(false),
  // Staff or the customer read the answers and agreed.
  confirmed: z.boolean().default(false),
});
export const reopenIntakeSchema = z.strictObject({ engagementId: id, version });

function answerSchema({ type, options, exclusive, ...question }) {
  if (type === "multiple")
    return z
      .array(z.enum(options, "Select one of the options."))
      .refine((list) => new Set(list).size === list.length, "Select each once.")
      .refine(
        (list) =>
          list.length < 2 || !list.some((value) => exclusive?.includes(value)),
        "This choice cannot be combined with another.",
      );
  if (options) return z.enum(options, "Select one of the options.");
  if (type === "date") {
    const { min = "2000-01-01", max = "2099-12-31" } = question;
    return z
      .string()
      .refine(
        (value) =>
          value === "unsure" ||
          (z.iso.date().safeParse(value).success &&
            value >= min &&
            value <= max),
        question.max
          ? `Enter a date in ${max.slice(0, 4)}.`
          : "Enter a valid date.",
      );
  }
  const max = question.maxLength ?? 75;
  const text = z.string().trim().max(max, `Use ${max} characters or fewer.`);
  return question.allowUnsure
    ? text.refine((value) => !looksLikeSin(value), "Never enter a SIN here.")
    : text;
}

/*
 * Builds the answer schema from question definitions, so that new questions
 * need no new code. A draft may have gaps. Set `complete` to require an answer
 * to every visible question; "Unsure" counts and leads to follow-up.
 * Answers to questions outside the definition are dropped.
 */
export function createAnswersSchema(questions, { complete = false } = {}) {
  const fields = Object.fromEntries(
    questions.map((question) => [
      question.key,
      answerSchema(question).optional(),
    ]),
  );
  return z.object(fields).superRefine((answers, issues) => {
    if (!complete) return;
    for (const { key, required } of getUnanswered(questions, answers))
      if (required)
        issues.addIssue({
          code: "custom",
          path: [key],
          message: "Answer this question.",
        });
  });
}
