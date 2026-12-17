"use client";

import { useState } from "react";
import { ArrowUpRight, PenLine, Plus, Printer, Stamp } from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { FormDialog } from "@/components/shared/form-dialog";
import { CardSkeleton } from "@/components/shared/loading";
import { Details, EntryNote, Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import {
  editInvoiceHref,
  engagementHref,
  getBack,
  invoicesHref,
} from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { formatMoment } from "@/lib/dates";
import { invoiceEventLabels } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { isOutstanding } from "@/lib/workflow/billing";
import { invoices } from "@/services";
import { IssueForm } from "./issue-form";
import {
  BillingError,
  describeWork,
  InvoiceBadge,
  Paper,
  PaymentList,
} from "./parts";
import { PaymentForm } from "./payment-form";
import styles from "./billing.module.css";

// One invoice as it was issued, its payments and what is left to pay.
export function InvoicePage({ invoiceId }) {
  return <Invoice key={invoiceId} invoiceId={invoiceId} />;
}

function Invoice({ invoiceId }) {
  const { revision, previousHref, can } = useStaff();
  const [dialog, setDialog] = useState(null);
  const { data, error, reload } = useRequest(
    (signal) => invoices.get({ id: invoiceId }, { signal }),
    `${invoiceId} ${revision}`,
    { keepPrevious: true },
  );
  const back = getBack(previousHref, {
    href: invoicesHref,
    label: "Back to invoices",
  });
  if (error || !data)
    return (
      <>
        <PageHeader
          title="Invoice"
          detail={
            error ? "This invoice could not be opened." : "Opening the invoice"
          }
          back={back}
          start={false}
        />
        {error ? (
          <BillingError
            error={error}
            onRetry={reload}
            title="Invoice not found"
          />
        ) : (
          <CardSkeleton label="Loading invoice" />
        )}
      </>
    );
  const isDraft = data.status === "draft";
  const mayManage = can("billing.manage");
  return (
    <>
      <PageHeader
        title={data.reference}
        detail={`${data.customer.displayName} · ${data.engagement.reference}`}
        back={back}
        start={false}
      >
        <Button variant="outline" onClick={() => window.print()}>
          <Printer data-icon="inline-start" />
          Print / PDF
        </Button>
        {mayManage && isOutstanding(data) && (
          <Button onClick={() => setDialog("payment")}>
            <Plus data-icon="inline-start" />
            Record payment
          </Button>
        )}
        {mayManage && isDraft && (
          <ButtonLink href={editInvoiceHref(data.id)}>
            <PenLine data-icon="inline-start" />
            Edit draft
          </ButtonLink>
        )}
      </PageHeader>
      <div className={styles.columns}>
        <Paper invoice={data} />
        <div className="min-w-0 space-y-4">
          <Section
            title={isDraft ? "Draft" : "Payment status"}
            action={<InvoiceBadge status={data.status} />}
            className="pb-4"
          >
            {isDraft ? (
              <EntryNote>
                Only your team sees this draft. It is not revenue, and nothing
                is owed.
              </EntryNote>
            ) : (
              <Details
                items={[
                  ["Invoice total", formatMoney(data.totalCents)],
                  ["Received", formatMoney(data.paidCents)],
                  [
                    "Balance due",
                    <b key="balance" className="font-semibold">
                      {formatMoney(data.balanceCents)}
                    </b>,
                  ],
                ]}
              />
            )}
            <div className="flex flex-wrap gap-2 border-t pt-3">
              <ButtonLink
                href={engagementHref(data.engagementId)}
                size="sm"
                variant="outline"
              >
                Open related case
                <ArrowUpRight data-icon="inline-end" />
              </ButtonLink>
              {mayManage && isDraft && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDialog("issue")}
                >
                  <Stamp data-icon="inline-start" />
                  Issue invoice
                </Button>
              )}
            </div>
          </Section>
          {!isDraft && (
            <Section title="Payment history">
              <PaymentList payments={data.payments} />
            </Section>
          )}
          <Section title="Invoice history">
            {data.history.length ? (
              <ol>
                {data.history.map((entry, index) => (
                  <li
                    key={data.history.length - index}
                    className="border-t py-2.5"
                  >
                    {invoiceEventLabels[entry.event]}
                    <span className="block text-xs text-muted-foreground">
                      {entry.actorName} · {formatMoment(entry.at)}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <EntryNote>
                Prepared with the case, from its sample fee.
              </EntryNote>
            )}
          </Section>
        </div>
      </div>
      <FormDialog
        open={dialog === "payment"}
        title={`Record payment for ${data.reference}`}
        onClose={() => setDialog(null)}
      >
        <PaymentForm invoice={data} onDone={() => setDialog(null)} />
      </FormDialog>
      <FormDialog
        open={dialog === "issue"}
        title={`Issue ${data.reference}`}
        onClose={() => setDialog(null)}
      >
        <p className="mb-4 text-[13px] text-muted-foreground">
          {describeWork(data.engagement)}
        </p>
        <IssueForm
          invoice={data}
          onSaved={() => setDialog(null)}
          onCancel={() => setDialog(null)}
        />
      </FormDialog>
    </>
  );
}
