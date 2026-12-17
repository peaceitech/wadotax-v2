/*
 * The first, short set of intake questions. Only the original staff prototype
 * still uses it, so that the prototype stays as it was. The questions of the
 * staff workspace are in questionnaires.js. Delete this part, down to the
 * rules below, with the prototype.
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

/*
 * Rules for any definition: the sample above, or questionnaires.js.
 * An answer is a code, a date, text, or a list of codes ("multiple").
 */
const toList = (answer) => [answer ?? []].flat().filter(Boolean);
const isAnswered = (answer) => toList(answer).length > 0;
const holds = ({ key, equals, anyOf = [equals] }, answers) =>
  toList(answers[key]).some((value) => anyOf.includes(value));

// Questions to show for the current answers. An answer to a hidden question
// never opens another one.
export function getVisibleQuestions(questions, answers) {
  const active = {};
  return questions.filter(({ key, showWhen }) => {
    if (showWhen && !holds(showWhen, active)) return false;
    active[key] = answers[key];
    return true;
  });
}

// Only the answers that still apply.
export const getActiveAnswers = (questions, answers) =>
  Object.fromEntries(
    getVisibleQuestions(questions, answers)
      .filter(({ key }) => isAnswered(answers[key]))
      .map(({ key }) => [key, answers[key]]),
  );

export const getUnanswered = (questions, answers) =>
  getVisibleQuestions(questions, answers).filter(
    ({ key }) => !isAnswered(answers[key]),
  );

const isUnsure = ({ key, type, allowUnsure }, answers) =>
  (type !== "text" || allowUnsure) && toList(answers[key]).includes("unsure");

// Visible questions that are unanswered or answered "Unsure".
export const getOpenQuestions = (questions, answers) =>
  getVisibleQuestions(questions, answers).filter(
    (question) =>
      !isAnswered(answers[question.key]) || isUnsure(question, answers),
  );

// Answered questions that staff must look at before work can start.
export const getReviewQuestions = (questions, answers) =>
  getVisibleQuestions(questions, answers).filter(
    (question) =>
      isUnsure(question, answers) ||
      (question.reviewWhen === "any"
        ? isAnswered(answers[question.key])
        : question.reviewWhen &&
          holds({ key: question.key, anyOf: question.reviewWhen }, answers)),
  );

// The documents that the answers call for, each one once.
export function getChecklist({ questions, documents }, answers) {
  const active = getActiveAnswers(questions, answers);
  return documents
    .filter(({ when }) => !when || when.some((rule) => holds(rule, active)))
    .map(({ key, label }) => ({ key, label }));
}
