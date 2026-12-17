"use client";

import { useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  CircleCheck,
  LockKeyhole,
  PenLine,
  Play,
  RotateCcw,
  Send,
  UserRoundCog,
} from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { Notice, Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { engagementHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useSave } from "@/hooks/use-save";
import { authorizationMethods, correctionReasons } from "@/lib/constants";
import { addDays, getToday } from "@/lib/dates";
import {
  authorizationMethodLabels,
  checkReasonLabels,
  contactBlockLabels,
  contactChannelLabels,
  toOptions,
} from "@/lib/labels";
import { getContactBlock, getRequestChannels } from "@/lib/workflow/contact";
import { isConfirmed } from "@/lib/workflow/preparation";
import {
  engagements,
  isFictional,
  preparations,
  previewPerson,
} from "@/services";

/*
 * The next step of the whole case, under its checks. Each step has its own
 * action: start, send to review, approve, authorize. The server decides who
 * may take it, and this only explains it.
 */
export function Handoff(props) {
  const { preparation, engagement } = props;
  if (preparation.state === "completed") return null;
  if (engagement.stage === "awaiting_reply") return <Paused {...props} />;
  const Step = {
    not_started: Start,
    preparing: SendToReview,
    in_review: Review,
    awaiting_authorization: Authorize,
    approved: Finished,
    ready_to_file: Finished,
  }[preparation.state];
  return <Step {...props} />;
}

// One panel with a sentence and its actions.
const Panel = ({ title, text, children }) => (
  <Section title={title} className="pb-4">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="min-w-0 flex-1 basis-64 leading-relaxed text-muted-foreground">
        {text}
      </p>
      <div className="flex flex-wrap gap-2.5">{children}</div>
    </div>
  </Section>
);

const OpenCase = ({ id }) => (
  <ButtonLink href={engagementHref(id)} variant="outline">
    Open case
    <ArrowRight data-icon="inline-end" />
  </ButtonLink>
);

const Paused = ({ engagement }) => (
  <Panel
    title="Waiting for a reply"
    text="Decisions are paused until the customer answers. Set the case back to In progress to continue."
  >
    <OpenCase id={engagement.id} />
  </Panel>
);

function Start({ engagement }) {
  const { refresh, notify, can } = useStaff();
  const { saving, error, save } = useSave();
  const { id, version, status } = engagement;
  if (status !== "ready")
    return (
      <Panel
        title="Not ready to prepare"
        text="Preparation starts when the intake is submitted and every document is verified. Until then, the checks show what is open."
      >
        <OpenCase id={id} />
      </Panel>
    );
  async function start() {
    const saved = await save((options) =>
      engagements.update({ id, version, stage: "in_progress" }, options),
    );
    if (!saved) return;
    refresh();
    notify("Preparation started");
  }
  return (
    <>
      <Panel
        title="Ready to prepare"
        text="The intake is submitted and the documents are verified."
      >
        {can("engagements.update") && (
          <Button loading={saving} onClick={start}>
            <Play data-icon="inline-start" />
            Start preparation
          </Button>
        )}
      </Panel>
      {error && <ErrorNotice error={error} />}
    </>
  );
}

/*
 * A dialog with one change. `run(operation, values, message)` sends it with
 * the version on screen, and closes the dialog when it is saved.
 */
function useStep({ preparation, engagement }) {
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const [dialog, setDialog] = useState(null);
  async function run(operation, values, message) {
    const saved = await save((options) =>
      preparations[operation](
        {
          engagementId: engagement.id,
          version: preparation.version,
          ...values,
        },
        options,
      ),
    );
    if (!saved) return;
    setDialog(null);
    refresh();
    notify(message);
  }
  return { saving, error, dialog, setDialog, run };
}

// The frame of every form here: fields, error and buttons.
function StepForm({ step, label, icon: Icon, disabled, onSave, children }) {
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
      {step.error && <ErrorNotice error={step.error} />}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={() => step.setDialog(null)}>
          Cancel
        </Button>
        <Button type="submit" loading={step.saving} disabled={disabled}>
          <Icon data-icon="inline-start" />
          {label}
        </Button>
      </div>
    </form>
  );
}
const StepDialog = ({ step, name, title, children }) => (
  <FormDialog
    open={step.dialog === name}
    title={title}
    onClose={() => step.setDialog(null)}
  >
    {children}
  </FormDialog>
);
const Confirm = ({ checked, onChange, children }) => (
  <Label className="min-h-11 items-start gap-3 py-1.5 text-[13px] leading-relaxed font-normal">
    <Checkbox checked={checked} onCheckedChange={onChange} className="mt-0.5" />
    <span>{children}</span>
  </Label>
);

