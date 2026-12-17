import { intakeSteps } from "../constants.js";

/*
 * The questions, document rules and review rules of every service. The same
 * definition serves staff, guest and portal customers.
 *
 * Sample content: the owner must review the questions and lists, and the
 * server is expected to own them later (docs/API-CONTRACT.md). Only the mock
 * server imports this file. Screens use what intake.get() returns.
 *
 * Everything returned is plain data:
 *   showWhen    { key, anyOf }: ask only after one of these answers. The
 *               question it depends on always comes earlier in the list
 *   reviewWhen  answers that staff must check, or "any". "Unsure" always counts
 *   when        for a document: any of these conditions asks for it. Without
 *               conditions it is always needed
 *
 * `context` holds facts that the server works out:
 *   returning         an earlier T1 was completed here
 *   known             the customer had a service here before
 *   askSinChange      a restricted flag. Never the number or the reason
 *   identityVerified
 *   hasPeriod         the engagement has its reporting dates
 *   hasOrganization   the engagement names a company
 */
const RELEASE = "v1";
const yesNo = ["yes", "no"];
const isYes = (key) => ({ key, anyOf: ["yes"] });

const choice = (step, key, label, options = yesNo, extra) => ({
  step,
  key,
  label,
  type: "choice",
  options: [...options, "unsure"],
  ...extra,
});
const date = (step, key, label, extra) => ({
  step,
  key,
  label,
  type: "date",
  allowUnsure: true,
  ...extra,
});
const text = (step, key, label, extra) => ({
  step,
  key,
  label,
  type: "text",
  allowUnsure: true,
  maxLength: 160,
  ...extra,
});
const doc = (key, label, ...when) => ({
  key,
  label,
  ...(when.length && { when }),
});

const [DETAILS, SITUATION, ACTIVITY] = intakeSteps;

const contactCurrent = choice(
  DETAILS,
  "contactCurrent",
  "Are your contact details still correct?",
  yesNo,
  { reviewWhen: ["no"] },
);
const identityHelp = choice(
  DETAILS,
  "identityHelp",
  "Do you need help confirming your identity?",
  yesNo,
  { reviewWhen: ["yes"] },
);

/* Personal T1 */

const worksForSelf = {
  key: "incomeSources",
  anyOf: ["self_employment", "rideshare"],
};
const earns = (source) => ({ key: "incomeSources", anyOf: [source] });

