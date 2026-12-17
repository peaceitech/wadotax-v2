"use client";

import { useState } from "react";
import {
  CalendarCheck,
  CircleAlert,
  FileText,
  FolderSearch,
  LockKeyhole,
  NotebookPen,
  Reply,
  RotateCcw,
} from "lucide-react";
import { cn } from "cn";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { Identity } from "@/components/shared/identity";
import { CardSkeleton } from "@/components/shared/loading";
import { Details, Entry, Notice, Section } from "@/components/shared/section";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FileStatus } from "@/features/documents/parts";
import {
  customerHref,
  documentHref,
  engagementHref,
  getBack,
} from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useStaffOptions } from "@/features/tasks/case-choice";
import { getDuePhrase } from "@/features/work-queue/due-date";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { noticeKinds, priorities, ticketDispositions } from "@/lib/constants";
import { formatDate, formatMoment } from "@/lib/dates";
import {
  accessModeLabels,
  channelLabels,
  contactBlockLabels,
  contactChannelLabels,
  getWorkLabel,
  noticeKindLabels,
  priorityLabels,
  replyRouteLabels,
  ticketDispositionLabels,
  ticketEventLabels,
  ticketKindLabels,
  ticketStatusLabels,
  toOptions,
} from "@/lib/labels";
import { engagements, tickets } from "@/services";

const longDate = (date) => formatDate(date, { dateStyle: "long" });

/*
 * One question or request, with or without a service. Replies are for the
 * customer, and notes stay with the team. The server keeps them apart: the
 * customer's own answer never contains a note.
 */
export function TicketPage({ ticketId }) {
  return <Ticket key={ticketId} ticketId={ticketId} />;
}

function Ticket({ ticketId }) {
  const { revision, previousHref } = useStaff();
  const { data, error, reload } = useRequest(
    async (signal) => {
      const ticket = await tickets.get({ id: ticketId }, { signal });
      const work = await engagements.list(
        { customerId: ticket.customer.id, limit: 100 },
        { signal },
      );
      return { ticket, work: work.items };
    },
    `${ticketId} ${revision}`,
    { keepPrevious: true },
  );
  const back = getBack(
    previousHref,
    data
      ? {
          href: customerHref(data.ticket.customer.id, "services"),
          label: "Back to Customer 360",
        }
      : undefined,
  );
  if (error || !data)
    return (
      <>
        <PageHeader
          title="Request"
          detail={
            error ? "This request could not be opened." : "Opening the request"
          }
          back={back}
          start={false}
        />
        {!error ? (
          <CardSkeleton label="Loading request" />
        ) : error.code === "not_found" ? (
          <Card>
            <EmptyState
              icon={FolderSearch}
              title="Request not found"
              description="This address does not match a request."
            />
          </Card>
        ) : (
          <ErrorNotice error={error} onRetry={reload} />
        )}
      </>
    );
  const { ticket, work } = data;
  return (
    <>
      <PageHeader
        title={ticket.subject}
        detail={`${ticket.reference} · ${ticketKindLabels[ticket.kind]}`}
        back={back}
        start={false}
      >
        <span className="flex gap-2">
          {ticket.escalatedAt && <Badge variant="destructive">Escalated</Badge>}
          {ticket.priority === "urgent" && ticket.status === "open" && (
            <Badge variant="warning">Urgent</Badge>
          )}
          <Badge variant={ticket.status === "open" ? "info" : "secondary"}>
            {ticketStatusLabels[ticket.status]}
          </Badge>
        </span>
      </PageHeader>
      <div className="grid items-start gap-4 min-[1080px]:grid-cols-[minmax(0,1.5fr)_minmax(330px,1fr)] min-[1080px]:gap-[18px]">
        <div className="min-w-0 space-y-4">
          {ticket.kind === "cra_letter" && <NoticeReview ticket={ticket} />}
          <Thread ticket={ticket} />
        </div>
        <div className="min-w-0 space-y-4">
          <Facts ticket={ticket} />
          {ticket.status === "open" && (
            <Handling key={ticket.version} ticket={ticket} work={work} />
          )}
          <Ending ticket={ticket} />
        </div>
      </div>
    </>
  );
}

