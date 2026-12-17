"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Check,
  CircleDashed,
  ClipboardCheck,
  Flag,
  FolderSearch,
  History,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Identity } from "@/components/shared/identity";
import { CardSkeleton } from "@/components/shared/loading";
import { EntryNote, Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CaseBilling } from "@/features/billing/parts";
import { describePeriod } from "@/features/engagements/period";
import {
  customerHref,
  engagementHref,
  getBack,
  preparationQueueHref,
} from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { getDuePhrase } from "@/features/work-queue/due-date";
import { ownerName } from "@/features/work-queue/work-queue";
import { useRequest } from "@/hooks/use-request";
import { formatDate, formatMoment } from "@/lib/dates";
import {
  accessModeLabels,
  authorizationMethodLabels,
  checkDecisionLabels,
  preparationEventLabels,
  serviceLabels,
} from "@/lib/labels";
import { isConfirmed, isFlagged } from "@/lib/workflow/preparation";
import {
  customers,
  engagements,
  preparations,
  previewPerson,
  staffUsers,
} from "@/services";
import { CheckDeck } from "./check-deck";
import { Handoff } from "./handoff";
import { PreparationBadge } from "./parts";
import styles from "./preparation.module.css";

// The preparation of one case: its checks, the review and the customer's
// approval. The key starts again for each case.
export function PreparationPage({ engagementId }) {
  return <Workspace key={engagementId} engagementId={engagementId} />;
}

function Workspace({ engagementId }) {
  const { revision, previousHref, user } = useStaff();
  const [current, setCurrent] = useState(null);
  const { data, error, reload } = useRequest(
    async (signal) => {
      // First, because reading it compares the decisions with the evidence.
      const preparation = await preparations.get({ engagementId }, { signal });
      const [engagement, staff] = await Promise.all([
        engagements.get({ id: engagementId }, { signal }),
        staffUsers.list({}, { signal }),
      ]);
      const customer = await customers.get(
        { id: engagement.customer.id },
        { signal },
      );
      return { preparation, engagement, customer, staff: staff.items };
    },
    `${engagementId} ${revision}`,
    { keepPrevious: true },
  );
  const back = getBack(previousHref, {
    href: preparationQueueHref,
    label: "Back to preparation",
  });
  if (error || !data)
    return (
      <>
        <PageHeader
          title="Case preparation"
          detail={error ? "This case could not be opened." : "Opening the case"}
          back={back}
          start={false}
        />
        {!error ? (
          <CardSkeleton label="Loading preparation" />
        ) : error.code === "not_found" ? (
          <Card>
            <EmptyState
              icon={FolderSearch}
              title="Case not found"
              description="This address does not match a case."
            />
          </Card>
        ) : (
          <ErrorNotice error={error} onRetry={reload} />
        )}
      </>
    );

  const { preparation, engagement } = data;
  const { checks } = preparation;
  // Opens at the first check that still needs a decision.
  const selected =
    checks.find(({ key }) => key === current) ??
    checks.find((check) => !isConfirmed(check)) ??
    checks[0];
  return (
    <>
      <PageHeader
        title="Case preparation"
        detail="Check the evidence before the review."
        back={back}
        start={false}
      >
        {user.data?.isPreview && <EndPreview />}
      </PageHeader>
      <Profile engagement={engagement} preparation={preparation} />
      <div className={styles.columns}>
        <div className="min-w-0 space-y-4">
          <CheckDeck {...data} selected={selected} onSelect={setCurrent} />
          <Handoff {...data} />
        </div>
        <div className="min-w-0 space-y-4">
          <SidePanel
            preparation={preparation}
            selected={selected}
            onSelect={setCurrent}
          />
          <Readiness preparation={preparation} />
          <CaseBilling engagementId={engagementId} />
        </div>
      </div>
    </>
  );
}

// After continuing as a colleague. See previewPerson() in the services.
function EndPreview() {
  const { user, refresh } = useStaff();
  return (
    <Button
      variant="outline"
      onClick={async () => {
        await previewPerson();
        user.reload();
        refresh();
      }}
    >
      <RotateCcw data-icon="inline-start" />
      End demo as {user.data.displayName}
    </Button>
  );
}

function Profile({ engagement, preparation }) {
  const { customer, owner, dueOn } = engagement;
  return (
    <div className={styles.profile}>
      <Identity
        name={customer.displayName}
        reference={`${customer.reference} · ${accessModeLabels[customer.accessMode]}`}
        href={customerHref(customer.id)}
      />
      <p>
        <b>
          {serviceLabels[engagement.service]} · {describePeriod(engagement)[1]}
        </b>
        <Link
          href={engagementHref(engagement.id)}
          className="underline-offset-4 hover:underline"
        >
          Case {engagement.reference}
        </Link>
        {preparation.revision && ` · Revision ${preparation.revision}`}
      </p>
      <p>
        <b>{ownerName(owner)}</b>
        {getDuePhrase(dueOn)}
      </p>
      <PreparationBadge item={{ ...engagement, preparation }} />
    </div>
  );
}

