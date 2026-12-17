/*
 * Giving a customer a copy. Approval, delivery and opening are three facts:
 *   on_hold    the recipient or a file changed, so access stopped
 *   approved   staff approved it, and nothing has been handed over
 *   released   it is in the portal of the recipient
 *   opened     the recipient opened it in the portal
 *   delivered  the email or the handoff at the office was recorded
 *   withdrawn  staff ended it
 */
export function getReleaseState(release, block) {
  const { method, withdrawnAt, deliveredAt, openedAt } = release;
  if (withdrawnAt) return "withdrawn";
  if (deliveredAt) return "delivered";
  if (block) return "on_hold";
  if (method !== "portal") return "approved";
  return openedAt ? "opened" : "released";
}
export const isOpenToCustomer = (state) =>
  ["released", "opened"].includes(state);