// Runs one change with the version on screen, or the newer one that the last
// save here returned before the page caught up.
function useChange(ticket) {
  const { id } = ticket;
  const [savedVersion, setSavedVersion] = useState(0);
  const version = Math.max(ticket.version, savedVersion);
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  return {
    saving,
    error,
    run: async (operation, values, message) => {
      const saved = await save((options) =>
        tickets[operation]({ id, version, ...values }, options),
      );
      if (!saved) return false;
      setSavedVersion(saved.version);
      refresh();
      notify(message);
      return true;
    },
  };
}

/* The notice and its deadline */

function NoticeReview({ ticket }) {
  const [open, setOpen] = useState(false);
  const { notice, needsReview, mayReviewNotice, status } = ticket;
  return (
    <Section
      title="CRA notice"
      className="pb-5"
      action={
        <Badge variant={notice.reviewedAt ? "success" : "warning"}>
          {notice.reviewedAt ? "Deadline checked" : "Deadline not checked"}
        </Badge>
      }
    >
      <Details
        className="divide-y border-t"
        items={[
          ["Type", noticeKindLabels[notice.kind]],
          [
            "Date from the customer",
            notice.customerDate ? longDate(notice.customerDate) : "Not given",
          ],
          notice.period && ["Tax year or period", notice.period],
          notice.reviewedAt && [
            "Deadline, checked by staff",
            longDate(notice.deadline),
          ],
          notice.reviewedAt && [
            "Checked by",
            `${notice.reviewedBy}, ${formatMoment(notice.reviewedAt)}`,
          ],
        ]}
      />
      {needsReview && (
        <Notice icon={CircleAlert} tone="blocked" className="mt-3">
          Read the notice and set the deadline. Until then the request cannot be
          closed.
        </Notice>
      )}
      {status === "open" && mayReviewNotice && (
        <div className="mt-4 flex justify-end">
          <Button
            variant={needsReview ? "default" : "outline"}
            onClick={() => setOpen(true)}
          >
            <CalendarCheck data-icon="inline-start" />
            {needsReview ? "Check deadline" : "Correct deadline"}
          </Button>
        </div>
      )}
      <FormDialog
        open={open}
        title="Check the deadline"
        onClose={() => setOpen(false)}
      >
        {open && <ReviewForm ticket={ticket} onClose={() => setOpen(false)} />}
      </FormDialog>
    </Section>
  );
}
function ReviewForm({ ticket, onClose }) {
  const { saving, error, run } = useChange(ticket);
  const { notice } = ticket;
  const [values, setValues] = useState({
    noticeKind: notice.kind,
    period: notice.period ?? "",
    // Empty on purpose. The customer's date is not the deadline.
    deadline: notice.deadline ?? "",
    confirmed: false,
  });
  const set = (key) => (value) => setValues({ ...values, [key]: value });
  const fields = error?.fields ?? {};
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await run("reviewNotice", values, "Deadline checked")) onClose();
      }}
    >
      <SelectField
        label="Type of notice"
        value={values.noticeKind}
        onChange={set("noticeKind")}
        options={toOptions(noticeKinds, noticeKindLabels)}
      />
      <div className="grid gap-4 min-[480px]:grid-cols-2">
        <Field label="Tax year or period" error={fields.period}>
          {(control) => (
            <Input
              {...control}
              maxLength={40}
              autoComplete="off"
              value={values.period}
              onChange={(event) => set("period")(event.target.value)}
            />
          )}
        </Field>
        <Field
          label="Deadline on the notice"
          hint={
            notice.customerDate &&
            `The customer said ${longDate(notice.customerDate)}.`
          }
          error={fields.deadline}
        >
          {(control) => (
            <Input
              {...control}
              type="date"
              value={values.deadline}
              onChange={(event) => set("deadline")(event.target.value)}
            />
          )}
        </Field>
      </div>
      <Label className="min-h-11 items-start gap-3 py-1.5 text-[13px] leading-relaxed font-normal">
        <Checkbox
          checked={values.confirmed}
          onCheckedChange={set("confirmed")}
          className="mt-0.5"
        />
        <span>I read the notice itself and compared this date with it.</span>
      </Label>
      {error && !Object.keys(fields).length && <ErrorNotice error={error} />}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          type="submit"
          loading={saving}
          disabled={!values.confirmed || !values.deadline}
        >
          Save deadline
        </Button>
      </div>
    </form>
  );
}

/* The conversation */

