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

// The channels that a request for documents may use for this customer.
export const getRequestChannels = (customer) =>
  ["email", ...messageChannels].filter(
    (channel) => !getContactBlock(customer, channel),
  );

export const getAddressField = (channel) =>
  channel === "email" ? "email" : "phone";

// "(416) 555-0100" and "+1 416 555 0100" become "416-555-0100". Anything that
// is not a ten-digit number stays as typed, so that the schema can explain it.
export function toPhone(text) {
  const digits = text.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return digits.length === 10 && /^[\d\s().+-]+$/.test(text.trim())
    ? `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`
    : text.trim();
}

const simplify = (text) => text?.trim().replace(/\s+/g, " ").toLowerCase();

/*
 * What a new person shares with an existing customer: "name", "phone" or
 * "email". A shared phone is often a relative, so a match is a question for
 * staff. It proves nothing about identity.
 */
export const findSharedDetails = (details, customer) =>
  ["displayName", "phone", "email"].filter(
    (key) =>
      simplify(details[key]) &&
      simplify(details[key]) === simplify(customer[key]),
  );

// Enough to tell two customers apart in a list, and no more.
export const maskPhone = (phone) => phone && `•••-•••-${phone.slice(-4)}`;
export const maskEmail = (email) =>
  email && `${email[0]}•••${email.slice(email.indexOf("@"))}`;