function personalTax({ taxYear, context }) {
  const { returning } = context;
  const inYear = { min: `${taxYear}-01-01`, max: `${taxYear}-12-31` };
  return {
    labels: ["Personal details", "Household", "Income sources"],
    questions: [
      returning &&
        choice(
          DETAILS,
          "addressCurrent",
          "Is your current address still correct?",
          yesNo,
          { reviewWhen: ["no"] },
        ),
      text(
        DETAILS,
        "newAddress",
        returning ? "What is your new address?" : "What is your address?",
        {
          hint: "Staff check it before your profile changes.",
          reviewWhen: "any",
          ...(returning && {
            showWhen: { key: "addressCurrent", anyOf: ["no"] },
          }),
        },
      ),
      returning &&
        context.askSinChange &&
        choice(
          DETAILS,
          "sinChange",
          "Has your SIN changed since your last return?",
          ["no_change", "extended", "new_number"],
          {
            hint: "Choose an answer only. Never type a SIN here.",
            reviewWhen: ["extended", "new_number"],
          },
        ),
      !returning &&
        choice(
          DETAILS,
          "movedToCanada",
          `Did you move to Canada in ${taxYear}?`,
        ),
      choice(
        DETAILS,
        "residence",
        `Where did you live on December 31, ${taxYear}?`,
        ["ontario", "quebec", "other_province", "outside_canada"],
        { reviewWhen: ["outside_canada"] },
      ),
      choice(
        SITUATION,
        "maritalStatus",
        `What was your marital status on December 31, ${taxYear}?`,
        ["single", "married", "common_law", "separated", "divorced", "widowed"],
      ),
      choice(
        SITUATION,
        "maritalChanged",
        `Did your marital status change in ${taxYear}?`,
      ),
      date(SITUATION, "maritalChangedOn", "When did it change?", {
        ...inYear,
        showWhen: isYes("maritalChanged"),
      }),
      choice(
        SITUATION,
        "partnerResidence",
        "Where did your spouse or partner live?",
        ["in_canada", "outside_canada"],
        {
          reviewWhen: ["outside_canada"],
          showWhen: { key: "maritalStatus", anyOf: ["married", "common_law"] },
        },
      ),
      choice(
        SITUATION,
        "dependants",
        `Did you support any dependants in ${taxYear}?`,
      ),
      returning &&
        choice(
          SITUATION,
          "dependantsChanged",
          "Have your dependants changed since your last return?",
          yesNo,
          { reviewWhen: ["yes"], showWhen: isYes("dependants") },
        ),
      choice(
        SITUATION,
        "dependantCount",
        "How many dependants?",
        ["one", "two", "three_or_more"],
        { showWhen: isYes("dependants") },
      ),
      choice(SITUATION, "childcare", "Did you pay for childcare?", yesNo, {
        showWhen: isYes("dependants"),
      }),
      {
        step: ACTIVITY,
        key: "incomeSources",
        label: `How did you earn income in ${taxYear}?`,
        hint: "Select all that apply.",
        type: "multiple",
        options: [
          "employment",
          "self_employment",
          "rideshare",
          "investments",
          "rental",
          "pension",
          "other_income",
          "no_income",
          "unsure",
        ],
        exclusive: ["no_income", "unsure"],
      },
      choice(ACTIVITY, "vehicle", "Did you use a vehicle for work?", yesNo, {
        showWhen: worksForSelf,
      }),
      choice(
        ACTIVITY,
        "businessExpenses",
        "Did you have other business expenses?",
        yesNo,
        { showWhen: worksForSelf },
      ),
      choice(
        ACTIVITY,
        "gstRegistered",
        "Were you registered for GST/HST?",
        yesNo,
        { showWhen: worksForSelf },
      ),
    ],
    documents: [
      doc("arrival_records", "Arrival records", isYes("movedToCanada")),
      doc("releve_slips", "Relevé slips, if applicable", {
        key: "residence",
        anyOf: ["quebec"],
      }),
      doc("partner_income", "Spouse or partner income information", {
        key: "maritalStatus",
        anyOf: ["married", "common_law"],
      }),
      doc("childcare_receipts", "Childcare receipts", isYes("childcare")),
      doc("t4_slips", "T4 employment slips", earns("employment")),
      doc(
        "business_income",
        "Business income summary",
        earns("self_employment"),
      ),
      doc("platform_summary", "Annual platform summary", earns("rideshare")),
      doc("mileage_log", "Mileage log", isYes("vehicle")),
      doc("vehicle_expenses", "Vehicle expenses", isYes("vehicle")),
      doc(
        "expense_receipts",
        "Business expense receipts",
        isYes("businessExpenses"),
      ),
      doc("gst_records", "GST/HST records", isYes("gstRegistered")),
      doc("investment_slips", "Investment slips", earns("investments")),
      doc("rental_records", "Rental income and expenses", earns("rental")),
      doc("pension_slips", "Pension or benefit slips", earns("pension")),
      doc("other_income", "Other income records", earns("other_income")),
    ],
  };
}

/* Services with a reporting, fiscal or service period */

// The dates come from the engagement. The answer never changes them: staff
// confirm a period on the case.
const periodQuestion = ({ context }, label) =>
  context.hasPeriod
    ? choice(SITUATION, "periodCorrect", label, yesNo, {
        hint: "Staff confirm the dates separately.",
        reviewWhen: ["no"],
      })
    : text(SITUATION, "periodNeeded", "Which dates should this cover?", {
        hint: "No dates are on the case yet. Staff confirm them.",
        reviewWhen: "any",
      });

