"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CircleCheck, FileUp, ShieldCheck } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { Notice } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { describePeriod } from "@/features/engagements/period";
import { settleDraft } from "@/features/intake/draft-store";
import { IntakeForm } from "@/features/intake/intake-form";
import { IntakeSummary } from "@/features/intake/summary";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { intakeTitles, rejectionLabels } from "@/lib/labels";
import {
  documentRequirements,
  documents,
  intake,
  openPreview,
} from "@/services/customer-preview";
import styles from "@/features/intake/intake.module.css";

const views = {
  guest: "Guest link",
  portal: "Portal",
  upload: "Upload link",
  "portal-upload": "Portal upload",
};

export function CustomerPreview({ view }) {
  return (
    <div className="min-h-dvh">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-[1290px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <Image
            src="/brand/wadotax-logo.svg"
            alt="WadoTax Services"
            width={52}
            height={49}
            loading="eager"
          />
          <nav
            aria-label="Preview as"
            className="flex flex-wrap items-center gap-1 text-[13px]"
          >
            <span className="mr-1 text-muted-foreground">Development</span>
            {Object.entries(views).map(([key, label]) => (
              <Link
                key={key}
                href={`/dev/intake?view=${key}`}
                aria-current={view === key ? "page" : undefined}
                className="rounded-md px-2.5 py-2 font-medium outline-none hover:bg-hover focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-info-surface aria-[current]:text-info"
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="px-4 pt-7 pb-10">
        <Session key={view} view={view} />
        <p className="mx-auto mt-5 flex max-w-[1290px] items-center gap-2 text-xs text-muted-foreground">
          <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
          Demo only. Fictional customer information. No real link or account.
        </p>
      </main>
    </div>
  );
}

function Session({ view }) {
  const [paused, setPaused] = useState(false);
  const [submitted, setSubmitted] = useState(null);
  const [round, setRound] = useState(0);
  const openAgain = () => setRound(round + 1);
  const { data, error, reload } = useRequest(async (signal) => {
    const { engagementId, scope } = await openPreview(view);
    await settleDraft(engagementId);
    const [record, requirements] = await Promise.all([
      scope === "intake" ? intake.get({ engagementId }, { signal }) : null,
      documentRequirements.list({ engagementId }, { signal }),
    ]);
    return { engagementId, record, requirements: requirements.items };
  }, `${view} ${round}`);

  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (!data) return <CardSkeleton label="Loading" />;
  const { requirements } = data;
  if (!data.record)
    return (
      <UploadOnly
        engagementId={data.engagementId}
        requirements={requirements}
        onDone={reload}
      />
    );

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
                Resume intake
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
      services={intake}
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

// An upload link never opens the questions or the answers. It takes one file
// for each item that is still missing.
function UploadOnly({ engagementId, requirements, onDone }) {
  const { saving, error, save } = useSave();
  const [message, setMessage] = useState(null);

  async function upload({ key, label }, sample) {
    const result = await save((options) =>
      documents.upload({ engagementId, requirementKey: key, sample }, options),
    );
    if (!result) return;
    setMessage(
      result.accepted
        ? `${label} received. Our team will check it.`
        : "This file type is not supported. Send a PDF or a photo.",
    );
    onDone();
  }

  return (
    <div className={styles.page}>
      <h1 className="mb-5 text-2xl font-semibold tracking-tight min-[721px]:text-[28px]">
        Send your documents
      </h1>
      <div className={styles.summary}>
        <section className={styles.main} aria-label="Requested documents">
          <div className={styles.inner}>
            <h2>Requested documents</h2>
            <p className={`${styles.intro} mb-4`}>
              This link is for documents only.
            </p>
            <ul className="text-[13px]">
              {requirements.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t py-3.5"
                >
                  <span className="min-w-0 flex-1 basis-48 font-medium wrap-anywhere">
                    {item.label}
                    {item.replacementReason && (
                      <span className="mt-0.5 block text-xs font-normal text-warning">
                        Please send it again:{" "}
                        {rejectionLabels[item.replacementReason].toLowerCase()}
                      </span>
                    )}
                  </span>
                  {item.status === "missing" ? (
                    <span className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={saving}
                        aria-label={`Add a sample PDF for ${item.label}`}
                        onClick={() => upload(item, "pdf")}
                      >
                        <FileUp data-icon="inline-start" />
                        Add sample PDF
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={saving}
                        aria-label={`Add a sample ZIP for ${item.label}`}
                        onClick={() => upload(item, "unsupported")}
                      >
                        ZIP
                      </Button>
                    </span>
                  ) : (
                    <Badge variant="success">
                      {item.status === "not_needed" ? "Not needed" : "Received"}
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
            {error && <ErrorNotice error={error} className="mt-4" />}
            <p role="status" className="mt-3 text-[13px] font-medium">
              {message}
            </p>
            <Notice icon={FileUp} className="mt-4">
              Demonstration only. No file is chosen, sent or stored.
            </Notice>
          </div>
        </section>
      </div>
    </div>
  );
}
