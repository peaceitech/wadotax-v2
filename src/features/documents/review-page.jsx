"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Clock3,
  Eye,
  FolderSearch,
  Info,
  Printer,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  ShieldX,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { CardSkeleton } from "@/components/shared/loading";
import { Details, Notice, Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { describePeriod } from "@/features/engagements/period";
import {
  documentsHref,
  folderHref,
  ticketHref,
  getBack,
} from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { rejectionReasons } from "@/lib/constants";
import {
  documentEventLabels,
  documentSourceLabels,
  rejectionLabels,
  toOptions,
} from "@/lib/labels";
import { documents } from "@/services";
import { CasePicker } from "./case-picker";
import {
  describeCase,
  describeSize,
  FileStatus,
  formatReceived,
} from "./parts";
import { RequirementSelect, useRequirements } from "./requirement-select";
import { describeActor } from "./work-pages";
import styles from "./documents.module.css";

const titles = {
  to_review: "Review document",
  unmatched: "Match document",
  awaiting_scan: "Scan paper copy",
  on_hold: "File on hold",
  verified: "Verified document",
  rejected: "Rejected document",
};

// One document beside its case. Opening it needs the right to review.
export function ReviewPage({ documentId }) {
  return <Review key={documentId} documentId={documentId} />;
}

function Review({ documentId }) {
  const { revision, previousHref } = useStaff();
  const { data, error, reload } = useRequest(
    (signal) => documents.get({ id: documentId }, { signal }),
    `${documentId} ${revision}`,
    { keepPrevious: true },
  );
  const back = getBack(previousHref, {
    href: documentsHref(),
    label: "Back to documents",
  });
  if (error || !data)
    return (
      <>
        <PageHeader
          title="Document"
          detail={
            error
              ? "This document could not be opened."
              : "Opening the document"
          }
          back={back}
          start={false}
        />
        {!error ? (
          <CardSkeleton label="Loading document" />
        ) : error.code === "not_found" ? (
          <Card>
            <EmptyState
              icon={FolderSearch}
              title="Document not found"
              description="This address does not match a document."
            />
          </Card>
        ) : error.code === "forbidden" ? (
          <Card>
            <EmptyState
              icon={ShieldX}
              title="Only reviewers can open files"
              description="Ask a document reviewer to check this one."
            />
          </Card>
        ) : (
          <ErrorNotice error={error} onRetry={reload} />
        )}
      </>
    );
  const { status, fileName, reference } = data;
  return (
    <>
      <PageHeader
        title={titles[status]}
        detail={`${fileName} · ${reference}`}
        back={back}
        start={false}
      >
        <FileStatus status={status} />
      </PageHeader>
      <div className={styles.review}>
        <Preview file={data} />
        <div className="min-w-0 space-y-4">
          <Section title="Document details" className="pb-5">
            <Facts file={data} />
            {/* A new version of the document starts a new decision. */}
            <Decision
              key={`${data.id} ${data.version}`}
              file={data}
              backHref={back.href}
            />
          </Section>
          <FileHistory file={data} />
        </div>
      </div>
    </>
  );
}

function Preview({ file }) {
  const [large, setLarge] = useState(false);
  const { hasPreview, status, requirementLabel, reference } = file;
  return (
    <section aria-labelledby="preview" className={styles.panel}>
      <div className="flex min-h-[58px] items-center gap-2.5 px-5">
        <Eye aria-hidden="true" className="size-4 text-info" />
        <h2 id="preview" className="text-base font-semibold tracking-tight">
          Sample preview
        </h2>
        {hasPreview && (
          <Button
            size="icon-sm"
            variant="ghost"
            className="ml-auto"
            aria-label={large ? "Zoom out" : "Zoom in"}
            onClick={() => setLarge(!large)}
          >
            {large ? <ZoomOut /> : <ZoomIn />}
          </Button>
        )}
      </div>
      <div
        className={styles.stage}
        tabIndex={0}
        role="region"
        aria-label="Document"
      >
        {hasPreview ? (
          <div className={styles.sheet} data-large={large || undefined}>
            <p>
              WadoTax <span>Demo · {reference}</span>
            </p>
            <h3>{requirementLabel ?? "Incoming file"}</h3>
            <span>
              {file.case
                ? `${file.case.customer.displayName} · ${describePeriod(file.case)[1]}`
                : "Not linked to a customer"}
            </span>
            <b>Fictional document. For preview only.</b>
            {[90, 75, 93, 54, 74, 83, 95, 65].map((width) => (
              <i key={width} style={{ width: `${width}%` }} />
            ))}
          </div>
        ) : (
          <EmptyState
            icon={status === "on_hold" ? ShieldAlert : Printer}
            title={
              status === "on_hold" ? "Preview blocked" : "No scan attached"
            }
            description={
              status === "on_hold"
                ? "The file type is not supported, so the file stays closed."
                : `Find the paper in ${file.location} and scan every page.`
            }
          />
        )}
      </div>
    </section>
  );
}

function Facts({ file }) {
  const { customer } = file.case ?? {};
  return (
    <>
      {file.ticket && (
        <Notice icon={Info} className="mb-2">
          Came with{" "}
          <Link
            href={ticketHref(file.ticket.id)}
            className="font-medium text-info underline underline-offset-4"
          >
            {file.ticket.reference}
          </Link>{" "}
          of {file.ticket.customer.displayName}.
        </Notice>
      )}
      {file.case && (
        <div className="rounded-xl bg-info-surface/60 p-3.5 dark:bg-info-surface/40">
          <Link
            href={folderHref(file.case.id)}
            className="font-semibold text-info underline-offset-4 hover:underline"
          >
            {customer.displayName} · {customer.reference}
          </Link>
          <p className="mt-1 text-xs text-muted-foreground">
            {describeCase(file.case)}
          </p>
          <p className="mt-1.5 font-medium">{file.requirementLabel}</p>
        </div>
      )}
      <Details
        className="mt-2 mb-3 divide-y"
        items={[
          ["Arrived by", documentSourceLabels[file.source]],
          ["Received", formatReceived(file.receivedAt)],
          ["Size", describeSize(file)],
          file.location && [
            "Paper copy",
            `${file.location} · ${describeSize({ pages: file.pages })}`,
          ],
          file.case && describePeriod(file.case),
          file.rejectionReason && [
            "Reason",
            rejectionLabels[file.rejectionReason],
          ],
        ]}
      />
    </>
  );
}

// What can be done with the document now. Each change sends the version that
// is on screen, so two people can never decide on the same one.
function Decision({ file, backHref }) {
  const { refresh, notify } = useStaff();
  const router = useRouter();
  const { saving, error, save } = useSave();
  const [rejecting, setRejecting] = useState(false);
  const { id, version, status } = file;

  // `leave` goes back to the list. Otherwise the next step opens here.
  async function run(operation, values, message, leave = false) {
    const saved = await save((options) =>
      documents[operation]({ id, version, ...values }, options),
    );
    if (!saved) return;
    refresh();
    notify(message);
    if (leave) router.push(backHref);
  }
  const shared = { file, saving, error, run };

  if (file.case?.closedAt)
    return (
      <Notice icon={Info}>
        This case is completed, so its documents cannot change.
      </Notice>
    );
  const stale =
    error && (error.code === "stale_record" || error.code === "conflict");
  return (
    <div className="space-y-4">
      {file.duplicateOf && status === "to_review" && (
        <Notice icon={Info} tone="blocked">
          This looks the same as {file.duplicateOf}.
        </Notice>
      )}
      {file.hasVerifiedCopy && status === "to_review" && (
        <Notice icon={Info}>
          This item already has a verified file. Rejecting this copy changes
          nothing else.
        </Notice>
      )}
      {error && <ErrorNotice error={error} onRetry={stale ? refresh : null} />}
      {rejecting ? (
        <Reject {...shared} onCancel={() => setRejecting(false)} />
      ) : (
        <>
          {status === "awaiting_scan" && <Scan {...shared} />}
          {status === "unmatched" && (
            <Match {...shared} onReject={() => setRejecting(true)} />
          )}
          {status === "to_review" && (
            <Verify {...shared} onReject={() => setRejecting(true)} />
          )}
          {status === "on_hold" && (
            <>
              <Notice icon={ShieldAlert} tone="blocked">
                Nobody can release this file here. Reject it and ask for another
                copy.
              </Notice>
              <div className="flex justify-end">
                <Button
                  variant="destructive"
                  onClick={() => setRejecting(true)}
                >
                  Reject
                </Button>
              </div>
            </>
          )}
          {["verified", "rejected"].includes(status) && (
            <div className="flex justify-end">
              <Button
                variant="outline"
                loading={saving}
                onClick={() => run("reopen", {}, "Returned to review")}
              >
                <RotateCcw data-icon="inline-start" />
                Review again
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

const Confirm = ({ checked, onChange, children }) => (
  <Label className="min-h-11 items-start gap-3 py-1.5 text-[13px] leading-relaxed font-normal">
    <Checkbox checked={checked} onCheckedChange={onChange} className="mt-0.5" />
    {children}
  </Label>
);

function Verify({ file, saving, run, onReject }) {
  const [checked, setChecked] = useState(false);
  return (
    <>
      <Confirm checked={checked} onChange={setChecked}>
        I checked the customer, the period, the document type and that it is
        readable.
      </Confirm>
      <div className="flex flex-wrap justify-end gap-2.5">
        <Button
          variant="ghost"
          className="mr-auto"
          disabled={saving}
          onClick={() => run("unmatch", {}, "Removed from the case")}
        >
          Wrong case
        </Button>
        <Button variant="destructive" disabled={saving} onClick={onReject}>
          Reject
        </Button>
        <Button
          disabled={!checked}
          loading={saving}
          onClick={() =>
            run(
              "verify",
              { confirmed: true },
              `${file.fileName} verified`,
              true,
            )
          }
        >
          <Check data-icon="inline-start" />
          Verify document
        </Button>
      </div>
    </>
  );
}

function Match({ saving, error, run, onReject }) {
  const [engagement, setEngagement] = useState(null);
  const [key, setKey] = useState(null);
  const [checked, setChecked] = useState(false);
  const requirements = useRequirements(engagement?.id);
  return (
    <>
      <Notice icon={Info}>
        A name, number or file name alone does not prove whose file this is.
      </Notice>
      <CasePicker
        value={engagement}
        onChange={(next) => {
          setEngagement(next);
          setKey(null);
          setChecked(false);
        }}
      />
      {engagement && (
        <RequirementSelect
          items={requirements.data}
          value={key}
          error={error?.fields.requirementKey}
          onChange={(next) => {
            setKey(next);
            setChecked(false);
          }}
        />
      )}
      <Confirm checked={checked} onChange={setChecked}>
        I confirmed the customer, the case and the document type.
      </Confirm>
      <div className="flex flex-wrap justify-end gap-2.5">
        <Button variant="destructive" disabled={saving} onClick={onReject}>
          Reject
        </Button>
        <Button
          disabled={!checked || !key}
          loading={saving}
          onClick={() =>
            run(
              "match",
              {
                engagementId: engagement.id,
                requirementKey: key,
                confirmed: true,
              },
              `Linked to ${engagement.reference}. Review it next.`,
            )
          }
        >
          <Check data-icon="inline-start" />
          Link to case
        </Button>
      </div>
    </>
  );
}

function Scan({ saving, error, run }) {
  const [pages, setPages] = useState("");
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        run(
          "attachScan",
          { pages: Number(pages) },
          "Sample scan attached. Review it next.",
        );
      }}
    >
      <Field
        label="Pages scanned"
        hint="Must match the paper copy."
        error={error?.fields.pages}
      >
        {(control) => (
          <Input
            {...control}
            type="number"
            inputMode="numeric"
            min={1}
            max={200}
            value={pages}
            onChange={(event) => setPages(event.target.value)}
          />
        )}
      </Field>
      <div className="flex justify-end">
        <Button type="submit" loading={saving} disabled={!pages}>
          <ScanLine data-icon="inline-start" />
          Attach sample scan
        </Button>
      </div>
    </form>
  );
}

function Reject({ file, saving, run, onCancel }) {
  const held = file.status === "on_hold";
  const [reason, setReason] = useState(held ? "unsupported" : null);
  return (
    <>
      <SelectField
        label="Reason"
        placeholder="Choose a reason"
        hint="The file stays on record. If nothing else answers this item, it is missing again."
        value={reason}
        onChange={setReason}
        disabled={held}
        options={toOptions(rejectionReasons, rejectionLabels)}
      />
      <div className="flex justify-end gap-2.5">
        <Button variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant="destructive"
          disabled={!reason}
          loading={saving}
          onClick={() => run("reject", { reason }, `${file.fileName} rejected`)}
        >
          Confirm rejection
        </Button>
      </div>
    </>
  );
}

function FileHistory({ file }) {
  return (
    <Section title="Document history">
      <ol>
        {file.history.map((entry, index) => (
          <li
            key={file.history.length - index}
            className="flex gap-2.5 border-t py-3"
          >
            <Clock3
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            <span className="min-w-0 wrap-anywhere">
              {documentEventLabels[entry.event](entry.detail)}
              <span className="block text-xs text-muted-foreground">
                {describeActor({ ...entry, source: file.source })} ·{" "}
                {formatReceived(entry.at)}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </Section>
  );
}