function SendToReview(props) {
  const { can } = useStaff();
  const step = useStep(props);
  const { checks, readyForReview, revision } = props.preparation;
  const open = checks.filter((check) => !isConfirmed(check)).length;
  return (
    <Panel
      title="Review handoff"
      text={
        readyForReview
          ? "Every check is confirmed. Someone who did not prepare this case reviews it."
          : `${open} ${open === 1 ? "check is" : "checks are"} still open. Confirm them all to send this case to review.`
      }
    >
      {can("cases.prepare") && (
        <Button
          disabled={!readyForReview}
          onClick={() => step.setDialog("submit")}
        >
          Send to review
          <Send data-icon="inline-end" />
        </Button>
      )}
      <StepDialog
        step={step}
        name="submit"
        title={`Send revision ${revision} to review`}
      >
        <SubmitForm {...props} step={step} />
      </StepDialog>
    </Panel>
  );
}
function SubmitForm({ preparation: { reviewers }, step }) {
  const [reviewerId, setReviewerId] = useState(reviewers[0]?.id ?? null);
  if (!reviewers.length)
    return (
      <Notice icon={LockKeyhole} tone="blocked">
        Everyone who may review took part in this case. Ask an admin for an
        independent reviewer.
      </Notice>
    );
  return (
    <StepForm
      step={step}
      label="Send to review"
      icon={Send}
      disabled={!reviewerId}
      onSave={() => step.run("submit", { reviewerId }, "Sent to review")}
    >
      <SelectField
        label="Reviewer"
        hint="People who prepared this case are not listed."
        value={reviewerId}
        onChange={setReviewerId}
        error={step.error?.fields.reviewerId}
        options={reviewers.map(({ id, displayName }) => ({
          value: id,
          label: displayName,
        }))}
      />
      <p className="text-xs text-muted-foreground">
        Decisions stop while the case is in review. Changed evidence brings it
        back.
      </p>
    </StepForm>
  );
}