const salesTax = (input) => ({
  labels: ["Contact details", "Business activity", "Sales and expenses"],
  questions: [
    !input.context.hasOrganization &&
      choice(
        SITUATION,
        "businessType",
        "Which business is reporting?",
        ["sole_proprietor", "corporation"],
        { reviewWhen: ["corporation"] },
      ),
    choice(SITUATION, "gstMethod", "Which method was used?", [
      "regular_method",
      "quick_method",
    ]),
    periodQuestion(input, "Are the reporting dates above correct?"),
    choice(ACTIVITY, "sales", "Were there sales this period?"),
    choice(ACTIVITY, "foreignSales", "Were there sales outside Canada?"),
    choice(ACTIVITY, "purchases", "Were there business purchases?"),
    choice(ACTIVITY, "equipment", "Was equipment purchased?"),
  ],
  documents: [
    doc("account_summary", "GST/HST account summary"),
    doc("previous_filing", "Previous reporting record"),
    doc("sales_records", "Sales records", isYes("sales")),
    doc("export_records", "Export records", isYes("foreignSales")),
    doc("expense_receipts", "Expense receipts", isYes("purchases")),
    doc("equipment_invoices", "Equipment invoices", isYes("equipment")),
  ],
});

const corporateTax = (input) => ({
  labels: ["Contact details", "Corporation", "Financial activity"],
  questions: [
    periodQuestion(input, "Is the fiscal period above correct?"),
    choice(
      SITUATION,
      "providedBy",
      "Who is providing the information?",
      ["director", "authorized_contact", "bookkeeper"],
      {
        hint: "This does not confirm authority. Staff verify it separately.",
        reviewWhen: ["authorized_contact", "bookkeeper"],
      },
    ),
    choice(SITUATION, "firstReturn", "Is this the first corporate return?"),
    choice(ACTIVITY, "payroll", "Was payroll issued?"),
    choice(ACTIVITY, "dividends", "Were dividends paid?"),
    choice(ACTIVITY, "shareholderLoans", "Were there shareholder loans?"),
    choice(ACTIVITY, "assets", "Were assets bought or sold?"),
    choice(ACTIVITY, "ownershipChanged", "Did ownership change?", yesNo, {
      reviewWhen: ["yes"],
    }),
    choice(
      ACTIVITY,
      "foreignTransactions",
      "Were there transactions outside Canada?",
    ),
  ],
  documents: [
    doc("financial_statements", "Financial statements"),
    doc("general_ledger", "General ledger"),
    doc(
      "incorporation_documents",
      "Incorporation documents",
      isYes("firstReturn"),
    ),
    doc("previous_filing", "Previous T2 and assessment", {
      key: "firstReturn",
      anyOf: ["no"],
    }),
    doc("payroll_summary", "Payroll summary", isYes("payroll")),
    doc("dividend_records", "Dividend records", isYes("dividends")),
    doc("loan_ledger", "Shareholder loan ledger", isYes("shareholderLoans")),
    doc("asset_records", "Asset records", isYes("assets")),
    doc("ownership_records", "Ownership records", isYes("ownershipChanged")),
    doc(
      "foreign_records",
      "Foreign transaction records",
      isYes("foreignTransactions"),
    ),
  ],
});

const bookkeeping = (input) => ({
  labels: ["Contact details", "Business setup", "Transactions"],
  questions: [
    periodQuestion(input, "Is the service period above correct?"),
    choice(SITUATION, "recordKeeping", "How are records kept?", [
      "accounting_software",
      "spreadsheet",
      "paper_records",
    ]),
    choice(SITUATION, "accountCount", "How many bank accounts are included?", [
      "one",
      "two",
      "three_or_more",
    ]),
    choice(ACTIVITY, "creditCards", "Were business credit cards used?"),
    choice(ACTIVITY, "payroll", "Were employees paid?"),
    choice(ACTIVITY, "cashSales", "Were there cash sales?"),
    choice(ACTIVITY, "unpaidInvoices", "Are any invoices outstanding?"),
  ],
  documents: [
    doc("bank_statements", "Bank statements"),
    doc("sales_expense_records", "Sales and expense records"),
    doc("card_statements", "Card statements", isYes("creditCards")),
    doc("payroll_summary", "Payroll summary", isYes("payroll")),
    doc("cash_log", "Cash log", isYes("cashSales")),
    doc("unpaid_invoices", "Unpaid invoices", isYes("unpaidInvoices")),
  ],
});

