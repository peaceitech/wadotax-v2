"use client";

import Link from "next/link";
import {
  CircleCheck,
  FolderSearch,
  ListPlus,
  MessageSquareText,
} from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import {
  Details,
  Entry,
  EntryNote,
  Loaded,
  Notice,
  Section,
} from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Booked } from "@/features/appointments/booked";
import { CaseBilling } from "@/features/billing/parts";
import { describeActivity } from "@/features/customer-360/activity-text";
import { FollowUps } from "@/features/customer-360/follow-ups";
import { Documents } from "@/features/documents/documents";
import { FileEntries } from "@/features/documents/file-entries";
import { GuestLinks } from "@/features/guest-links/guest-links";
import {
  customerHref,
  folderHref,
  getBack,
  inboxHref,
  workHref,
} from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { getDuePhrase } from "@/features/work-queue/due-date";
import { StatusBadge } from "@/features/work-queue/status-badge";
import { IntakeCard, describeIntake } from "@/features/intake/intake-card";
import { PreparationCard } from "@/features/preparation/parts";
import { useRequest } from "@/hooks/use-request";
import { formatDate, formatMoment, getToday } from "@/lib/dates";
import {
  channelLabels,
  filingStatusLabels,
  getWorkLabel,
  nextActionHelp,
} from "@/lib/labels";
import { getNextAction } from "@/lib/workflow/work-queue";
import { activity, customers, engagements, staffUsers } from "@/services";
import { CaseForm } from "./case-form";
import { getNextStep } from "./next-action";
import { describePeriod } from "./period";

const toWork = {
  href: workHref({ view: "active" }),
  label: "Back to work list",
};

// One engagement: assignment, deadline, next step, documents and notes. The
// key starts again for each case, as on the customer page.
export function EngagementPage({ engagementId }) {
  return <EngagementRecord key={engagementId} engagementId={engagementId} />;
}

function EngagementRecord({ engagementId }) {
  const { revision, previousHref, can, openPanel } = useStaff();
  const { data, error, reload } = useRequest(
    async (signal) => {
      const engagement = await engagements.get(
        { id: engagementId },
        { signal },
      );
      const [customer, staff] = await Promise.all([
        customers.get({ id: engagement.customer.id }, { signal }),
        staffUsers.list({}, { signal }),
      ]);
      return { engagement, customer, staff: staff.items };
    },
    `${engagementId} ${revision}`,
    { keepPrevious: true },
  );

  if (error || !data)
    return (
      <div className="mx-auto max-w-[1140px]">
        <PageHeader
          title="Case"
          detail={error ? "This case could not be opened." : "Opening the case"}
          back={getBack(previousHref, toWork)}
          start={false}
        />
        {error?.code === "not_found" ? (
          <Card>
            <EmptyState
              icon={FolderSearch}
              title="Case not found"
              description="This address does not match a case."
            />
          </Card>
        ) : error ? (
          <ErrorNotice error={error} onRetry={reload} />
        ) : (
          <CardSkeleton label="Loading case" />
        )}
      </div>
    );

  const { engagement, customer, staff } = data;
  // What a new task or booking from this page belongs to.
  const context = {
    customer,
    openWork: engagement.closedAt ? [] : [engagement],
    engagementId: engagement.closedAt ? null : engagement.id,
  };
  const back = getBack(previousHref, {
    href: customerHref(customer.id),
    label: "Back to Customer 360",
  });
  return (
    <div className="mx-auto max-w-[1140px]">
      <PageHeader
        title={getWorkLabel(engagement)}
        detail={
          <>
            <Link
              href={customerHref(customer.id)}
              className="rounded-sm font-medium text-info underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {customer.displayName}
            </Link>
            {customer.reference} / {engagement.reference}
          </>
        }
        back={back}
        start={false}
      >
        <ButtonLink
          variant="outline"
          href={inboxHref(customer.id, engagement.id)}
        >
          <MessageSquareText data-icon="inline-start" />
          Conversation
        </ButtonLink>
        {can("follow_ups.manage") && (
          <Button
            variant="outline"
            onClick={() => openPanel({ kind: "task", ...context })}
          >
            <ListPlus data-icon="inline-start" />
            New task
          </Button>
        )}
      </PageHeader>
      <div className="grid items-start gap-4 min-[901px]:grid-cols-[minmax(0,1.7fr)_minmax(290px,1fr)] min-[901px]:gap-[18px]">
        <div className="min-w-0 space-y-4 min-[901px]:space-y-[18px]">
          <Section title="Case details">
            {engagement.closedAt ? (
              <Notice icon={CircleCheck} className="mb-4">
                This case is completed, so it cannot be changed. Start a new
                service if the customer needs more help.
              </Notice>
            ) : (
              <CaseForm
                engagement={engagement}
                customer={customer}
                staff={staff}
                backHref={back.href}
              />
            )}
          </Section>
          <IntakeCard engagement={engagement} />
          <PreparationCard engagement={engagement} />
          <Documents customer={customer} engagementId={engagement.id} />
          <FileEntries
            engagementId={engagement.id}
            href={folderHref(engagement.id)}
          />
        </div>
        <div className="min-w-0 space-y-4 min-[901px]:space-y-[18px]">
          <Status engagement={engagement} />
          <FollowUps customerId={customer.id} engagementId={engagement.id} />
          {engagement.closedAt ? null : <Booked {...context} />}
          <CaseBilling engagementId={engagement.id} />
          <GuestLinks engagement={engagement} />
          <CaseNotes engagement={engagement} />
        </div>
      </div>
    </div>
  );
}