function Review(props) {
  const { user, refresh } = useStaff();
  const step = useStep(props);
  const { mayReview, reviewer, submittedBy, revision } = props.preparation;
  async function continueAs() {
    await previewPerson(reviewer.id);
    user.reload();
    refresh();
  }
  if (!mayReview)
    return (
      <Panel
        title="Independent review"
        text={`${reviewer.displayName} reviews revision ${revision}, prepared by ${submittedBy.displayName}. Nobody approves their own work.`}
      >
        {isFictional && reviewer.id !== user.data?.id && (
          <Button variant="outline" onClick={continueAs}>
            <UserRoundCog data-icon="inline-start" />
            Continue as {reviewer.displayName} (demo)
          </Button>
        )}
      </Panel>
    );
  return (
    <Panel
      title="Your review"
      text={`Prepared by ${submittedBy.displayName}. Open the evidence of each check, then approve revision ${revision} or return it.`}
    >
      <Button variant="outline" onClick={() => step.setDialog("return")}>
        <RotateCcw data-icon="inline-start" />
        Return
      </Button>
      <Button onClick={() => step.setDialog("approve")}>
        <BadgeCheck data-icon="inline-start" />
        Approve
      </Button>
      <StepDialog
        step={step}
        name="approve"
        title={`Approve revision ${revision}`}
      >
        <ApproveForm {...props} step={step} />
      </StepDialog>
      <ReturnDialog {...props} step={step} title="Return to the preparer" />
    </Panel>
  );
}
function ApproveForm({ preparation, step }) {
  const { revision, needsAuthorization } = preparation;
  const [confirmed, setConfirmed] = useState(false);
  return (
    <StepForm
      step={step}
      label="Approve revision"
      icon={BadgeCheck}
      disabled={!confirmed}
      onSave={() =>
        step.run(
          "approve",
          { revision, confirmed },
          `Revision ${revision} approved`,
        )
      }
    >
      <Confirm checked={confirmed} onChange={setConfirmed}>
        I reviewed the evidence and the working file of this revision, and I did
        not prepare it.
      </Confirm>
      <p className="text-xs text-muted-foreground">
        {needsAuthorization
          ? "The customer still has to authorize it. Approval files nothing."
          : "This service has no return to file."}
      </p>
    </StepForm>
  );
}

// Returns work in review, or reopens work that was approved.
const ReturnDialog = ({ title, ...props }) => (
  <StepDialog step={props.step} name="return" title={title}>
    <ReturnForm {...props} />
  </StepDialog>
);
function ReturnForm({ preparation, step }) {
  const [values, setValues] = useState({
    checkKey: null,
    reason: null,
    note: "",
    dueOn: addDays(getToday(), 1),
  });
  const change = (name) => (value) => setValues({ ...values, [name]: value });
  const fields = step.error?.fields ?? {};
  return (
    <StepForm
      step={step}
      label="Return for correction"
      icon={RotateCcw}
      disabled={!values.checkKey || !values.reason}
      onSave={() => step.run("sendBack", values, "Returned for correction")}
    >
      <SelectField
        label="Check to correct"
        placeholder="Choose a check"
        value={values.checkKey}
        onChange={change("checkKey")}
        error={fields.checkKey}
        options={preparation.checks.map(({ key, label }) => ({
          value: key,
          label,
        }))}
      />
      <SelectField
        label="Reason"
        placeholder="Choose a reason"
        value={values.reason}
        onChange={change("reason")}
        error={fields.reason}
        options={toOptions(correctionReasons, checkReasonLabels)}
      />
      <Field label="Due date" error={fields.dueOn}>
        {(control) => (
          <Input
            {...control}
            type="date"
            min={getToday()}
            value={values.dueOn}
            onChange={(event) => change("dueOn")(event.target.value)}
          />
        )}
      </Field>
      <Field label="Note (optional)" error={fields.note}>
        {(control) => (
          <Textarea
            {...control}
            maxLength={300}
            value={values.note}
            onChange={(event) => change("note")(event.target.value)}
          />
        )}
      </Field>
      <p className="text-xs text-muted-foreground">
        Starts revision {preparation.revision + 1}. Earlier decisions stay in
        the activity.
      </p>
    </StepForm>
  );
}

