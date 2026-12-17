import { describeAnswer } from "../labels.js";
import { usesPeriod } from "./engagements.js";

/*
 * The checks that a preparer makes before a case goes to review. They are
 * derived from the service, the submitted intake, the documents and the
 * period, so no case has a list of its own. Samples until the owner and a
 * tax lead approve them. Like the questionnaires, these belong to the server:
 * screens receive them and never import this file.
 *
 * `documents` and `answers` name what a check covers. One that is still open
 * blocks the check.
 */
const check = (key, label, question, hint, covers = {}) => ({
  key,
  label,
  question,
  hint,
  documents: [],
  answers: [],
  ...covers,
});

const byService = {
  personal_t1: [
    check(
      "household",
      "Household",
      "Do the household details agree with the confirmed intake?",
      "Check for changes since the previous return.",
      {
        answers: [
          "residence",
          "movedToCanada",
          "maritalStatus",
          "maritalChanged",
          "dependants",
          "dependantsChanged",
          "dependantCount",
          "childcare",
        ],
        documents: [
          "arrival_records",
          "releve_slips",
          "partner_income",
          "childcare_receipts",
        ],
      },
    ),
    check(
      "income",
      "Income sources",
      "Does the return include every income source reported?",
      "Compare the intake selections with the working file.",
      {
        answers: ["incomeSources"],
        documents: [
          "t4_slips",
          "business_income",
          "platform_summary",
          "investment_slips",
          "rental_records",
          "pension_slips",
          "other_income",
        ],
      },
    ),
    check(
      "expenses",
      "Business and vehicle expenses",
      "Do the expense summaries match the supporting records?",
      "Check the year, the vehicle and the business-use entries.",
      {
        answers: ["vehicle", "businessExpenses", "gstRegistered"],
        documents: [
          "mileage_log",
          "vehicle_expenses",
          "expense_receipts",
          "gst_records",
        ],
        optional: true,
      },
    ),
  ],
  gst_hst: [
    check(
      "account",
      "Account and previous filing",
      "Does the work follow on from the last reporting record?",
      "Compare the method and the closing figures of the last period.",
      {
        answers: ["businessType", "gstMethod"],
        documents: ["account_summary", "previous_filing"],
      },
    ),
    check(
      "sales",
      "Sales summary",
      "Does the sales summary agree with the working file?",
      "Check that every record covers this period.",
      {
        answers: ["sales", "foreignSales"],
        documents: ["sales_records", "export_records"],
      },
    ),
    check(
      "expenses",
      "Expense receipts",
      "Are all claimed expenses supported by receipts?",
      "Look for receipts from another period, and for duplicates.",
      {
        answers: ["purchases", "equipment"],
        documents: ["expense_receipts", "equipment_invoices"],
      },
    ),
  ],
  corporate_t2: [
    check(
      "statements",
      "Financial statements",
      "Do the statements agree with the general ledger?",
      "Compare the closing balances at the fiscal year end.",
      { documents: ["financial_statements", "general_ledger"] },
    ),
    check(
      "previous",
      "Previous return",
      "Do the opening balances match the previous T2?",
      "Use the assessed figures, not the filed ones, when they differ.",
      {
        answers: ["firstReturn"],
        documents: ["previous_filing", "incorporation_documents"],
      },
    ),
    check(
      "corporate",
      "Corporate records",
      "Are payroll, dividends, loans, assets and ownership covered?",
      "Check each answer that was Yes against its record.",
      {
        answers: [
          "payroll",
          "dividends",
          "shareholderLoans",
          "assets",
          "ownershipChanged",
          "foreignTransactions",
        ],
        documents: [
          "payroll_summary",
          "dividend_records",
          "loan_ledger",
          "asset_records",
          "ownership_records",
          "foreign_records",
        ],
      },
    ),
  ],
  bookkeeping: [
    check(
      "accounts",
      "Bank and card accounts",
      "Is every account reconciled for this period?",
      "Compare the closing balance with the statement.",
      {
        answers: ["accountCount", "creditCards"],
        documents: ["bank_statements", "card_statements"],
      },
    ),
    check(
      "records",
      "Sales and expenses",
      "Is every sale and expense recorded once?",
      "Look for transfers that were recorded as income.",
      {
        answers: ["recordKeeping", "payroll", "cashSales", "unpaidInvoices"],
        documents: [
          "sales_expense_records",
          "payroll_summary",
          "cash_log",
          "unpaid_invoices",
        ],
      },
    ),
  ],
  cra_letter: [
    check(
      "notice",
      "CRA notice",
      "Does the reply answer what the notice asks for?",
      "Check the reference, the reply deadline and every page.",
      {
        answers: ["letterSubject", "hasDeadline", "alreadyReplied"],
        documents: ["cra_letter", "previous_correspondence"],
      },
    ),
    check(
      "support",
      "Supporting records",
      "Is each point in the reply supported by a record?",
      "Send only what the notice asks for.",
      {
        answers: ["proofRequested", "paymentMade"],
        documents: ["requested_evidence", "payment_confirmation"],
      },
    ),
  ],
  form: [
    check(
      "form",
      "Form details",
      "Is this the right form for the request?",
      "Check the version and the instructions of the form.",
      {
        answers: ["formType", "previousApplication"],
        documents: ["form_instructions", "previous_application"],
      },
    ),
    check(
      "people",
      "People and signatures",
      "Are the people and signers on the form correct?",
      "Check who must sign, and for whom.",
      {
        answers: ["formFor", "otherSigner", "supportingLetter"],
        documents: [
          "residence_records",
          "dependant_information",
          "supporting_letter",
          "signer_information",
        ],
      },
    ),
  ],
};

