import { periodServices } from "../constants.js";

/*
 * Rules confirmed by the owner for telling engagements apart:
 *   - One original T1 per customer and tax year. Self-employment and rideshare
 *     income belong in that T1.
 *   - T2 belongs to a corporation and a fiscal period. The corporation is the
 *     customer, or an organization that the customer may act for.
 *   - GST/HST and bookkeeping belong to a reporting or service period.
 *   - CRA letters and forms may repeat.
 * An adjustment to a filed T1 is not covered yet; see docs/API-CONTRACT.md.
 */
export const usesPeriod = (service) => periodServices.includes(service);

const customerTypeFor = {
  personal_t1: "individual",
  corporate_t2: "corporation",
};

export const isServiceFor = (service, customerType) =>
  !customerTypeFor[service] || customerTypeFor[service] === customerType;

// Work for a company is compared by company, whoever asked for it.
const isSameTaxpayer = (a, b) =>
  a.organizationId || b.organizationId
    ? a.organizationId === b.organizationId
    : a.customerId === b.customerId;

// The taxpayer's existing engagement for the same work, open or closed.
// A period that is not confirmed yet cannot be compared, so it never matches.
export function findDuplicate(engagements, candidate) {
  const { id, service, taxYear, periodStart, periodEnd } = candidate;
  return engagements.find(
    (item) =>
      item.id !== id &&
      item.service === service &&
      isSameTaxpayer(item, candidate) &&
      (service === "personal_t1"
        ? item.taxYear === taxYear
        : usesPeriod(service) &&
          periodStart &&
          item.periodStart === periodStart &&
          item.periodEnd === periodEnd),
  );
}

// The step staff can record at each status, as [next stage, label].
const stageActions = {
  inquiry: ["open", "Accept inquiry"],
  ready: ["in_progress", "Start preparation"],
  in_progress: ["awaiting_reply", "Wait for a reply"],
  awaiting_reply: ["in_progress", "Reply received"],
};
export function getStageAction(status) {
  const [stage, label] = stageActions[status] ?? [];
  return stage ? { stage, label } : null;
}