function Thread({ ticket }) {
  const { entries, customer, status } = ticket;
  return (
    <Section title="Conversation" className="pb-5">
      <ol aria-label="Conversation" className="space-y-3 border-t pt-4">
        {entries.map((entry) =>
          entry.kind === "event" ? (
            <li
              key={entry.id}
              className="text-center text-xs leading-relaxed text-muted-foreground"
            >
              {ticketEventLabels[entry.event](entry.detail)} ·{" "}
              {entry.actorName ?? "Customer"} · {formatMoment(entry.at)}
            </li>
          ) : (
            <li
              key={entry.id}
              className={cn(
                "max-w-[88%] rounded-xl p-3.5",
                entry.kind === "message" && "bg-soft",
                entry.kind === "reply" && "ml-auto bg-info-surface",
                entry.kind === "note" &&
                  "ml-auto border border-dashed border-warning bg-warning-surface",
              )}
            >
              <p className="text-xs font-medium text-muted-foreground">
                {entry.kind === "message"
                  ? customer.displayName
                  : entry.kind === "note"
                    ? `Staff only · ${entry.actorName}`
                    : `${entry.actorName} · Reply ${replyRouteLabels[entry.detail]} · Demo, not sent`}{" "}
                · {formatMoment(entry.at)}
              </p>
              <p className="mt-1 leading-relaxed whitespace-pre-wrap wrap-anywhere">
                {entry.body}
              </p>
            </li>
          ),
        )}
      </ol>
      {status === "open" && <Composer ticket={ticket} />}
    </Section>
  );
}

// Keeps unsaved words and their kind when the conversation changes, so that a
// private note never ends up in the reply.
function Composer({ ticket }) {
  const { can } = useStaff();
  const { saving, error, run } = useChange(ticket);
  const mayReply = can("tickets.manage") && can("customers.contact");
  const mayNote = can("notes.create");
  const usual = mayReply ? "reply" : "note";
  const [kind, setKind] = useState(usual);
  const [body, setBody] = useState("");
  const { route, block } = ticket.reply;
  if (!mayReply && !mayNote) return null;
  const isReply = kind === "reply";
  return (
    <form
      noValidate
      className="mt-5 space-y-3 border-t pt-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const saved = await run(
          isReply ? "reply" : "addNote",
          { body },
          isReply ? "Reply recorded. Nothing was sent." : "Note added",
        );
        if (!saved) return;
        setBody("");
        setKind(usual);
      }}
    >
      {mayReply && mayNote && (
        <SegmentedControl
          label="Write"
          value={kind}
          onChange={setKind}
          options={[
            { value: "reply", label: "Reply to customer" },
            { value: "note", label: "Internal note" },
          ]}
        />
      )}
      {isReply && !route ? (
        <Notice icon={LockKeyhole} tone="blocked">
          {contactBlockLabels[block]} Internal notes stay available.
        </Notice>
      ) : (
        <>
          <Field
            label={isReply ? "Reply to customer" : "Internal note"}
            hint={
              isReply
                ? `The customer reads this ${replyRouteLabels[route]}.`
                : "Only staff can read this."
            }
            error={error?.fields.body}
          >
            {(control) => (
              <Textarea
                {...control}
                rows={3}
                maxLength={1000}
                value={body}
                onChange={(event) => setBody(event.target.value)}
              />
            )}
          </Field>
          {error && !error.fields.body && <ErrorNotice error={error} />}
          <div className="flex justify-end">
            <Button type="submit" loading={saving} disabled={!body.trim()}>
              {isReply ? (
                <Reply data-icon="inline-start" />
              ) : (
                <NotebookPen data-icon="inline-start" />
              )}
              {isReply ? "Record reply" : "Add note"}
            </Button>
          </div>
        </>
      )}
    </form>
  );
}

/* Beside the conversation */

function Facts({ ticket }) {
  const { can } = useStaff();
  const { customer, source, attachments, engagement, dueOn } = ticket;
  return (
    <Section title="Details">
      <div className="border-t py-3.5">
        <Identity
          name={customer.displayName}
          reference={`${customer.reference} · ${accessModeLabels[customer.accessMode]}`}
          href={customerHref(customer.id)}
        />
      </div>
      <Details
        className="divide-y border-t"
        items={[
          ["Arrived by", channelLabels[ticket.channel]],
          source && [
            "Source message",
            `${contactChannelLabels[source.kind]}, ${formatMoment(source.occurredAt)}`,
          ],
          ["Recorded", formatMoment(ticket.createdAt)],
          ["Owner", ticket.ownerName ?? "The team"],
          ticket.status === "open" &&
            dueOn && ["Next step due", getDuePhrase(dueOn)],
          ticket.disposition && [
            "Outcome",
            ticketDispositionLabels[ticket.disposition],
          ],
        ]}
      />
      <ul>
        {engagement && (
          <Entry
            icon={FileText}
            title={getWorkLabel(engagement)}
            detail={engagement.reference}
            href={engagementHref(engagement.id)}
          />
        )}
        {attachments.map((file) => (
          <Entry
            key={file.id}
            icon={FileText}
            title={file.fileName}
            detail={file.reference}
            end={<FileStatus status={file.status} />}
            href={can("documents.review") ? documentHref(file.id) : undefined}
          />
        ))}
      </ul>
    </Section>
  );
}

