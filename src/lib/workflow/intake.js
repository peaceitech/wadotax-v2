/*
 * Intake questions. Every access mode uses these same definitions.
 *
 * Sample content: the questions need owner review, and the server is expected
 * to own them later (docs/API-CONTRACT.md). Screens should read `questions`
 * from the intake service rather than import this file.
 *
 * `context` holds facts that staff record about earlier returns:
 *   hasPriorReturn     a previous WadoTax T1 exists
 *   priorSinTemporary  the earlier SIN began with 9. Never the number itself.
 */
const yesNo = ["yes", "no", "unsure"];
const everyone = ["staff", "guest", "registered"];
const selfEmployed = { key: "selfEmployed", equals: "yes" };

const personalQuestions = [
  {
    key: "addressUnchanged",
    label: () => "Is the address still correct?",
    options: yesNo,
    when: (context) => context.hasPriorReturn,
  },
  {
    key: "temporarySinChange",
    label: () => "Has the SIN beginning with 9 changed?",
    options: ["no", "extended", "new_number", "unsure"],
    when: (context) => context.hasPriorReturn && context.priorSinTemporary,
  },
  {
    key: "addressConfirmed",
    label: () => "Address confirmed privately?",
    options: yesNo,
    when: (context) => !context.hasPriorReturn,
  },
  {
    key: "residency",
    label: () => "Residency for this tax year",
    options: [
      "continuing_resident",
      "newcomer",
      "emigrant",
      "non_resident",
      "other",
      "unsure",
    ],
  },
  {
    key: "maritalStatus",
    label: ({ taxYear }) => `Marital status on December 31, ${taxYear}`,
    options: [
      "single",
      "married",
      "common_law",
      "separated",
      "divorced",
      "widowed",
      "unsure",
    ],
  },
  {
    key: "dependants",
    label: ({ context }) =>
      context.hasPriorReturn ? "Have dependants changed?" : "Any dependants?",
    options: yesNo,
  },
  {
    key: "selfEmployed",
    label: () => "Any self-employment income?",
    options: yesNo,
  },
  {
    key: "vehicleForWork",
    label: () => "Used a vehicle for work?",
    options: yesNo,
    showWhen: selfEmployed,
  },
  {
    key: "gstAccount",
    label: () => "GST/HST account?",
    options: yesNo,
    showWhen: selfEmployed,
  },
];

const generalQuestions = [
  { key: "period", label: () => "Reporting period or notice reference" },
  { key: "scope", label: () => "What help is needed?" },
  {
    key: "authorityConfirmed",
    label: () => "Authority to act confirmed?",
    options: yesNo,
  },
];

const questionsFor = (service) =>
  service === "personal_t1" ? personalQuestions : generalQuestions;

export const getDefinitionVersion = (service, taxYear) =>
  `${service}-${taxYear}-sample`;

// The definition for one engagement, in the shape the API is expected to send.
export function getIntakeQuestions({ service, taxYear, context = {} }) {
  return questionsFor(service)
    .filter(({ when }) => !when || when(context))
    .map(({ key, label, options, showWhen }) => ({
      key,
      label: label({ taxYear, context }),
      type: options ? "choice" : "text",
      ...(options && { options }),
      required: true,
      audience: everyone,
      ...(showWhen && { showWhen }),
    }));
}

// Questions to show for the current answers.
export const getVisibleQuestions = (questions, answers) =>
  questions.filter(
    ({ showWhen }) => !showWhen || answers[showWhen.key] === showWhen.equals,
  );

// Visible questions that are unanswered or answered "Unsure".
export const getOpenQuestions = (questions, answers) =>
  getVisibleQuestions(questions, answers).filter(
    ({ key, type }) =>
      !answers[key] || (type === "choice" && answers[key] === "unsure"),
  );
