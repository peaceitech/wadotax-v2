"use client";

import { useState } from "react";
import { ArrowRight, CircleCheck } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { Button } from "@/components/ui/button";
import { describePeriod } from "@/features/engagements/period";
import { settleDraft } from "@/features/intake/draft-store";
import { IntakeForm } from "@/features/intake/intake-form";
import { IntakeSummary } from "@/features/intake/summary";
import { useRequest } from "@/hooks/use-request";
import { intakeTitles } from "@/lib/labels";
import styles from "@/features/intake/intake.module.css";

/*
 * The shared intake as a customer answers it, in the portal or with a link.
 * `services` has the customer's own `intake` and `documentRequirements`.
 */
export function CustomerIntake({ engagementId, services }) {
  const [paused, setPaused] = useState(false);
  const [submitted, setSubmitted] = useState(null);
  const [round, setRound] = useState(0);
  const openAgain = () => setRound(round + 1);
  const { data, error, reload } = useRequest(async (signal) => {
    await settleDraft(engagementId);
    const [record, requirements] = await Promise.all([
      services.intake.get({ engagementId }, { signal }),
      services.documentRequirements.list({ engagementId }, { signal }),
    ]);
    return { record, requirements: requirements.items };
  }, `${engagementId} ${round}`);

  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (!data) return <CardSkeleton label="Loading" />;
  const { requirements } = data;
  const record = submitted ?? data.record;
  const { subject } = record;
  const header = (action) => (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight min-[721px]:text-[28px]">
          {intakeTitles[subject.service]} intake{" "}
          <span className={styles.chip}>{describePeriod(subject)[1]}</span>
        </h1>
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          {subject.displayName} · Private intake
        </p>
      </div>
      {action}
    </div>
  );
  if (record.state === "submitted")
    return (
      <div className={styles.page}>
        {header()}
        <IntakeSummary
          record={record}
          requirements={requirements}
          next="Our team reviews your answers and contacts you."
        />
      </div>
    );
  if (paused)
    return (
      <div className={styles.page}>
        {header()}
        <div className={styles.summary}>
          <section className={styles.finish}>
            <CircleCheck aria-hidden="true" />
            <h2>Draft saved</h2>
            <p>Continue when you are ready. This demo forgets on refresh.</p>
            <div>
              <Button
                onClick={() => {
                  setPaused(false);
                  openAgain();
                }}
              >
                Continue intake
                <ArrowRight data-icon="inline-end" />
              </Button>
            </div>
          </section>
        </div>
      </div>
    );
  return (
    <IntakeForm
      key={record.version}
      record={record}
      requirements={requirements}
      audience="customer"
      services={services.intake}
      onExit={() => setPaused(true)}
      onReload={openAgain}
      onSubmitted={setSubmitted}
    >
      {({ progress, exit, form }) => (
        <div className={`${styles.page} ${styles.alone}`}>
          {header(exit)}
          {progress("bar")}
          {form}
        </div>
      )}
    </IntakeForm>
  );
}
