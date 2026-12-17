"use client";

import { useState } from "react";
import {
  CalendarDays,
  MessageCircleQuestionMark,
  Paperclip,
  Plus,
  Send,
} from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { CardSkeleton } from "@/components/shared/loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { noticeKinds, ticketKinds } from "@/lib/constants";
import { formatDate, formatMoment } from "@/lib/dates";
import {
  noticeKindLabels,
  ticketKindLabels,
  ticketProgressLabels,
  toOptions,
} from "@/lib/labels";
import { access } from "@/services/customer";
import { describeService } from "./parts";
import { Empty, Line } from "./portal-parts";
import styles from "./customer-access.module.css";

const tones = { waiting: "info", answered: "success", closed: "secondary" };
const Progress = ({ progress }) => (
  <Badge variant={tones[progress]}>{ticketProgressLabels[progress]}</Badge>
);

// Every question of this customer, the newest first.
export function Questions({ home, hrefOf, onOpen }) {
  return (
    <section aria-label="Questions" className={styles.panel}>
      <div className={styles.head}>
        <h2>Your questions</h2>
        <Button onClick={() => onOpen({ kind: "question" })}>
          <Plus data-icon="inline-start" />
          New question
        </Button>
      </div>
      {home.tickets.length ? (
        <ul>
          {home.tickets.map((item) => (
            <Line
              key={item.id}
              icon={MessageCircleQuestionMark}
              title={item.subject}
              detail={[
                ticketKindLabels[item.kind],
                item.updatedAt && formatMoment(item.updatedAt),
              ]
                .filter(Boolean)
                .join(" · ")}
              end={<Progress progress={item.progress} />}
              href={hrefOf("questions", item.id)}
            />
          ))}
        </ul>
      ) : (
        <Empty icon={MessageCircleQuestionMark} title="No questions yet">
          Ask us anything, or send a letter you received from the CRA.
        </Empty>
      )}
    </section>
  );
}

// One conversation. The server leaves out everything that is for the team.
export function Question({ id }) {
  const { data, error, reload } = useRequest(
    (signal) => access.getTicket({ id }, { signal }),
    id,
    { keepPrevious: true },
  );
  if (error)
    return error.code === "not_found" ? (
      <section className={styles.panel}>
        <Empty icon={MessageCircleQuestionMark} title="Question not found">
          This address does not match one of your questions.
        </Empty>
      </section>
    ) : (
      <ErrorNotice error={error} onRetry={reload} />
    );
  if (!data) return <CardSkeleton label="Loading your question" />;
  const { customerDate, deadline, attachments, entries, progress } = data;
  return (
    <section aria-labelledby="question" className={styles.panel}>
      <div className={styles.thread}>
        <div className={styles.cardTitle}>
          <h1 id="question">{data.subject}</h1>
          <Progress progress={progress} />
        </div>
        <p className={styles.quiet}>
          {data.reference} · {ticketKindLabels[data.kind]}
        </p>
        {data.kind === "cra_letter" && (
          <p className={styles.date}>
            <CalendarDays aria-hidden="true" />
            <span>
              {deadline ? (
                <>
                  Reply date checked by our team:{" "}
                  <b>{formatDate(deadline, { dateStyle: "long" })}</b>
                </>
              ) : (
                <>
                  {customerDate &&
                    `You told us: ${formatDate(customerDate, { dateStyle: "long" })}. `}
                  Our team still has to check the reply date.
                </>
              )}
            </span>
          </p>
        )}
        {attachments.map((name) => (
          <p key={name} className={styles.date}>
            <Paperclip aria-hidden="true" />
            {name}
          </p>
        ))}
      </div>
      <ol aria-label="Messages" className={styles.messages}>
        {entries.map((entry) => (
          <li key={entry.id} data-from={entry.from}>
            <small>
              {entry.from === "team" ? "WadoTax" : "You"} ·{" "}
              {formatMoment(entry.at)}
            </small>
            <p>{entry.body}</p>
          </li>
        ))}
      </ol>
      {progress === "closed" ? (
        <p className={styles.ended}>
          This question is closed. Ask a new one if you need more help.
        </p>
      ) : (
        <Reply key={entries.length} id={id} onSent={reload} />
      )}
    </section>
  );
}