function SidePanel({ preparation, selected, onSelect }) {
  const { checks, history } = preparation;
  return (
    <section
      aria-label="Checklist and activity"
      className="rounded-[15px] border bg-card"
    >
      <Tabs defaultValue="checklist" className="gap-0">
        <TabsList variant="underline" className="px-5">
          <TabsTrigger value="checklist">
            <ClipboardCheck />
            Checklist
          </TabsTrigger>
          <TabsTrigger value="activity">
            <History />
            Activity
          </TabsTrigger>
        </TabsList>
        <TabsContent value="checklist" className="p-2.5">
          <ol>
            {checks.map((check, index) => (
              <li key={check.key}>
                <button
                  type="button"
                  className={styles.step}
                  aria-current={check.key === selected.key ? "step" : undefined}
                  onClick={() => onSelect(check.key)}
                >
                  <i aria-hidden="true" data-state={check.decision}>
                    {isConfirmed(check) ? (
                      <Check />
                    ) : isFlagged(check) ? (
                      <Flag />
                    ) : (
                      index + 1
                    )}
                  </i>
                  <span>
                    {check.label}
                    {(check.decision || check.blockers.length > 0) && (
                      <small>
                        {check.decision
                          ? checkDecisionLabels[check.decision]
                          : "Something is open"}
                      </small>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </TabsContent>
        <TabsContent value="activity" className="px-5 pb-2 text-[13px]">
          {history.length ? (
            <ol
              aria-label="Activity"
              className="max-h-[460px] overflow-y-auto"
              tabIndex={0}
            >
              {history.map((entry, index) => (
                <li
                  key={history.length - index}
                  className="border-b py-3 wrap-anywhere last:border-0"
                >
                  <p className="font-medium">
                    {entry.checkLabel && `${entry.checkLabel}: `}
                    {preparationEventLabels[entry.event](entry.detail)}
                  </p>
                  {entry.note && <p className="mt-0.5">{entry.note}</p>}
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    {entry.actorName ?? "System"} · Revision {entry.revision} ·{" "}
                    {formatMoment(entry.at)}
                    {entry.evidence && ` · ${entry.evidence.source}`}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="py-4 text-muted-foreground">
              Nothing yet. Each decision appears here with its evidence.
            </p>
          )}
        </TabsContent>
      </Tabs>
    </section>
  );
}

// Each step has its own evidence, and none of them depends on billing.
function Readiness({ preparation }) {
  const {
    checks,
    readyForReview,
    approval,
    authorization,
    needsAuthorization,
    filingGap,
    state,
  } = preparation;
  if (state === "completed")
    return (
      <Section title="Completion">
        <EntryNote>
          This work was completed. Its filing was not tracked here.
        </EntryNote>
      </Section>
    );
  const recorded = authorization?.recordedAt;
  const steps = [
    [
      "Checks confirmed",
      readyForReview,
      `${checks.filter(isConfirmed).length} of ${checks.length}`,
    ],
    [
      "Independent review",
      approval,
      approval
        ? `${approval.by} · Revision ${approval.revision}`
        : "Not approved",
    ],
    needsAuthorization && [
      "Customer authorization",
      recorded,
      recorded
        ? `${authorizationMethodLabels[authorization.method]} · ${formatDate(authorization.signedOn, { dateStyle: "medium" })}`
        : filingGap
          ? "Requirement pending review"
          : "No verified signature",
    ],
    needsAuthorization && [
      "Filed with the CRA",
      false,
      state === "ready_to_file"
        ? "Ready. Filing is not connected"
        : "Not filed",
    ],
  ].filter(Boolean);
  return (
    <Section title={needsAuthorization ? "Filing readiness" : "Completion"}>
      <ul className="border-t pt-1.5">
        {steps.map(([label, done, detail]) => (
          <li key={label} className="flex gap-2.5 py-2">
            {done ? (
              <ShieldCheck
                aria-label="Done"
                className="size-[18px] shrink-0 text-success"
              />
            ) : (
              <CircleDashed
                aria-label="Open"
                className="size-[18px] shrink-0 text-muted-foreground"
              />
            )}
            <span className="min-w-0">
              {label}
              <span className="block text-xs text-muted-foreground">
                {detail}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