function Status({ engagement }) {
  const { closedAt, owner, dueOn, customer, intakeChannel } = engagement;
  const { can } = useStaff();
  return (
    <Section title="Current status">
      {closedAt ? (
        <Badge variant="success">Completed</Badge>
      ) : (
        <>
          <StatusBadge
            status={engagement.status}
            priority={engagement.priority}
          />
          <h3 className="mt-3.5 text-sm font-semibold">
            {getNextStep(engagement, can).label}
          </h3>
          <p className="mt-1 leading-relaxed text-muted-foreground">
            {nextActionHelp[getNextAction(engagement)]}
          </p>
        </>
      )}
      <Details
        className="mt-3.5 divide-y border-t"
        items={[
          ["Assigned to", owner?.displayName ?? "Unassigned"],
          closedAt
            ? [
                "Completed",
                formatDate(getToday(new Date(closedAt)), {
                  dateStyle: "medium",
                }),
              ]
            : ["Deadline", getDuePhrase(dueOn)],
          describePeriod(engagement),
          ["First contact", channelLabels[intakeChannel]],
          ["Identity", customer.identityVerified ? "Verified" : "Not verified"],
          ["Intake", describeIntake(engagement)],
          [
            "Filing with the CRA",
            filingStatusLabels[engagement.preparation.filingStatus],
          ],
        ]}
      />
    </Section>
  );
}

function CaseNotes({ engagement }) {
  const { revision } = useStaff();
  const request = useRequest(
    (signal) =>
      activity.list(
        {
          customerId: engagement.customer.id,
          engagementId: engagement.id,
          kinds: ["note"],
          limit: 100,
        },
        { signal },
      ),
    `${engagement.id} ${revision}`,
    { keepPrevious: true },
  );
  return (
    <Section title="Case notes">
      <Loaded request={request} label="Loading notes">
        {({ items }) =>
          items.length ? (
            <ul>
              {items.map((item) => (
                <Entry
                  key={item.id}
                  icon={describeActivity(item).icon}
                  title={<span className="font-normal">{item.body}</span>}
                  detail={`${item.actorName} · ${formatMoment(item.occurredAt)}`}
                />
              ))}
            </ul>
          ) : (
            <EntryNote>No notes on this case yet.</EntryNote>
          )
        }
      </Loaded>
    </Section>
  );
}
