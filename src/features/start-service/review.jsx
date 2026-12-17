import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Notice } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { describePeriod } from "@/features/engagements/period";
import { formatDate } from "@/lib/dates";
import {
  accessModeLabels,
  channelLabels,
  contactChannelLabels,
  priorityLabels,
  serviceLabels,
} from "@/lib/labels";
import { maskEmail, maskPhone } from "@/lib/workflow/contact";
import { showStep } from "./steps";

// Every choice in words, before anything is saved.
export function Review({
  engagement,
  customer,
  newCustomer,
  accessMode,
  staff,
  links,
  error,
  saving,
  onBack,
}) {
  const isNew = !customer;
  const organization = (links?.organizations ?? []).find(
    (item) => item.organization.id === engagement.organizationId,
  )?.organization;
  // A returning customer's details stay masked. New ones were just typed.
  const phone = isNew ? newCustomer.phone : maskPhone(customer.phone);
  const email = isNew ? newCustomer.email : maskEmail(customer.email);
  const items = [
    ["Service", serviceLabels[engagement.service]],
    organization && [
      "Company",
      `${organization.displayName} · ${organization.reference}`,
    ],
    describePeriod(engagement),
    ["Access mode", accessModeLabels[accessMode]],
    ["Contact channel", channelLabels[engagement.intakeChannel]],
    [
      "Assigned to",
      staff.find(({ id }) => id === engagement.assignedTo)?.displayName ??
        "Unassigned",
    ],
    [
      "Next action due",
      engagement.dueOn
        ? formatDate(engagement.dueOn, { dateStyle: "medium" })
        : "No date",
    ],
    ["Priority", priorityLabels[engagement.priority]],
    isNew && [
      "Preferred contact",
      contactChannelLabels[newCustomer.preferredChannel],
    ],
    ["Phone", phone ?? "Not provided"],
    ["Email", email ?? "Not provided"],
  ].filter(Boolean);
  return (
    <section
      aria-label="Review"
      className="mt-3 text-[13px] outline-none"
      tabIndex={-1}
      ref={showStep}
    >
      <dl className="grid gap-x-8 min-[500px]:grid-cols-2">
        {items.map(([label, value]) => (
          <div
            key={label}
            className="flex justify-between gap-4 border-b py-2.5"
          >
            <dt className="shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 text-right font-medium wrap-anywhere">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {newCustomer && customer && (
        <Notice icon={Check} className="mt-4">
          {customer.reference} is saved. Only the service still needs to be
          created.
        </Notice>
      )}
      {error && <ErrorNotice error={error} className="mt-4" />}
      <p className="mt-4 flex gap-2 text-xs text-muted-foreground">
        <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
        This saves a case only. No message, invitation or account is created.
      </p>
      <div className="mt-4 flex flex-wrap justify-end gap-2.5 border-t pt-4">
        <Button variant="ghost" disabled={saving} onClick={onBack}>
          <ArrowLeft data-icon="inline-start" />
          Back
        </Button>
        <Button type="submit" loading={saving}>
          <Check data-icon="inline-start" />
          {isNew ? "Create customer & service" : "Create service"}
        </Button>
      </div>
    </section>
  );
}