const identity = check(
  "identity",
  "Identity and profile",
  "Does this intake belong to the correct customer?",
  "Match the customer ID, and the year or period.",
  { answers: ["contactCurrent", "identityHelp", "sinChange"] },
);
const company = check(
  "company",
  "Company and authority",
  "Is this the right company, and may this person act for it?",
  "Check the role and the company record.",
  { answers: ["providedBy"] },
);
const period = check(
  "period",
  "Reporting period",
  "Does the work cover the confirmed period?",
  "Compare the start and end dates with every record.",
  { answers: ["periodCorrect"] },
);
const checklist = check(
  "documents",
  "Document checklist",
  "Are all requested documents verified?",
  "Look at rejected and replacement documents too.",
);
const summary = check(
  "summary",
  "Preparation summary",
  "Is the working file ready for independent review?",
  "Check that the attachment matches this case and revision.",
);

const settled = ["accepted", "not_needed"];
const isOpen = ({ status }) => !settled.includes(status);
const plural = (count, one, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

// Changes whenever the evidence does. It only compares, and protects nothing.
function stamp(value) {
  let result = 5381;
  for (const letter of JSON.stringify(value))
    result = ((result * 33) ^ letter.codePointAt(0)) >>> 0;
  return result.toString(36);
}

/*
 * The checks of one case, each with its evidence and what blocks it.
 *   questions, answers  the intake questions that apply, and their answers
 *   requirements        the document checklist with its files
 *   openReviews         keys of answers that staff still have to settle
 *   workingFile         { name, revision } or null
 */
export function getPreparationChecks({
  engagement,
  customer,
  organization,
  questions,
  answers,
  intakeState,
  requirements,
  openReviews,
  revision,
  workingFile,
}) {
  const { service, taxYear, periodStart, periodEnd } = engagement;
  const own = byService[service];
  const list = [
    identity,
    organization && company,
    usesPeriod(service) && period,
    ...own,
    checklist,
    summary,
  ].filter(Boolean);
  const covered = list.flatMap((item) => item.answers);
  const covers = usesPeriod(service)
    ? [periodStart && `${periodStart} to ${periodEnd}`]
    : [taxYear];

  return list
    .map((item) => {
      const { key } = item;
      const files =
        key === "documents"
          ? requirements
          : requirements.filter((need) => item.documents.includes(need.key));
      // Typed answers can hold personal details, so they stay in the intake.
      const replies = questions.filter(
        (question) =>
          item.answers.includes(question.key) && question.type !== "text",
      );
      const facts = [
        ...(key === "identity"
          ? [
              ["Customer", `${customer.displayName} · ${customer.reference}`],
              [
                "Identity",
                customer.identityVerified ? "Verified" : "Not verified",
              ],
            ]
          : []),
        ...(key === "company"
          ? [["Company", `${organization.displayName}`]]
          : []),
        ...(["identity", "period"].includes(key)
          ? [["Covers", covers[0] || "Not confirmed"]]
          : []),
        ...(key === "summary"
          ? [
              ["Intake", intakeState === "submitted" ? "Submitted" : "Open"],
              ["Working file", workingFile?.name ?? "Not attached"],
            ]
          : []),
        ...replies.map((question) => [
          question.label,
          describeAnswer(question, answers[question.key]),
        ]),
      ].map(([label, value]) => [label, String(value)]);

      const waiting = files.filter(isOpen);
      const blockers = [
        key === "identity" &&
          !customer.identityVerified &&
          "The customer’s identity is not verified.",
        key === "period" && !periodStart && "The period is not confirmed.",
        ...(key === "documents"
          ? [
              waiting.length &&
                `${plural(waiting.length, "document is", "documents are")} not verified.`,
            ]
          : waiting.map(({ label, status }) =>
              status === "missing"
                ? `${label}: missing.`
                : `${label}: received, not verified.`,
            )),
        ...questions
          .filter(
            (question) =>
              openReviews.includes(question.key) &&
              (item.answers.includes(question.key) ||
                // Every open answer stops at least the last check.
                (key === "summary" && !covered.includes(question.key))),
          )
          .map(({ label }) => `Uncertain answer: ${label}`),
        key === "summary" &&
          intakeState !== "submitted" &&
          "The intake is not submitted.",
        key === "summary" &&
          workingFile?.revision !== revision &&
          `Attach the working file for revision ${revision}.`,
      ].filter(Boolean);

      const verified = files.filter(({ status }) => status === "accepted");
      const text = blockers.length
        ? "Something is still open for this check. Resolve it before confirming."
        : key === "summary"
          ? `The working file for revision ${revision} is attached. Customer authorization is a separate step.`
          : files.length
            ? verified.length
              ? `${plural(verified.length, "supporting document is", "supporting documents are")} verified.`
              : "The listed documents are not needed for this case."
            : key === "company"
              ? "The authority for this company is verified."
              : "Compare these details with the working file.";
      const documents = files.map(({ key, label, status, documents }) => ({
        key,
        label,
        status,
        files: documents.map(({ id, fileName, status }) => ({
          id,
          fileName,
          status,
        })),
      }));
      return {
        key,
        label: item.label,
        question: item.question,
        hint: item.hint,
        evidence: {
          text,
          facts,
          documents,
          source: files.length
            ? `Document center · ${verified.length} of ${files.length} verified`
            : key === "summary"
              ? `Working file · Revision ${revision}`
              : replies.length
                ? "Confirmed intake"
                : "Customer 360",
          // Sent back with a decision, so that it is about this evidence.
          stamp: stamp([facts, documents]),
        },
        blockers,
        empty: item.optional && !files.length && !replies.length,
      };
    })
    .filter(({ empty }) => !empty)
    .map(({ empty, ...item }) => item);
}
