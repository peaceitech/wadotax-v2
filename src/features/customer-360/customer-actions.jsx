"use client";

import {
  CalendarDays,
  ClipboardList,
  FileUp,
  MessageSquareText,
  PenLine,
} from "lucide-react";
import { Entry, Loaded, Section } from "@/components/shared/section";
import {
  folderHref,
  inboxHref,
  intakeHref,
  preparationHref,
  signatureHref,
} from "@/features/staff-shell/navigation";
import { describeService } from "@/features/customer-access/parts";
import { useStaff } from "@/features/staff-shell/staff-context";
import { getDuePhrase } from "@/features/work-queue/due-date";
import { useRequest } from "@/hooks/use-request";
import { formatDate } from "@/lib/dates";
import { customerActionLabels } from "@/lib/labels";
import { customers } from "@/services";

const icons = {
  intake: ClipboardList,
  upload: FileUp,
  signature: PenLine,
  approval: PenLine,
  reply: MessageSquareText,
  appointment: CalendarDays,
};

/*
 * What the customer still has to do, to go through by phone or at the desk.
 * It is the list of the portal, for every access mode: nobody needs an
 * account. Nothing when they have nothing to do. The appointment card beside
 * it records a confirmation.
 */
export function CustomerActions({ customerId }) {
  const { revision } = useStaff();
  const request = useRequest(
    (signal) => customers.listActions({ customerId }, { signal }),
    `${customerId} ${revision}`,
    { keepPrevious: true },
  );
  const items = request.data?.items.filter(({ done }) => !done) ?? [];
  if (request.data && !items.length) return null;
  const hrefOf = ({ kind, serviceId }) =>
    ({
      intake: () => intakeHref(serviceId),
      upload: () => folderHref(serviceId),
      signature: () => signatureHref(serviceId),
      approval: () => preparationHref(serviceId),
      reply: () => inboxHref(customerId, serviceId),
    })[kind]?.();
  return (
    <Section title="Waiting for the customer" count={items.length}>
      <Loaded request={request} label="Loading customer actions">
        {() => (
          <ul>
            {items.map((action) => (
              <Entry
                key={action.id}
                icon={icons[action.kind]}
                title={customerActionLabels[action.kind].title(action)}
                detail={[
                  action.kind === "appointment"
                    ? `${formatDate(action.appointment.date)}, ${action.appointment.time}`
                    : describeService(action.service ?? action.signature),
                  getDuePhrase(action.dueOn),
                ].join(" · ")}
                href={hrefOf(action)}
              />
            ))}
          </ul>
        )}
      </Loaded>
    </Section>
  );
}