function Handling({ ticket, work }) {
  const { can, user } = useStaff();
  const staff = useStaffOptions();
  const { saving, error, run } = useChange(ticket);
  const [values, setValues] = useState({
    assignedTo: ticket.assignedTo ?? user.data?.id,
    priority: ticket.priority,
    engagementId: ticket.engagementId,
    escalated: Boolean(ticket.escalatedAt),
  });
  const set = (key) => (value) => setValues({ ...values, [key]: value });
  if (!can("tickets.manage")) return null;
  // A completed case that was linked earlier stays in the list.
  const cases = [
    ...work,
    ...(ticket.engagement && !work.some(({ id }) => id === ticket.engagement.id)
      ? [ticket.engagement]
      : []),
  ];
  return (
    <Section title="Handling" className="pb-5">
      <form
        noValidate
        className="space-y-4 border-t pt-4"
        onSubmit={(event) => {
          event.preventDefault();
          run("update", values, "Request updated");
        }}
      >
        <div className="grid gap-4 min-[480px]:grid-cols-2">
          <SelectField
            label="Owner"
            placeholder="Choose a person"
            value={staff.length ? values.assignedTo : null}
            onChange={set("assignedTo")}
            options={staff}
            error={error?.fields.assignedTo}
          />
          <SelectField
            label="Priority"
            value={values.priority}
            onChange={set("priority")}
            options={toOptions(priorities, priorityLabels)}
          />
        </div>
        <SelectField
          label="Service"
          value={values.engagementId ?? "none"}
          onChange={(value) =>
            set("engagementId")(value === "none" ? null : value)
          }
          options={[
            { value: "none", label: "No service" },
            ...cases.map((item) => ({
              value: item.id,
              label: `${getWorkLabel(item)} · ${item.reference}`,
            })),
          ]}
        />
        <Label className="min-h-11 text-[13px] leading-snug font-normal">
          <Checkbox
            checked={values.escalated}
            onCheckedChange={set("escalated")}
          />
          Escalate to a manager
        </Label>
        {error && !error.fields.assignedTo && <ErrorNotice error={error} />}
        <div className="flex justify-end">
          <Button type="submit" variant="outline" loading={saving}>
            Save
          </Button>
        </div>
      </form>
    </Section>
  );
}

function Ending({ ticket }) {
  const { can } = useStaff();
  const { saving, error, run } = useChange(ticket);
  const [disposition, setDisposition] = useState(null);
  if (!can("tickets.manage")) return null;
  if (ticket.status === "closed")
    return (
      <div className="space-y-3">
        {error && <ErrorNotice error={error} />}
        <Button
          variant="outline"
          className="w-full"
          loading={saving}
          onClick={() => run("reopen", {}, "Request reopened")}
        >
          <RotateCcw data-icon="inline-start" />
          Reopen request
        </Button>
      </div>
    );
  return (
    <Section title="Close" className="pb-5">
      <form
        noValidate
        className="space-y-4 border-t pt-4"
        onSubmit={(event) => {
          event.preventDefault();
          run("close", { disposition }, "Request closed");
        }}
      >
        <SelectField
          label="Outcome"
          placeholder="Choose how it ended"
          value={disposition}
          onChange={setDisposition}
          options={toOptions(ticketDispositions, ticketDispositionLabels)}
          hint={
            ticket.needsReview
              ? "Check the deadline of the notice first."
              : undefined
          }
          error={error?.fields.disposition}
        />
        {error && !error.fields.disposition && <ErrorNotice error={error} />}
        <div className="flex justify-end">
          <Button
            type="submit"
            variant="outline"
            loading={saving}
            disabled={!disposition || ticket.needsReview}
          >
            Close request
          </Button>
        </div>
      </form>
    </Section>
  );
}
