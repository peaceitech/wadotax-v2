// Documents each service needs in the original staff prototype. The lists of
// the staff workspace are in questionnaires.js. Delete with the prototype.
const documents = {
  income_slips: "Income slips",
  credit_receipts: "Credit and deduction receipts, if applicable",
  business_records: "Business income and expenses",
  vehicle_records: "Mileage log and vehicle costs",
  financial_statements: "Financial statements",
  shareholder_loans: "Shareholder loan details",
  prior_return: "Prior return, if applicable",
  sales_summary: "Sales summary",
  purchase_records: "Purchase records",
  bank_statements: "Bank statements",
  sales_expense_records: "Sales and expense records",
  cra_notice: "CRA notice",
  supporting_records: "Supporting records",
  form_request: "Form or request details",
};

const required = {
  personal_t1: ["income_slips", "credit_receipts"],
  corporate_t2: ["financial_statements", "shareholder_loans", "prior_return"],
  gst_hst: ["sales_summary", "purchase_records"],
  bookkeeping: ["bank_statements", "sales_expense_records"],
  cra_letter: ["cra_notice", "supporting_records"],
  form: ["form_request", "supporting_records"],
};

// The checklist follows the intake answers, so it changes as they change.
export function getRequiredDocuments({ service, answers = {} }) {
  const keys = [...required[service]];
  if (service === "personal_t1" && answers.selfEmployed === "yes") {
    keys.push("business_records");
    if (answers.vehicleForWork === "yes") keys.push("vehicle_records");
  }
  return keys.map((key) => ({ key, label: documents[key] }));
}
