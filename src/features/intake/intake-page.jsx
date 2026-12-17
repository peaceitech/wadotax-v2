"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { FolderSearch, LockKeyhole, PencilLine, ShieldX } from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { Notice } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { describePeriod } from "@/features/engagements/period";
import {
  customerHref,
  engagementHref,
  getBack,
} from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { getNextStep } from "@/features/engagements/next-action";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import {
  contactBlockLabels,
  contactChannelLabels,
  intakeTitles,
  languageLabels,
} from "@/lib/labels";
import { maskEmail, maskPhone } from "@/lib/workflow/contact";
import { getVisibleQuestions } from "@/lib/workflow/intake";
import {
  customers,
  documentRequirements,
  engagements,
  intake,
  isFictional,
} from "@/services";
import { Answers } from "./answers";
import { buildChecklist } from "./checklist";
import { settleDraft } from "./draft-store";
import { IntakeForm } from "./intake-form";
import { Progress } from "./progress";
import { IntakeSummary } from "./summary";
import styles from "./intake.module.css";

// The intake of one engagement, for staff. The key starts again for each
// case, so that answers of one can never appear under another.
export function IntakePage({ engagementId }) {
  return <IntakeRecord key={engagementId} engagementId={engagementId} />;
}

function IntakeRecord({ engagementId }) {
  const { revision, previousHref, can, refresh, notify, sidebarSlot } =
    useStaff();
  const router = useRouter();
  const reopening = useSave();
  // The answers load once. The case around them follows every change. Another
  // `round` closes the form and opens the latest answers.
  const [round, setRound] = useState(0);
  const loaded = useRequest(async (signal) => {
    await settleDraft(engagementId);
    return intake.get({ engagementId }, { signal });
  }, `${engagementId} ${round}`);
  const around = useRequest(
    async (signal) => {
      const engagement = await engagements.get(
        { id: engagementId },
        { signal },
      );
      const [customer, requirements] = await Promise.all([
        customers.get({ id: engagement.customer.id }, { signal }),
        documentRequirements.list({ engagementId }, { signal }),
      ]);
      return { engagement, customer, requirements: requirements.items };
    },
    `${engagementId} ${revision}`,
    { keepPrevious: true },
  );
  // The record after submitting or reopening it here.
  const [changed, setChanged] = useState(null);
  const record = changed ?? loaded.data;

  const back = getBack(previousHref, {
    href: engagementHref(engagementId),
    label: "Back to case",
  });
  const error = loaded.error ?? around.error;
  if (error || !record || !around.data)
    return (
      <div className={styles.page}>
        <PageHeader
          title="Intake"
          detail={
            error ? "This intake could not be opened." : "Opening the intake"
          }
          back={back}
          start={false}
        />
        {!error ? (
          <CardSkeleton label="Loading intake" />
        ) : error.code === "not_found" ? (
          <Card>
            <EmptyState
              icon={FolderSearch}
              title="Case not found"
              description="This address does not match a case."
            />
          </Card>
        ) : error.code === "forbidden" ? (
          <Card>
            <EmptyState
              icon={ShieldX}
              title="This intake is not available"
              description="Ask a supervisor to verify who may act for this case."
            />
          </Card>
        ) : (
          <ErrorNotice
            error={error}
            onRetry={() => {
              loaded.reload();
              around.reload();
            }}
          />
        )}
      </div>
    );

  const { engagement, customer, requirements } = around.data;
  const { subject } = record;
  const header = (action) => (
    <>
      <PageHeader
        title={
          <>
            {intakeTitles[subject.service]} intake{" "}
            <span className={styles.chip}>
              {subject.service === "personal_t1" && "T1 · "}
              {describePeriod(subject)[1]}
            </span>
          </>
        }
        detail={[
          customer.displayName,
          engagement.reference,
          `${record.returning ? "Returning" : "New"} customer`,
          languageLabels[customer.preferredLanguage],
        ].join(" · ")}
        back={back}
        start={false}
      >
        {action}
      </PageHeader>
      {customer.contactRestricted && (
        <Notice icon={LockKeyhole} tone="blocked" className="mb-4">
          {contactBlockLabels.restricted}
        </Notice>
      )}
    </>
  );
  const inSidebar = (progress) =>
    sidebarSlot && createPortal(progress, sidebarSlot);

  const submitted = record.state === "submitted";
  // Right after submitting, the case is still the one from before.
  const current = around.status !== "loading";
  const mayManage = can("intake.manage") && !engagement.closedAt;
  const fixedSteps = (
    <Progress
      variant="rail"
      items={record.steps.map((item) => ({ ...item, done: submitted }))}
      disabled
    />
  );

  async function reopen() {
    const saved = await reopening.save((options) =>
      intake.reopen({ engagementId, version: record.version }, options),
    );
    if (!saved) return;
    setChanged(saved);
    refresh();
  }

  if (submitted)
    return (
      <div className={styles.page}>
        {header()}
        {inSidebar(fixedSteps)}
        <IntakeSummary
          record={record}
          requirements={current ? requirements : undefined}
          next={
            current &&
            !engagement.closedAt &&
            getNextStep(engagement, can).label
          }
        >
          {mayManage && (
            <Button variant="ghost" loading={reopening.saving} onClick={reopen}>
              <PencilLine data-icon="inline-start" />
              Correct answers
            </Button>
          )}
          <ButtonLink variant="outline" href={customerHref(customer.id)}>
            Customer 360
          </ButtonLink>
          <ButtonLink href={engagementHref(engagementId)}>Open case</ButtonLink>
          {reopening.error && (
            <ErrorNotice error={reopening.error} className="mt-3 w-full" />
          )}
        </IntakeSummary>
      </div>
    );

  if (!mayManage)
    return (
      <div className={styles.page}>
        {header()}
        {inSidebar(fixedSteps)}
        <Notice icon={LockKeyhole} tone="blocked" className="mb-4">
          Your role can read this intake but not change it.
        </Notice>
        <section className={styles.main} aria-label="Answers so far">
          <div className={styles.inner}>
            <h2>Answers so far</h2>
            <Answers
              steps={record.steps}
              questions={getVisibleQuestions(record.questions, record.answers)}
              answers={record.answers}
              checklist={buildChecklist(record, record.answers, requirements)}
            />
          </div>
        </section>
      </div>
    );

  return (
    <IntakeForm
      // A reopened intake, or one loaded again, is a new draft.
      key={`${record.versions.length} ${record.version}`}
      record={record}
      requirements={requirements}
      services={intake}
      aside={<OnFile customer={customer} />}
      onLeave={refresh}
      onExit={() => {
        notify("Intake saved. Resume it from the case.");
        router.push(back.href);
      }}
      onReload={() => {
        setChanged(null);
        setRound(round + 1);
      }}
      onSubmitted={(saved) => {
        setChanged(saved);
        refresh();
        window.scrollTo(0, 0);
      }}
    >
      {({ progress, exit, form }) => (
        <div className={styles.page}>
          {header(exit)}
          {inSidebar(progress("rail"))}
          {progress("bar")}
          {form}
          {isFictional && (
            <p className={styles.demo}>
              Demonstration: drafts last until this page is refreshed.
            </p>
          )}
        </div>
      )}
    </IntakeForm>
  );
}

// Enough for staff to confirm the details, and no more. It is read-only here.
function OnFile({ customer }) {
  const { phone, email, preferredChannel, identityVerified } = customer;
  return (
    <dl className={styles.facts} aria-label="Contact details on file">
      {[
        ["Preferred contact", contactChannelLabels[preferredChannel]],
        ["Phone", maskPhone(phone) ?? "Not on file"],
        ["Email", maskEmail(email) ?? "Not on file"],
        ["Identity", identityVerified ? "Verified" : "Not verified"],
      ].map(([name, text]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{text}</dd>
        </div>
      ))}
    </dl>
  );
}
