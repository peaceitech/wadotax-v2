import { contactChannels, serviceTypes } from "@/lib/constants";
import { getToday } from "@/lib/dates";
import { createCustomerSchema, createEngagementSchema } from "@/lib/schemas";
import { toPhone } from "@/lib/workflow/contact";
import { isServiceFor, usesPeriod } from "@/lib/workflow/engagements";

// Values of selects that stand for "no record".
export const SELF = "self";
export const UNASSIGNED = "unassigned";

export function getYears() {
  const current = Number(getToday().slice(0, 4));
  return [0, 1, 2, 3, 4].map((age) => current - age);
}

// Corporations have no T1. A person sees T2, because they may act for a
// company.
export const getServices = (customerType) =>
  serviceTypes.filter(
    (service) =>
      service === "corporate_t2" || isServiceFor(service, customerType),
  );

const toErrors = (results) => {
  const errors = {};
  for (const { error } of results)
    for (const { path, message } of error?.issues ?? [])
      errors[path[0]] ??= { type: "validation", message };
  return errors;
};
const resolve = (values, errors) =>
  Object.keys(errors).length ? { values: {}, errors } : { values, errors: {} };
const requireText = (errors, key, text, message) => {
  if (!text.trim()) errors[key] = { type: "required", message };
};

/* New customer */

// Starts the form with what staff already typed in the search.
export function getNewCustomerValues(search) {
  const text = search.trim();
  const values = {
    type: "individual",
    firstName: "",
    lastName: "",
    companyName: "",
    preferredLanguage: "en",
    preferredChannel: "phone",
    phone: "",
    email: "",
  };
  if (text.includes("@"))
    return { ...values, email: text, preferredChannel: "email" };
  if (text.replace(/\D/g, "").length >= 7)
    return { ...values, phone: toPhone(text) };
  if (/\d/.test(text)) return values;
  const [firstName, ...rest] = text.split(/\s+/);
  return { ...values, firstName, lastName: rest.join(" ") };
}

const getDisplayName = ({ type, firstName, lastName, companyName }) =>
  (type === "corporation" ? companyName : `${firstName} ${lastName}`)
    .trim()
    .replace(/\s+/g, " ");

// What is compared with existing customers.
export const toDetails = (values) => ({
  displayName:
    values.type === "individual" && !values.lastName.trim()
      ? ""
      : getDisplayName(values),
  phone: toPhone(values.phone) || null,
  email: values.email.trim() || null,
});

export const toNewCustomer = (values) => ({
  ...toDetails(values),
  type: values.type,
  preferredLanguage: values.preferredLanguage,
  preferredChannel: values.preferredChannel,
});

export const newCustomerResolver = (values) => {
  const errors = toErrors([
    createCustomerSchema.safeParse({
      ...toNewCustomer(values),
      accessMode: "staff_assisted",
    }),
  ]);
  const { displayName: nameError, ...others } = errors;
  if (values.type === "corporation") {
    if (nameError) others.companyName = nameError;
  } else {
    requireText(others, "firstName", values.firstName, "Enter a first name.");
    requireText(others, "lastName", values.lastName, "Enter a last name.");
    if (nameError && !others.firstName && !others.lastName)
      others.lastName = nameError;
  }
  // The preferred contact is of no use without its address.
  if (values.preferredChannel === "email")
    requireText(others, "email", values.email, "Enter an email address.");
  else requireText(others, "phone", values.phone, "Enter a phone number.");
  return resolve(values, others);
};

export const contactOptions = contactChannels;

/* Service */

// Staff who walk a customer through everything need the fewest choices.
export const defaultVisit = {
  accessMode: "staff_assisted",
  channel: "walk_in",
};

export const getServiceValues = ({ service, userId }) => ({
  service,
  taxpayer: SELF,
  taxYear: getYears()[0],
  periodStart: "",
  periodEnd: "",
  dueOn: getToday(),
  priority: getPriority(service),
  assignedTo: userId,
});

export const getPriority = (service) =>
  service === "cra_letter" ? "urgent" : "normal";

// `customer`: { id, type }. `ownOrganizationId` is set for a company.
export function toEngagement(values, { customer, ownOrganizationId, channel }) {
  const withPeriod = usesPeriod(values.service);
  const periodEnd = (withPeriod && values.periodEnd) || null;
  const chosen = [SELF, ""].includes(values.taxpayer) ? null : values.taxpayer;
  return {
    customerId: customer.id ?? "pending",
    organizationId: !withPeriod
      ? null
      : customer.type === "corporation"
        ? ownOrganizationId
        : chosen,
    service: values.service,
    // A period belongs to the year in which it ends.
    taxYear: periodEnd ? Number(periodEnd.slice(0, 4)) : values.taxYear,
    periodStart: (withPeriod && values.periodStart) || null,
    periodEnd,
    intakeChannel: channel,
    dueOn: values.dueOn || null,
    priority: values.priority,
    assignedTo: values.assignedTo === UNASSIGNED ? null : values.assignedTo,
  };
}

// Checks the record with the server's own schema, and that a T2 names its
// company and fiscal period.
export const createServiceResolver = (context) => (values) => {
  const { taxYear, ...errors } = toErrors([
    createEngagementSchema.safeParse(toEngagement(values, context)),
  ]);
  if (taxYear)
    errors[
      usesPeriod(values.service) && values.periodEnd ? "periodEnd" : "taxYear"
    ] ??= taxYear;
  if (!getServices(context.customer.type).includes(values.service))
    errors.service ??= { message: "Select a service." };
  if (values.service === "corporate_t2") {
    if (!values.periodStart)
      errors.periodStart ??= { message: "Enter the fiscal period." };
    if (!values.periodEnd)
      errors.periodEnd ??= { message: "Enter the fiscal period." };
    if (
      context.customer.type === "individual" &&
      [SELF, ""].includes(values.taxpayer)
    )
      errors.taxpayer = { message: "Select a company." };
  }
  return resolve(values, errors);
};
