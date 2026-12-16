import { serviceTypes } from "@/lib/constants";
import { getToday } from "@/lib/dates";
import { createCustomerSchema, createEngagementSchema } from "@/lib/schemas";
import { isServiceFor, usesPeriod } from "@/lib/workflow/engagements";

export function getYears() {
  const current = Number(getToday().slice(0, 4));
  return [0, 1, 2, 3, 4].map((age) => current - age);
}

// Corporations have no T1 and individuals have no T2.
export const getServices = (customerType) =>
  serviceTypes.filter((service) => isServiceFor(service, customerType));

export function getInitialValues({ customer, name = "", service, user }) {
  const services = getServices(customer?.type ?? "individual");
  return {
    displayName: name,
    type: "individual",
    preferredLanguage: "en",
    accessMode: "staff_assisted",
    channel: customer?.preferredChannel ?? "phone",
    service: services.includes(service) ? service : services[0],
    taxYear: getYears()[0],
    periodStart: "",
    periodEnd: "",
    dueOn: getToday(),
    priority: service === "cra_letter" ? "urgent" : "normal",
    assignedTo: user.id,
  };
}

export const toCustomer = (values) => ({
  displayName: values.displayName,
  type: values.type,
  preferredLanguage: values.preferredLanguage,
  preferredChannel: values.channel,
  accessMode: values.accessMode,
});

export function toEngagement(values, customerId) {
  const withPeriod = usesPeriod(values.service);
  return {
    customerId,
    service: values.service,
    taxYear: values.taxYear,
    periodStart: (withPeriod && values.periodStart) || null,
    periodEnd: (withPeriod && values.periodEnd) || null,
    intakeChannel: values.channel,
    dueOn: values.dueOn || null,
    priority: values.priority,
    assignedTo: values.assignedTo,
  };
}

// For React Hook Form. Checks both records with the server's own schemas.
export const createResolver = (customer) => (values) => {
  const results = [
    createEngagementSchema.safeParse(toEngagement(values, "pending")),
    ...(customer ? [] : [createCustomerSchema.safeParse(toCustomer(values))]),
  ];
  const errors = {};
  for (const { error } of results)
    for (const { path, message } of error?.issues ?? [])
      errors[path[0]] ??= { type: "validation", message };
  return Object.keys(errors).length
    ? { values: {}, errors }
    : { values, errors: {} };
};

const normalize = (name) => name.trim().replace(/\s+/g, " ").toLowerCase();
export const isSameName = (a, b) => normalize(a) === normalize(b);
