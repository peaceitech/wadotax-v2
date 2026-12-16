"use client";

import { LockKeyhole, ReceiptText } from "lucide-react";
import {
  Entry,
  EntryNote,
  Loaded,
  Notice,
  Section,
} from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { getWorkLabel, invoiceStatusLabels } from "@/lib/labels";
import { invoices, isFictional } from "@/services";

const currency = new Intl.NumberFormat("en-CA", {
  style: "currency",
  currency: "CAD",
});
const format = (amountCents) => currency.format(amountCents / 100);
const variants = { draft: "secondary", open: "warning", paid: "success" };

export function Billing({ customerId }) {
  const { can } = useStaff();
  if (can("billing.view")) return <Invoices customerId={customerId} />;
  return (
    <Section title="Invoices">
      <Notice icon={LockKeyhole} tone="blocked" className="mb-3.5">
        Your role cannot see billing. Ask a business admin.
      </Notice>
    </Section>
  );
}

function Invoices({ customerId }) {
  const { revision } = useStaff();
  const request = useRequest(
    (signal) => invoices.list({ customerId }, { signal }),
    `${customerId} ${revision}`,
    { keepPrevious: true },
  );
  const items = request.data?.items ?? [];
  const balance = items
    .filter(({ status }) => status === "open")
    .reduce((sum, { subtotal }) => sum + (subtotal?.amountCents ?? 0), 0);
  return (
    <Section
      title="Invoices"
      count={request.data && items.length}
      action={
        request.data && <p className="font-semibold">{format(balance)} open</p>
      }
    >
      <Loaded request={request} label="Loading invoices">
        {() =>
          items.length ? (
            <ul>
              {items.map((item) => (
                <Entry
                  key={item.id}
                  icon={ReceiptText}
                  title={item.reference}
                  detail={getWorkLabel(item.engagement)}
                  end={
                    <span className="flex items-center gap-3">
                      <Badge variant={variants[item.status]}>
                        {invoiceStatusLabels[item.status]}
                      </Badge>
                      <span className="min-w-16 text-right text-[13px] font-medium">
                        {item.subtotal
                          ? format(item.subtotal.amountCents)
                          : "Quote"}
                      </span>
                    </span>
                  }
                />
              ))}
            </ul>
          ) : (
            <EntryNote>No invoices on file.</EntryNote>
          )
        }
      </Loaded>
      {isFictional && (
        <EntryNote>
          Sample fees before tax. Payments are not connected.
        </EntryNote>
      )}
    </Section>
  );
}
