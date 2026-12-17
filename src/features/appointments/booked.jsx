"use client";

import { MapPin, Phone, Plus } from "lucide-react";
import {
  Entry,
  EntryNote,
  Loaded,
  Section,
  SectionAction,
} from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { formatDate } from "@/lib/dates";
import { appointmentKindLabels, getWorkLabel } from "@/lib/labels";
import { appointments } from "@/services";

// What is booked for a customer, or for one case, and booking another.
export function Booked({ customer, openWork, engagementId }) {
  const { revision, can, openPanel } = useStaff();
  const request = useRequest(
    (signal) =>
      appointments.list({ customerId: customer.id, engagementId }, { signal }),
    `${customer.id} ${engagementId} ${revision}`,
    { keepPrevious: true },
  );
  const mayManage = can("appointments.manage");
  const book = () =>
    openPanel({ kind: "appointment", customer, openWork, engagementId });
  return (
    <Section
      title="Appointments"
      action={
        mayManage && (
          <SectionAction onClick={book}>
            <Plus data-icon="inline-start" />
            Book
          </SectionAction>
        )
      }
    >
      <Loaded request={request} label="Loading appointments">
        {({ items }) =>
          items.length ? (
            <ul>
              {items.map((item) => (
                <Entry
                  key={item.id}
                  icon={item.kind === "phone" ? Phone : MapPin}
                  title={`${formatDate(item.date, { weekday: "short", month: "short", day: "numeric" })}, ${item.time}`}
                  detail={[
                    appointmentKindLabels[item.kind],
                    item.ownerName,
                    !engagementId &&
                      item.engagement &&
                      getWorkLabel(item.engagement),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  end={
                    item.confirmedAt && (
                      <Badge variant="success">Confirmed</Badge>
                    )
                  }
                  onSelect={
                    mayManage
                      ? () =>
                          openPanel({
                            kind: "manage-appointment",
                            appointment: item,
                          })
                      : undefined
                  }
                />
              ))}
            </ul>
          ) : (
            <EntryNote>Nothing booked. Walk-ins need no appointment.</EntryNote>
          )
        }
      </Loaded>
    </Section>
  );
}
