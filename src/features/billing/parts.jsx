"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, LockKeyhole, Plus } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import {
  EntryNote,
  Loaded,
  Section,
  SectionAction,
} from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { describePeriod } from "@/features/engagements/period";
import { invoiceHref, newInvoiceHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { formatDate, getToday } from "@/lib/dates";
import {
  invoiceStatusLabels,
  paymentMethodLabels,
  serviceLabels,
} from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { getLineAmount } from "@/lib/workflow/billing";
import { invoices } from "@/services";
import styles from "./billing.module.css";

const variants = {
  draft: "secondary",
  unpaid: "info",
  partial: "warning",
  overdue: "destructive",
  paid: "success",
};
export const InvoiceBadge = ({ status }) => (
  <Badge dot variant={variants[status]}>
    {invoiceStatusLabels[status]}
  </Badge>
);

export const formatDay = (date) =>
  date ? formatDate(date, { dateStyle: "medium" }) : "Not set";

// "GST/HST · Jul 1, 2026 to Sep 30, 2026 · E-3225"
export const describeWork = (engagement) =>
  [
    serviceLabels[engagement.service],
    describePeriod(engagement)[1],
    engagement.reference,
  ].join(" · ");

// The tax line of an invoice: "Sample tax · 13%".
const describeTax = ({ taxMode, taxRate }) =>
  taxMode === "none"
    ? "No tax"
    : `Sample tax · ${taxRate / 10000}%${taxMode === "included" ? " included" : ""}`;

/*
 * The invoice as the customer sees it, on white paper in both themes. Also
 * the live preview of a draft. Printing a page with a paper prints only that.
 */
export function Paper({ invoice }) {
  const { status, lines, billTo, engagement, reference } = invoice;
  const isDraft = status === "draft";
  return (
    <article
      aria-label={`Invoice ${reference ?? "preview"}`}
      className={styles.paper}
    >
      <header>
        <Image
          src="/brand/wadotax-logo.svg"
          alt="WadoTax Services"
          width={88}
          height={84}
          loading="eager"
          unoptimized
        />
        <div>
          <p className={styles.word}>Invoice</p>
          <b>{reference ?? "Number on saving"}</b>
          {isDraft && <p>Draft. Not issued</p>}
        </div>
      </header>
      <div className={styles.parties}>
        <div>
          <p>Billed to</p>
          {billTo ? (
            <>
              <b>{billTo.name}</b>
              {billTo.organization && <p>For {billTo.organization}</p>}
              <p>{billTo.reference}</p>
              <p>{describeWork(engagement)}</p>
            </>
          ) : (
            <p>Choose a case</p>
          )}
        </div>
        <div>
          <p>
            Issued{" "}
            {isDraft ? formatDay(getToday()) : formatDay(invoice.issuedOn)}
          </p>
          <p>Due {formatDay(invoice.dueOn)}</p>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th scope="col">Service</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line, index) => (
            <tr key={index}>
              <td>
                {line.description || "Service"}
                <small>
                  {line.quantity} × {formatMoney(line.unitCents)}
                </small>
              </td>
              <td>{formatMoney(getLineAmount(line))}</td>
            </tr>
          ))}
          {!lines.length && (
            <tr>
              <td colSpan={2}>No items yet</td>
            </tr>
          )}
        </tbody>
      </table>
      <dl>
        {[
          ["Subtotal", invoice.subtotalCents],
          [describeTax(invoice), invoice.taxCents],
          ["Total (CAD)", invoice.totalCents],
          !isDraft && ["Payments", invoice.paidCents],
        ]
          .filter(Boolean)
          .map(([label, cents]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{formatMoney(cents)}</dd>
            </div>
          ))}
      </dl>
      <p className={styles.due}>
        <span>{isDraft ? "Draft total" : "Balance due"}</span>
        <span>
          {formatMoney(isDraft ? invoice.totalCents : invoice.balanceCents)}
        </span>
      </p>
      <p className={styles.fine}>
        Fictional invoice for a demonstration. Sample prices and tax.
      </p>
    </article>
  );
}

// Why a billing page cannot open. The server decides about the permission.
export const BillingError = ({ error, onRetry, title }) =>
  ["forbidden", "not_found"].includes(error.code) ? (
    <Card>
      <EmptyState
        icon={LockKeyhole}
        title={
          error.code === "forbidden" ? "Your role cannot see billing" : title
        }
        description={
          error.code === "forbidden"
            ? "Ask a business admin."
            : "This address does not match an invoice or a case."
        }
      />
    </Card>
  ) : (
    <ErrorNotice error={error} onRetry={onRetry} />
  );

export function PaymentList({ payments }) {
  if (!payments.length) return <EntryNote>No payments recorded.</EntryNote>;
  return (
    <ul aria-label="Payments">
      {payments.map((payment) => (
        <li
          key={payment.id}
          className="flex justify-between gap-3 border-t py-3"
        >
          <span className="min-w-0 font-medium wrap-anywhere">
            {paymentMethodLabels[payment.method]}
            <span className="mt-0.5 block text-xs leading-relaxed font-normal text-muted-foreground">
              {[
                formatDay(payment.receivedOn),
                payment.reference,
                payment.recordedByName,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
          <b className="font-semibold">{formatMoney(payment.amountCents)}</b>
        </li>
      ))}
    </ul>
  );
}

/*
 * The invoices of one case, beside its work. Only a pointer: billing never
 * changes what can be done with the case.
 */
export function CaseBilling({ engagementId }) {
  return useStaff().can("billing.view") ? (
    <CaseInvoices engagementId={engagementId} />
  ) : null;
}
function CaseInvoices({ engagementId }) {
  const { revision, can } = useStaff();
  const request = useRequest(
    (signal) => invoices.list({ engagementId }, { signal }),
    `${engagementId} ${revision}`,
    { keepPrevious: true },
  );
  return (
    <Section
      title="Billing"
      action={
        can("billing.manage") && (
          <SectionAction href={newInvoiceHref(engagementId)}>
            <Plus data-icon="inline-start" />
            New invoice
          </SectionAction>
        )
      }
    >
      <Loaded request={request} label="Loading invoices">
        {({ items }) => (
          <ul>
            {items.map((item) => (
              <li key={item.id} className="border-t py-3">
                <div className="flex items-center justify-between gap-3">
                  <Link
                    href={invoiceHref(item.id)}
                    className="inline-flex min-h-6 items-center gap-1.5 font-medium text-info underline-offset-4 hover:underline"
                  >
                    {item.reference}
                    <ArrowUpRight aria-hidden="true" className="size-3.5" />
                  </Link>
                  <InvoiceBadge status={item.status} />
                </div>
                <p className="mt-1 flex justify-between gap-3 text-xs text-muted-foreground">
                  {item.status === "draft" ? "Draft total" : "Balance due"}
                  <b className="text-[13px] font-semibold text-foreground">
                    {formatMoney(
                      item.status === "draft"
                        ? item.totalCents
                        : item.balanceCents,
                    )}
                  </b>
                </p>
              </li>
            ))}
            {!items.length && <EntryNote>No invoices for this case.</EntryNote>}
          </ul>
        )}
      </Loaded>
    </Section>
  );
}