/* CRA letters and forms */

const craLetter = () => ({
  labels: ["Contact details", "Letter details", "Response"],
  questions: [
    choice(SITUATION, "letterSubject", "What is the letter about?", [
      "cra_review",
      "assessment",
      "balance_owing",
      "other",
    ]),
    choice(
      SITUATION,
      "hasDeadline",
      "Does the letter show a response deadline?",
    ),
    date(SITUATION, "deadline", "Which deadline does it show?", {
      hint: "Staff check it on the letter. The case deadline does not change by itself.",
      reviewWhen: "any",
      showWhen: isYes("hasDeadline"),
    }),
    choice(ACTIVITY, "alreadyReplied", "Has anyone already replied?"),
    choice(ACTIVITY, "proofRequested", "Has the CRA asked for proof?"),
    choice(ACTIVITY, "paymentMade", "Was a payment made?"),
  ],
  documents: [
    doc("cra_letter", "CRA letter, all pages"),
    doc(
      "previous_correspondence",
      "Previous correspondence",
      isYes("alreadyReplied"),
    ),
    doc("requested_evidence", "Requested evidence", isYes("proofRequested")),
    doc("payment_confirmation", "Payment confirmation", isYes("paymentMade")),
  ],
});

const formPreparation = () => ({
  labels: ["Contact details", "Form details", "Supporting details"],
  questions: [
    choice(SITUATION, "formType", "Which form is needed?", [
      "benefits_form",
      "residency_form",
      "other",
    ]),
    text(SITUATION, "formName", "What is the form called?", {
      reviewWhen: "any",
      showWhen: { key: "formType", anyOf: ["other"] },
    }),
    choice(
      SITUATION,
      "formFor",
      "Who is the form for?",
      ["myself", "a_dependant", "a_business"],
      { reviewWhen: ["a_business"] },
    ),
    choice(ACTIVITY, "previousApplication", "Is there a previous application?"),
    choice(ACTIVITY, "supportingLetter", "Is a supporting letter available?"),
    choice(ACTIVITY, "otherSigner", "Does another person need to sign?"),
  ],
  documents: [
    doc("form_instructions", "Form instructions"),
    doc("residence_records", "Residence records", {
      key: "formType",
      anyOf: ["residency_form"],
    }),
    doc("dependant_information", "Dependant information", {
      key: "formFor",
      anyOf: ["a_dependant"],
    }),
    doc(
      "previous_application",
      "Previous application",
      isYes("previousApplication"),
    ),
    doc("supporting_letter", "Supporting letter", isYes("supportingLetter")),
    doc("signer_information", "Signer information", isYes("otherSigner")),
  ],
});

const builders = {
  personal_t1: personalTax,
  corporate_t2: corporateTax,
  gst_hst: salesTax,
  bookkeeping,
  cra_letter: craLetter,
  form: formPreparation,
};

export const getQuestionnaireVersion = (service, taxYear) =>
  `${service}-${taxYear}-${RELEASE}`;

export function getQuestionnaire({ service, taxYear, context = {} }) {
  const { labels, questions, documents } = builders[service]({
    taxYear,
    context,
  });
  // Details that staff took a moment ago are not asked again.
  const opening = [
    (context.known || service !== "personal_t1") && contactCurrent,
    !context.identityVerified && identityHelp,
  ];
  return {
    steps: [...labels, "Documents", "Review"].map((label, index) => ({
      key: intakeSteps[index],
      label,
    })),
    questions: [...opening, ...questions]
      .filter(Boolean)
      .map((question) => ({ ...question, required: true })),
    documents,
  };
}
