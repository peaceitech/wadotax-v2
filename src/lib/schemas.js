import { z } from "zod";
import {
  accessModes,
  channels,
  craAuthorizations,
  customerTypes,
  dueWindows,
  engagementStages,
  engagementStatuses,
  languages,
  priorities,
  provinces,
  requirementStatuses,
  serviceTypes,
  workScopes,
  workSorts,
  workViews,
} from "./constants.js";
import { getVisibleQuestions } from "./workflow/intake.js";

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
const version = z.int().positive();
const id = z.string().min(1);
const date = z.iso.date("Enter a valid date.").nullable();

const customerFields = {
  displayName: nameOf("Enter the customer name.", 75),
  email: z.email("Enter a valid email address.").nullable(),
  phone: phone.nullable(),
  province: z.enum(provinces, "Select a province.").nullable(),
  preferredLanguage: z.enum(languages, "Select a language."),
  preferredChannel: z.enum(channels, "Select a contact channel."),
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
  identityVerified: customerFields.identityVerified.default(false),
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

export const listCustomersSchema = z.strictObject({
  search: z.string().default(""),
  accessMode: z.enum(accessModes).optional(),
  ...page,
});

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
});

export const submitIntakeSchema = saveIntakeSchema.extend({
  acceptIncomplete: z.boolean().default(false),
});

/*
 * Builds the answer schema from question definitions, so that new questions
 * need no new code. A draft may have gaps. Set `complete` to require an answer
 * to every visible question; "Unsure" counts and leads to follow-up.
 * Answers to questions outside the definition are dropped.
 */
export function createAnswersSchema(questions, { complete = false } = {}) {
  const fields = Object.fromEntries(
    questions.map(({ key, options }) => [
      key,
      (options
        ? z.enum(options, "Select one of the options.")
        : z.string().trim().max(75, "Use 75 characters or fewer.")
      ).optional(),
    ]),
  );
  return z.object(fields).superRefine((answers, issues) => {
    if (!complete) return;
    for (const { key, required } of getVisibleQuestions(questions, answers))
      if (required && !answers[key])
        issues.addIssue({
          code: "custom",
          path: [key],
          message: "Answer this question.",
        });
  });
}
