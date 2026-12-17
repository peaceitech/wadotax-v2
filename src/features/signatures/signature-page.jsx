"use client";

import { useState } from "react";
import {
  BadgeCheck,
  Ban,
  FileSignature,
  FolderSearch,
  LockKeyhole,
  Send,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { CardSkeleton } from "@/components/shared/loading";
import { Details, Notice, Section } from "@/components/shared/section";
import { SecretLink } from "@/components/shared/secret-link";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { describePeriod } from "@/features/engagements/period";
import { getBack, preparationHref } from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { paperLocations, signatureVoidReasons } from "@/lib/constants";
import { formatDate, formatMoment, getToday } from "@/lib/dates";
import {
  recipientBlockLabels,
  serviceLabels,
  signatureEventLabels,
  signatureFormLabels,
  signatureGapLabels,
  signatureMethodLabels,
  signatureStateLabels,
  signatureVoidLabels,
  toOptions,
} from "@/lib/labels";
import { engagements, signatures } from "@/services";
import { SampleForm } from "./sample-form";
import styles from "./signatures.module.css";

export const signatureTones = {
  pending: "warning",
  signed: "info",
  verified: "success",
  declined: "destructive",
};
const methodHelp = {
  portal: "It appears in their actions in the portal.",
  email: "A private invitation for this one document. No account is needed.",
  paper: "They sign at the office. You record the paper and its scan.",
};
const shortDate = (date) => formatDate(date, { dateStyle: "medium" });
const dayOf = (timestamp) => getToday(new Date(timestamp));

/*
 * Asking for the signature of one approved return, and checking what came
 * back. Staff never sign here: they choose who signs, record paper and compare
 * the evidence. The server decides who may sign.
 */
export function SignaturePage({ engagementId }) {
  const { revision, previousHref } = useStaff();
  // An invitation that was just made. Its secret is shown only now.
  const [made, setMade] = useState(null);
  const { data, error, reload } = useRequest(
    async (signal) => {
      const [engagement, work] = await Promise.all([
        engagements.get({ id: engagementId }, { signal }),
        signatures.list({ engagementId }, { signal }),
      ]);
      return { engagement, work };
    },
    `${engagementId} ${revision}`,
    { keepPrevious: true },
  );
  const back = getBack(previousHref, {
    href: preparationHref(engagementId),
    label: "Back to preparation",
  });
  const header = (detail) => (
    <PageHeader
      title="Customer signature"
      detail={detail}
      back={back}
      start={false}
    />
  );
  if (error || !data)
    return (
      <>
        {header(error ? "This case could not be opened." : "Opening the case")}
        {!error ? (
          <CardSkeleton label="Loading signatures" />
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
  const { engagement, work } = data;
  const { customer, service } = engagement;
  const [latest] = work.items;
  const open = latest && ["pending", "signed"].includes(latest.state);
  const signerName =
    latest?.signerName ??
    (work.signers.length === 1 ? work.signers[0].displayName : null);
  return (
    <>
      {header(
        `${customer.displayName} · ${serviceLabels[service]} · ${describePeriod(engagement)[1]}`,
      )}
      <div className={styles.columns} data-for="staff">
        {work.form ? (
          <SampleForm
            item={{
              ...engagement,
              form: work.form,
              revision: work.revision ?? latest?.revision ?? "None yet",
              subjectName: customer.displayName,
              signerName,
            }}
          />
        ) : (
          <Card>
            <EmptyState
              icon={FileSignature}
              title="No signing form"
              description={signatureGapLabels[work.gap]}
            />
          </Card>
        )}
        <div className="min-w-0 space-y-4">
          {made ? (
            <Made request={made} onDone={() => setMade(null)} />
          ) : open ? (
            <Current key={latest.id} request={latest} work={work} />
          ) : (
            <Ask
              key={latest?.id ?? "first"}
              engagement={engagement}
              work={work}
              latest={latest}
              onMade={setMade}
            />
          )}
          {work.items.length > 0 && <History items={work.items} />}
        </div>
      </div>
    </>
  );
}

/* A new request */

function Ask({ engagement, work, latest, onMade }) {
  const { can } = useStaff();
  if (work.authorized)
    return (
      <Section title="Verified" className="pb-5">
        <Notice icon={BadgeCheck}>
          The signature matches revision {latest.revision}. The return is ready
          to file. Nothing was sent to the CRA.
        </Notice>
      </Section>
    );
  if (work.gap)
    return (
      <Section title="Request a signature" className="pb-5">
        <Notice icon={LockKeyhole} tone="blocked">
          {signatureGapLabels[work.gap]}
        </Notice>
      </Section>
    );
  if (!work.revision)
    return (
      <Section title="Request a signature" className="pb-5">
        <Notice icon={LockKeyhole} tone="blocked">
          A request needs approved work. Finish the checks and the review first.
        </Notice>
      </Section>
    );
  if (!can("cases.prepare"))
    return (
      <Section title="Request a signature" className="pb-5">
        <Notice icon={LockKeyhole} tone="blocked">
          Your role can read signatures but not request them.
        </Notice>
      </Section>
    );
  return (
    <AskForm
      engagement={engagement}
      work={work}
      latest={latest}
      onMade={onMade}
    />
  );
}

function AskForm({ engagement, work, latest, onMade }) {
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const [signerId, setSigner] = useState(
    (work.signers.find(({ block }) => !block) ?? work.signers[0])?.id,
  );
  const [chosen, setMethod] = useState(null);
  const signer = work.signers.find(({ id }) => id === signerId);
  const methods = signer?.methods ?? [];
  const method = methods.includes(chosen) ? chosen : methods[0];
  async function submit(event) {
    event.preventDefault();
    const request = await save((options) =>
      signatures.create(
        {
          engagementId: engagement.id,
          revision: work.revision,
          signerId,
          method,
        },
        options,
      ),
    );
    if (!request) return;
    if (request.token) onMade(request);
    else notify("Signature requested");
    refresh();
  }
  return (
    <Section title="Request a signature" className="pb-5">
      <form onSubmit={submit} noValidate className="space-y-4">
        {latest?.state === "verified" && (
          <Notice icon={Ban} tone="blocked">
            The earlier signature no longer counts.{" "}
            {recipientBlockLabels[latest.block]}
          </Notice>
        )}
        {latest?.state === "declined" && (
          <Notice icon={Ban} tone="blocked">
            {latest.signerName} declined. Speak with them before you ask again.
          </Notice>
        )}
        {work.signers.length > 1 ? (
          <SelectField
            label="Signer"
            value={signerId}
            onChange={setSigner}
            options={work.signers.map(({ id, displayName }) => ({
              value: id,
              label: displayName,
            }))}
          />
        ) : (
          signer && (
            <p className="rounded-xl bg-soft p-3.5 font-medium">
              {signer.displayName}
              <span className="block text-xs font-normal text-muted-foreground">
                {work.form === "t183corp" ? "Verified director" : "Taxpayer"} ·{" "}
                {signatureFormLabels[work.form]} · Revision {work.revision}
              </span>
            </p>
          )
        )}
        {!signer ? (
          <Notice icon={LockKeyhole} tone="blocked">
            No director of this company is verified. Verify one in the company’s
            relationships first.
          </Notice>
        ) : signer.block ? (
          <Notice icon={LockKeyhole} tone="blocked">
            {recipientBlockLabels[signer.block]}
          </Notice>
        ) : (
          <div className="space-y-2">
            <SegmentedControl
              label="How they sign"
              value={method}
              onChange={setMethod}
              options={toOptions(methods, signatureMethodLabels)}
              className="flex flex-wrap [&>button]:flex-1"
            />
            <p className="text-xs leading-relaxed text-muted-foreground">
              {methodHelp[method]}
            </p>
          </div>
        )}
        {error && <ErrorNotice error={error} />}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p className="text-xs text-muted-foreground">
            Valid for 7 days. Nothing is sent.
          </p>
          <Button
            type="submit"
            loading={saving}
            disabled={!signer || Boolean(signer.block)}
          >
            <Send data-icon="inline-start" />
            {method === "paper" ? "Prepare paper" : "Request signature"}
          </Button>
        </div>
      </form>
    </Section>
  );
}

// The only time that the secret of an invitation is shown.
const Made = ({ request, onDone }) => (
  <Section title="Invitation ready" className="pb-5">
    <div className="space-y-4">
      <SecretLink
        label="Signing invitation"
        path={`/sign#${request.token}`}
        expiresOn={dayOf(request.expiresAt)}
        onDone={onDone}
      />
    </div>
  </Section>
);

/* The request that is open now */

function Current({ request, work }) {
  const { can, refresh, notify } = useStaff();
  const [dialog, setDialog] = useState(null);
  const { saving, error, save } = useSave();
  const { id, version, state, method, evidence, block, help } = request;
  const close = () => setDialog(null);
  const run = async (operation, values, message) => {
    const saved = await save((options) =>
      signatures[operation]({ id, version, ...values }, options),
    );
    if (!saved) return;
    close();
    refresh();
    notify(message);
  };
  const form = { run, saving, error, onClose: close, request };
  return (
    <Section
      title={
        state === "signed" ? "Check the evidence" : "Waiting for a signature"
      }
      action={<StateBadge state={state} />}
      className="pb-5"
    >
      <Details
        className="mb-4 divide-y border-t"
        items={[
          ["Signer", request.signerName],
          [
            "Form",
            `${signatureFormLabels[request.form]} · Revision ${request.revision}`,
          ],
          ["How", signatureMethodLabels[method]],
          state === "pending" && [
            "Valid until",
            shortDate(dayOf(request.expiresAt)),
          ],
          request.signedOn && ["Signed", shortDate(request.signedOn)],
          evidence && ["Signed copy", evidence.file],
          evidence?.certificate && [
            "Certificate, staff only",
            evidence.certificate,
          ],
          evidence?.pages && [
            "Paper copy",
            `${evidence.pages} pages · ${evidence.location}`,
          ],
        ]}
      />
      <div className="space-y-3">
        {help && (
          <Notice icon={LockKeyhole} tone="blocked">
            {help === "paper"
              ? "The customer wants to sign on paper. Void this request and prepare paper."
              : "The customer asked for help. Call them, or offer paper."}
          </Notice>
        )}
        {block && (
          <Notice icon={LockKeyhole} tone="blocked">
            {recipientBlockLabels[block]} Void this request. A new one needs
            current details.
          </Notice>
        )}
        {error && !dialog && <ErrorNotice error={error} />}
        {can("cases.prepare") && (
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button variant="outline" onClick={() => setDialog("void")}>
              Void request
            </Button>
            {state === "signed" ? (
              <Button
                disabled={Boolean(block)}
                onClick={() => setDialog("verify")}
              >
                <BadgeCheck data-icon="inline-start" />
                Check evidence
              </Button>
            ) : (
              method === "paper" && (
                <Button
                  disabled={Boolean(block)}
                  onClick={() => setDialog("paper")}
                >
                  Record signed paper
                </Button>
              )
            )}
          </div>
        )}
      </div>
      <FormDialog
        open={Boolean(dialog)}
        title={
          {
            void: "Void this request",
            verify: "Check the evidence",
            paper: "Record signed paper",
          }[dialog] ?? ""
        }
        onClose={close}
      >
        {dialog === "void" && <VoidForm {...form} />}
        {dialog === "verify" && (
          <VerifyForm {...form} revision={work.revision} />
        )}
        {dialog === "paper" && <PaperForm {...form} />}
      </FormDialog>
    </Section>
  );
}

function StepForm({ label, disabled, onSave, form, children }) {
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
    >
      {children}
      {form.error && <ErrorNotice error={form.error} />}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={form.onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={form.saving} disabled={disabled}>
          {label}
        </Button>
      </div>
    </form>
  );
}
function VoidForm(form) {
  const [reason, setReason] = useState(null);
  return (
    <StepForm
      form={form}
      label="Void request"
      disabled={!reason}
      onSave={() => form.run("void", { reason }, "Request voided")}
    >
      <SelectField
        label="Reason"
        placeholder="Choose a reason"
        value={reason}
        onChange={setReason}
        options={toOptions(signatureVoidReasons, signatureVoidLabels)}
      />
      <p className="text-xs text-muted-foreground">
        It stays in the history and can never be used again.
      </p>
    </StepForm>
  );
}
function VerifyForm(form) {
  const { signerName } = form.request;
  const [confirmed, setConfirmed] = useState(false);
  return (
    <StepForm
      form={form}
      label="Verify signature"
      disabled={!confirmed}
      onSave={() =>
        form.run("verify", { confirmed }, "Signature verified. Ready to file")
      }
    >
      <Label className="min-h-11 items-start gap-3 py-1.5 text-[13px] leading-relaxed font-normal">
        <Checkbox
          checked={confirmed}
          onCheckedChange={setConfirmed}
          className="mt-0.5"
        />
        <span>
          The signed copy belongs to {signerName} and to approved revision{" "}
          {form.revision}, and nothing on it was changed.
        </span>
      </Label>
      <p className="text-xs text-muted-foreground">
        This authorizes the filing. It does not file the return.
      </p>
    </StepForm>
  );
}
function PaperForm(form) {
  const [values, setValues] = useState({
    pages: "1",
    location: paperLocations[0],
    signedOn: getToday(),
  });
  const set = (key) => (value) => setValues({ ...values, [key]: value });
  const fields = form.error?.fields ?? {};
  return (
    <StepForm
      form={form}
      label="Record paper"
      onSave={() =>
        form.run(
          "recordPaper",
          { ...values, pages: Number(values.pages) },
          "Paper recorded. Check the evidence next",
        )
      }
    >
      <div className="grid gap-4 min-[480px]:grid-cols-2">
        <Field label="Signed pages" error={fields.pages}>
          {(control) => (
            <Input
              {...control}
              type="number"
              inputMode="numeric"
              min="1"
              value={values.pages}
              onChange={(event) => set("pages")(event.target.value)}
            />
          )}
        </Field>
        <SelectField
          label="Where it is kept"
          value={values.location}
          onChange={set("location")}
          options={paperLocations.map((value) => ({ value, label: value }))}
        />
        <Field label="Date signed" error={fields.signedOn}>
          {(control) => (
            <Input
              {...control}
              type="date"
              max={getToday()}
              value={values.signedOn}
              onChange={(event) => set("signedOn")(event.target.value)}
            />
          )}
        </Field>
      </div>
      <p className="text-xs text-muted-foreground">
        {form.request.signerName} signed it themselves. You only record that it
        arrived.
      </p>
    </StepForm>
  );
}

/* Everything that happened */

const StateBadge = ({ state }) => (
  <Badge variant={signatureTones[state] ?? "secondary"}>
    {signatureStateLabels[state]}
  </Badge>
);
const History = ({ items }) => (
  <Section title="Requests" count={items.length}>
    <ul>
      {items.map((item) => (
        <li key={item.id} className="border-t py-3">
          <div className="flex items-start justify-between gap-3 font-medium">
            <span className="min-w-0 wrap-anywhere">
              {item.signerName} · Revision {item.revision}
            </span>
            <StateBadge state={item.state} />
          </div>
          <ul className="mt-1 space-y-0.5 text-xs leading-relaxed text-muted-foreground">
            {item.history.map(({ event, detail, at, actorName }, index) => (
              <li key={item.history.length - index}>
                {signatureEventLabels[event](detail)} ·{" "}
                {actorName ?? "Customer"} · {formatMoment(at)}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  </Section>
);
