"use client";

import { LockKeyhole, ReceiptText } from "lucide-react";
import {
  Details,
  Entry,
  EntryNote,
  Loaded,
  Notice,
  Section,
} from "@/components/shared/section";
import {
  describeWork,
  formatDay,
  InvoiceBadge,
  PaymentList,
} from "@/features/billing/parts";
import { invoiceHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { formatMoney } from "@/lib/money";
import { invoices, isFictional, payments } from "@/services";

export function Billing({ customerId }) {
  const { can } = useStaff();
  if (can("billing.view")) return <Account customerId={customerId} />;
  return (
    <Section title="Invoices">
      <Notice icon={LockKeyhole} tone="blocked" className="mb-3.5">
        Your role cannot see billing. Ask a business admin.
      </Notice>
    </Section>
  );
}

// What this customer was invoiced, and what they paid.
function Account({ customerId }) {
  const { revision } = useStaff();
  const request = useRequest(
    async (signal) => {
      const [list, paid, summary] = await Promise.all([
        invoices.list({ customerId, limit: 100 }, { signal }),
        payments.list({ customerId, limit: 100 }, { signal }),
        invoices.getSummary({ customerId }, { signal }),
      ]);
      return { invoices: list.items, payments: paid.items, summary };
    },
    `${customerId} ${revision}`,
    { keepPrevious: true },
  );
  const { data } = request;
  return (
    <>
      <Section
        title="Invoices"
        count={data?.invoices.length}
        action={
          data && (
            <p className="font-semibold">
              {formatMoney(data.summary.outstandingCents)} due
            </p>
          )
        }
      >
        <Loaded request={request} label="Loading invoices">
          {({ invoices: items, summary }) => (
            <>
              <ul>
                {items.map((item) => (
                  <Entry
                    key={item.id}
                    icon={ReceiptText}
                    title={item.reference}
                    detail={[
                      describeWork(item.engagement),
                      item.status !== "draft" && `Due ${formatDay(item.dueOn)}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    href={invoiceHref(item.id)}
                    end={
                      <span className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                        <InvoiceBadge status={item.status} />
                        <span className="min-w-16 text-right text-[13px] font-medium">
                          {item.lines.length
                            ? formatMoney(item.totalCents)
                            : "No price"}
                        </span>
                      </span>
                    }
                  />
                ))}
              </ul>
              {!items.length && <EntryNote>No invoices on file.</EntryNote>}
              <Details
                className="border-t py-1.5"
                items={[
                  ["Invoiced", formatMoney(summary.invoicedCents)],
                  ["Received", formatMoney(summary.receivedCents)],
                  ["Overdue", formatMoney(summary.overdueCents)],
                ]}
              />
              {isFictional && (
                <EntryNote>
                  Sample prices and tax. Drafts are not counted, and no payment
                  is processed.
                </EntryNote>
              )}
            </>
          )}
        </Loaded>
      </Section>
      {data && (
        <Section title="Payments" count={data.payments.length}>
          <PaymentList payments={data.payments} />
        </Section>
      )}
    </>
  );
}
