import { engagements } from "./engagements.js";
import { serviceOfferings } from "./service-offerings.js";

// Every engagement starts with a draft invoice for the sample fee.
export const newInvoice = ({ id, customerId, service }) => ({
  id: id.replace("eng", "inv"),
  engagementId: id,
  customerId,
  status: "draft",
  subtotal: serviceOfferings.find((offering) => offering.service === service)
    .fee,
  version: 1,
});

export const invoices = engagements.map(newInvoice);
