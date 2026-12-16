"use client";

import { useLayoutEffect, useRef } from "react";
import { LockKeyhole, Mail, Send } from "lucide-react";
import { cn } from "cn";
import { ErrorNotice } from "@/components/shared/error-notice";
import {
  Entry,
  EntryNote,
  Loaded,
  Notice,
  Section,
  SectionAction,
} from "@/components/shared/section";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { contactChannels, messageChannels } from "@/lib/constants";
import { formatMoment } from "@/lib/dates";
import {
  contactBlockLabels,
  contactChannelLabels,
  toOptions,
} from "@/lib/labels";
import { getContactBlock } from "@/lib/workflow/contact";
import { activity, communications } from "@/services";
import { describeActivity } from "./activity-text";
import { RelatedWork, useRelatedWork } from "./related-work";
import styles from "./customer.module.css";

const kinds = [...contactChannels, "file_request"];

// WhatsApp and SMS as one conversation, with other contact listed below.
export function Messages({
  customer,
  openWork,
  channel,
  onChannel,
  drafts,
  onDraft,
  act,
}) {
  const { revision, can } = useStaff();
  const request = useRequest(
    (signal) =>
      activity.list({ customerId: customer.id, kinds, limit: 100 }, { signal }),
    `${customer.id} ${revision}`,
    { keepPrevious: true },
  );
  const name = contactChannelLabels[channel];
  const block = getContactBlock(customer, channel);
  return (
    <>
      <Section
        title="Messages"
        className="overflow-hidden"
        action={
          <SegmentedControl
            label="Channel"
            value={channel}
            onChange={onChannel}
            options={toOptions(messageChannels, contactChannelLabels)}
          />
        }
      >
        <Loaded request={request} label="Loading messages">
          {({ items }) => (
            <Thread
              key={channel}
              name={name}
              customer={customer}
              items={items.filter((item) => item.kind === channel).toReversed()}
            />
          )}
        </Loaded>
        {!can("customers.contact") ? (
          <Notice icon={LockKeyhole} tone="blocked" className="my-3.5">
            Your role can read messages but not write them.
          </Notice>
        ) : block ? (
          <Notice icon={LockKeyhole} tone="blocked" className="my-3.5">
            {contactBlockLabels[block]}
          </Notice>
        ) : (
          <Composer
            key={channel}
            customer={customer}
            openWork={openWork}
            channel={channel}
            text={drafts[channel] ?? ""}
            onText={onDraft}
          />
        )}
      </Section>
      <Section
        title="Other contact"
        action={
          can("customers.contact") && (
            <SectionAction onClick={() => act("email")}>
              <Mail data-icon="inline-start" />
              Write an email
            </SectionAction>
          )
        }
      >
        <Loaded request={request} label="Loading contact history">
          {({ items }) => {
            const others = items.filter(
              ({ kind }) => !messageChannels.includes(kind),
            );
            return others.length ? (
              <ul>
                {others.map((item) => {
                  const { icon, title, body } = describeActivity(item);
                  return (
                    <Entry
                      key={item.id}
                      icon={icon}
                      title={title}
                      detail={body}
                      end={
                        <span className="text-muted-foreground">
                          {formatMoment(item.occurredAt)}
                        </span>
                      }
                    />
                  );
                })}
              </ul>
            ) : (
              <EntryNote>No calls, emails or file requests logged.</EntryNote>
            );
          }}
        </Loaded>
      </Section>
    </>
  );
}

function Thread({ name, customer, items }) {
  const box = useRef(null);
  useLayoutEffect(() => {
    box.current.scrollTop = box.current.scrollHeight;
  }, [items.length]);
  return (
    <div
      ref={box}
      role="log"
      aria-label={`${name} conversation`}
      tabIndex={0}
      className={styles.thread}
    >
      {items.map((item) => (
        <div
          key={item.id}
          className={cn(
            styles.bubble,
            item.direction === "outbound" && styles.outbound,
          )}
        >
          <small>
            {item.direction === "outbound"
              ? `${item.actorName ?? "Staff"} · Demo, not sent`
              : customer.displayName}{" "}
            · {formatMoment(item.occurredAt)}
          </small>
          {item.body}
        </div>
      ))}
      {!items.length && (
        <p className="text-xs text-muted-foreground">
          No {name} history for this customer.
        </p>
      )}
    </div>
  );
}

function Composer({ customer, openWork, channel, text, onText }) {
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const related = useRelatedWork(openWork);
  const name = contactChannelLabels[channel];

  async function submit(event) {
    event.preventDefault();
    const { engagementId } = related;
    const saved = await save((options) =>
      communications.create(
        { customerId: customer.id, engagementId, channel, body: text },
        options,
      ),
    );
    if (!saved) return;
    onText("");
    refresh();
    notify("Logged in the demo. Nothing was sent.");
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3 py-3.5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-xs leading-relaxed text-muted-foreground">
          To {customer.displayName}
          <span className="block text-[13px] text-foreground">
            {customer.phone}
          </span>
          Verified · Agreed to {name}
        </p>
        <RelatedWork {...related} className="w-full min-[571px]:w-60" />
      </div>
      <Textarea
        aria-label={`${name} message`}
        aria-invalid={Boolean(error?.fields.body) || undefined}
        placeholder={`Write a ${name} message…`}
        maxLength={550}
        readOnly={saving}
        value={text}
        onChange={(event) => onText(event.target.value)}
      />
      {error && <ErrorNotice error={error} />}
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          Preview only. Nothing is sent.
        </p>
        <Button type="submit" loading={saving} disabled={!text.trim()}>
          <Send data-icon="inline-start" />
          Log message
        </Button>
      </div>
    </form>
  );
}
