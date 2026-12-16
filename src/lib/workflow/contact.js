import { messageChannels } from "../constants.js";

/*
 * Whether staff may use a channel to reach a customer. Four separate facts
 * decide it, and none of them implies another:
 *   contactRestricted  a supervisor stopped contact
 *   contactVerified    the phone and email were confirmed to be theirs
 *   consents           what they agreed to, by channel
 *   the phone or email itself
 * The preferred channel and the access mode play no part.
 *
 * Returns a code for contactBlockLabels, or null when contact is allowed.
 * The server must check again before anything is sent.
 */
export function getContactBlock(customer, channel) {
  if (customer.contactRestricted) return "restricted";
  if (!customer[getAddressField(channel)]) return "no_address";
  if (!customer.contactVerified) return "unverified";
  const consent = customer.consents[channel];
  const allowed = messageChannels.includes(channel)
    ? consent === "express"
    : consent !== "unsubscribed";
  return allowed ? null : "no_consent";
}

export const getAddressField = (channel) =>
  channel === "email" ? "email" : "phone";

// Enough to tell two customers apart in a list, and no more.
export const maskPhone = (phone) => phone && `•••-•••-${phone.slice(-4)}`;
export const maskEmail = (email) =>
  email && `${email[0]}•••${email.slice(email.indexOf("@"))}`;
