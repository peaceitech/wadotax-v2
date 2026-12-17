"use client";

import { useState } from "react";
import { Identity } from "@/components/shared/identity";
import {
  RelatedWork,
  useRelatedWork,
} from "@/features/customer-360/related-work";
import { CasePicker } from "@/features/documents/case-picker";
import { useRequest } from "@/hooks/use-request";
import { getWorkLabel } from "@/lib/labels";
import { staffUsers } from "@/services";

/*
 * Whose work a new task or appointment belongs to. Opened from a customer or
 * a case, the customer is fixed and staff choose one of their services.
 * Opened from a list, staff find the case first.
 * `record` is an existing task or appointment, which never changes customer.
 */
export function useCaseChoice({
  customer,
  openWork = [],
  engagementId,
  record,
}) {
  const [picked, setPicked] = useState(null);
  const related = useRelatedWork(openWork, engagementId);
  if (record)
    return {
      value: {
        customerId: record.customer.id,
        engagementId: record.engagementId,
      },
      field: (
        <Who
          customer={record.customer}
          detail={
            record.engagement
              ? `${getWorkLabel(record.engagement)} · ${record.engagement.reference}`
              : "General, no service"
          }
        />
      ),
    };
  if (customer)
    return {
      value: { customerId: customer.id, engagementId: related.engagementId },
      field: (
        <>
          <Who customer={customer} />
          <RelatedWork {...related} />
        </>
      ),
    };
  return {
    value: picked && {
      customerId: picked.customer.id,
      engagementId: picked.id,
    },
    field: <CasePicker value={picked} onChange={setPicked} />,
  };
}

const Who = ({ customer, detail }) => (
  <div className="rounded-xl bg-soft p-3.5">
    <Identity
      name={customer.displayName}
      reference={[customer.reference, detail].filter(Boolean).join(" · ")}
    />
  </div>
);

// Active staff, as options for a select.
export function useStaffOptions() {
  const { data } = useRequest((signal) => staffUsers.list({}, { signal }));
  return (data?.items ?? [])
    .filter(({ active }) => active)
    .map(({ id, displayName }) => ({ value: id, label: displayName }));
}