function Authorize(props) {
  const { can } = useStaff();
  const step = useStep(props);
  const { approval, authorization, revision } = props.preparation;
  return (
    <Panel
      title="Customer authorization"
      text={
        authorization
          ? `Requested by ${contactChannelLabels[authorization.channel]}. Record the approval when you have it.`
          : `${approval.by} approved revision ${revision}. The customer must authorize this revision before it can be filed.`
      }
    >
      <Reopen {...props} step={step} />
      {can("cases.prepare") && (
        <>
          <Button variant="outline" onClick={() => step.setDialog("request")}>
            <Send data-icon="inline-start" />
            {authorization ? "Remind" : "Request"}
          </Button>
          <Button onClick={() => step.setDialog("record")}>
            <PenLine data-icon="inline-start" />
            Record approval
          </Button>
          <StepDialog step={step} name="request" title="Request authorization">
            <RequestForm {...props} step={step} />
          </StepDialog>
          <StepDialog
            step={step}
            name="record"
            title="Record the customer’s approval"
          >
            <RecordForm {...props} step={step} />
          </StepDialog>
        </>
      )}
    </Panel>
  );
}
function RequestForm({ customer, step }) {
  const allowed = getRequestChannels(customer);
  const [channel, setChannel] = useState(
    allowed.includes(customer.preferredChannel)
      ? customer.preferredChannel
      : allowed[0],
  );
  if (!channel)
    return (
      <Notice icon={LockKeyhole} tone="blocked">
        {contactBlockLabels[getContactBlock(customer, "email")]}
      </Notice>
    );
  return (
    <StepForm
      step={step}
      label="Log request"
      icon={Send}
      onSave={() =>
        step.run(
          "requestAuthorization",
          { channel },
          "Request logged in the demo. Nothing was sent.",
        )
      }
    >
      <SelectField
        label="Send by"
        hint="Verified, and the customer allows it."
        value={channel}
        onChange={setChannel}
        error={step.error?.fields.channel}
        options={toOptions(allowed, contactChannelLabels)}
      />
      <p className="text-xs text-muted-foreground">
        Demonstration only. The request is logged, and no form is sent. A
        request is not an approval.
      </p>
    </StepForm>
  );
}
function RecordForm({ preparation, customer, step }) {
  const { revision } = preparation;
  const [method, setMethod] = useState(null);
  const [signedOn, setSignedOn] = useState(getToday());
  const [confirmed, setConfirmed] = useState(false);
  return (
    <StepForm
      step={step}
      label="Record approval"
      icon={PenLine}
      disabled={!confirmed || !method}
      onSave={() =>
        step.run(
          "recordAuthorization",
          { revision, method, signedOn, confirmed },
          "Authorization recorded. Ready to file",
        )
      }
    >
      <SelectField
        label="How it was given"
        placeholder="Choose one"
        value={method}
        onChange={setMethod}
        error={step.error?.fields.method}
        options={toOptions(
          authorizationMethods.filter(
            (item) =>
              item !== "portal_approval" ||
              customer.accessMode === "registered",
          ),
          authorizationMethodLabels,
        )}
      />
      <Field label="Date signed" error={step.error?.fields.signedOn}>
        {(control) => (
          <Input
            {...control}
            type="date"
            max={getToday()}
            value={signedOn}
            onChange={(event) => setSignedOn(event.target.value)}
          />
        )}
      </Field>
      <Confirm checked={confirmed} onChange={setConfirmed}>
        I have the approval of {customer.displayName} for revision {revision}.
      </Confirm>
      <p className="text-xs text-muted-foreground">
        Demonstration only. No form is stored, and nothing goes to the CRA.
      </p>
    </StepForm>
  );
}

const Reopen = (props) =>
  useStaff().can("cases.review") && (
    <>
      <Button variant="ghost" onClick={() => props.step.setDialog("return")}>
        <RotateCcw data-icon="inline-start" />
        Reopen
      </Button>
      <ReturnDialog {...props} title="Reopen approved work" />
    </>
  );

function Finished(props) {
  const step = useStep(props);
  const { state, revision } = props.preparation;
  const isReady = state === "ready_to_file";
  return (
    <Panel
      title={isReady ? "Ready to file" : "Approved"}
      text={
        <span className="flex gap-2.5">
          <CircleCheck
            aria-hidden="true"
            className="mt-px size-[18px] shrink-0 text-success"
          />
          {isReady
            ? `Revision ${revision} is reviewed and authorized. No return was submitted to the CRA.`
            : `Revision ${revision} is reviewed. This service has no return to file.`}
        </span>
      }
    >
      <Reopen {...props} step={step} />
    </Panel>
  );
}