function Reply({ id, onSent }) {
  const { saving, error, save } = useSave();
  const [body, setBody] = useState("");
  async function submit(event) {
    event.preventDefault();
    const saved = await save((options) =>
      access.replyToTicket({ id, body }, options),
    );
    if (saved) onSent();
  }
  return (
    <form onSubmit={submit} noValidate className={styles.reply}>
      <Field label="Your message" error={error?.fields.body}>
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
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Never write your SIN here.
        </p>
        <Button type="submit" loading={saving} disabled={!body.trim()}>
          <Send data-icon="inline-start" />
          Send
        </Button>
      </div>
    </form>
  );
}

// In a dialog. A letter from the CRA needs two more facts.
export function AskForm({ home, onAsked, onClose }) {
  const { saving, error, save } = useSave();
  const [values, setValues] = useState({
    kind: "question",
    subject: "",
    body: "",
    engagementId: "",
    noticeKind: "",
    customerDate: "",
    attach: false,
  });
  const set = (key) => (value) => setValues({ ...values, [key]: value });
  const fields = error?.fields ?? {};
  const letter = values.kind === "cra_letter";
  async function submit(event) {
    event.preventDefault();
    const { engagementId, noticeKind, customerDate, attach, ...rest } = values;
    const made = await save((options) =>
      access.createTicket(
        {
          ...rest,
          engagementId: engagementId || null,
          ...(letter && {
            noticeKind: noticeKind || "other",
            customerDate: customerDate || null,
            attach,
          }),
        },
        options,
      ),
    );
    if (made) onAsked(made);
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <SelectField
        label="What is it about?"
        value={values.kind}
        onChange={set("kind")}
        options={toOptions(ticketKinds, ticketKindLabels)}
      />
      <Field label="Subject" error={fields.subject}>
        {(control) => (
          <Input
            {...control}
            maxLength={80}
            autoComplete="off"
            value={values.subject}
            onChange={(event) => set("subject")(event.target.value)}
          />
        )}
      </Field>
      <Field
        label="Your question"
        hint="Never write your SIN here."
        error={fields.body}
      >
        {(control) => (
          <Textarea
            {...control}
            rows={4}
            maxLength={1000}
            value={values.body}
            onChange={(event) => set("body")(event.target.value)}
          />
        )}
      </Field>
      {letter && (
        <>
          <SelectField
            label="Type of letter"
            placeholder="Choose, if you know"
            value={values.noticeKind}
            onChange={set("noticeKind")}
            options={toOptions(noticeKinds, noticeKindLabels)}
          />
          <Field
            label="Reply date on the letter"
            hint="Our team checks this date before we rely on it."
            error={fields.customerDate}
          >
            {(control) => (
              <Input
                {...control}
                type="date"
                value={values.customerDate}
                onChange={(event) => set("customerDate")(event.target.value)}
              />
            )}
          </Field>
          <Label className="min-h-11 text-[13px] leading-snug font-normal">
            <Checkbox checked={values.attach} onCheckedChange={set("attach")} />
            Attach a sample copy. No file leaves your device.
          </Label>
        </>
      )}
      {home.services.length > 0 && (
        <SelectField
          label="Service (optional)"
          value={values.engagementId || "none"}
          onChange={(value) =>
            set("engagementId")(value === "none" ? "" : value)
          }
          options={[
            { value: "none", label: "Not about one service" },
            ...home.services.map((item) => ({
              value: item.id,
              label: describeService(item),
            })),
          ]}
        />
      )}
      {error && !Object.keys(fields).length && <ErrorNotice error={error} />}
      <div className="flex justify-end gap-3 border-t pt-4">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          <Send data-icon="inline-start" />
          Send question
        </Button>
      </div>
    </form>
  );
}
