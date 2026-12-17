"use client";

import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { documentRequirements } from "@/services";
import { DocumentList } from "./document-list";

// The checklist of one engagement, or of all of a customer's open work.
export function Documents({ customer, engagementId, onRequest }) {
  const { revision } = useStaff();
  const query = engagementId ? { engagementId } : { customerId: customer.id };
  const request = useRequest(
    (signal) => documentRequirements.list(query, { signal }),
    `${customer.id} ${engagementId} ${revision}`,
    { keepPrevious: true },
  );
  return (
    <DocumentList
      request={request}
      customer={customer}
      onRequest={onRequest}
      showService={!engagementId}
    />
  );
}
