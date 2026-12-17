"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CalendarPlus,
  ChevronLeft,
  FileInput,
  FileText,
  Link2,
  ListPlus,
  LockKeyhole,
  Mail,
  MessageCircle,
  MessageCircleQuestion,
  MessageSquareText,
  MessagesSquare,
  MonitorSmartphone,
  NotebookPen,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Identity } from "@/components/shared/identity";
import { CardSkeleton } from "@/components/shared/loading";
import { SearchInput } from "@/components/shared/search-input";
import { Notice } from "@/components/shared/section";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { describeActivity } from "@/features/customer-360/activity-text";
import {
  customerHref,
  engagementHref,
  inboxHref,
  portalPreviewHref,
} from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useDebounced } from "@/hooks/use-debounced";
import { useListState } from "@/hooks/use-list-state";
import { useRequest } from "@/hooks/use-request";
import { contactChannels } from "@/lib/constants";
import { formatMoment, getLocalTime } from "@/lib/dates";
import {
  accessModeLabels,
  contactBlockLabels,
  contactChannelLabels,
  getWorkLabel,
  languageLabels,
} from "@/lib/labels";
import { activity, conversations } from "@/services";
import { useDraft } from "./drafts";
import { MessageForm } from "./message-form";
import styles from "./inbox.module.css";

const GENERAL = "general";
const THREAD = 100;
const tabs = ["whatsapp", "email", "sms", "phone", "note"];
const icons = {
  whatsapp: MessageCircle,
  email: Mail,
  sms: MessageSquareText,
  phone: Phone,
  note: NotebookPen,
};

// "10:42" for today, and the date for anything older.
function formatWhen(timestamp) {
  const day = formatMoment(timestamp);
  return day === "Today" ? getLocalTime(new Date(timestamp)) : day;
}

/*
 * The team's shared inbox. The address names the open customer and case by
 * their IDs, so that coming back from a task or the case shows the same one.
 */
export function InboxPage() {
  const { revision } = useStaff();
  const params = useSearchParams();
  const [{ search, unread }, change] = useListState("inbox", {
    search: "",
    unread: false,
  });
  const term = useDebounced(search.trim());
  const list = useRequest(
    (signal) =>
      conversations.list({ search: term, unread, limit: 100 }, { signal }),
    `${term} ${unread} ${revision}`,
    { keepPrevious: true },
  );
  const asked = params.get("customer");
  // Without a choice, wide screens show the newest conversation. Nobody chose
  // to read it, so it does not count as read.
  const customerId = asked ?? list.data?.items[0]?.customer.id;
  const { data } = list;
  return (
    <>
      <PageHeader
        title="Inbox"
        detail="Customer conversations, calls and internal notes."
        back={null}
        start={false}
      />
      <div className={styles.inbox} data-open={Boolean(asked)}>
        <section aria-label="Conversations" className={styles.roster}>
          <div className="space-y-3 border-b p-4">
            <SearchInput
              label="Search conversations"
              placeholder="Find customer or case"
              value={search}
              onChange={(event) => change({ search: event.target.value })}
            />
            <SegmentedControl
              label="Show"
              value={unread ? "unread" : "all"}
              onChange={(value) => change({ unread: value === "unread" })}
              options={[
                { value: "all", label: `All ${data?.counts.all ?? ""}` },
                {
                  value: "unread",
                  label: `Unread ${data?.counts.unread ?? ""}`,
                },
              ]}
            />
          </div>
          {list.error ? (
            <ErrorNotice
              error={list.error}
              onRetry={list.reload}
              className="m-4 w-auto"
            />
          ) : !data ? (
            <CardSkeleton label="Loading conversations" />
          ) : data.items.length ? (
            <ul>
              {data.items.map((item) => (
                <li key={item.customer.id}>
                  <Conversation
                    item={item}
                    current={item.customer.id === customerId}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              icon={MessagesSquare}
              title="No conversations found"
              description={
                unread
                  ? "Everything has been read."
                  : "Check the spelling, or try a customer or case ID."
              }
            />
          )}
        </section>
        {customerId && (
          <Thread
            key={customerId}
            customerId={customerId}
            asked={Boolean(asked)}
            wanted={params.get("case")}
          />
        )}
      </div>
    </>
  );
}

function Conversation({ item, current }) {
  const { customer, latest, unread } = item;
  const Icon = icons[latest.kind];
  return (
    <Link
      href={inboxHref(customer.id)}
      replace
      scroll={false}
      aria-current={current ? "true" : undefined}
      className={styles.person}
    >
      <Identity
        name={customer.displayName}
        reference={
          <span className={styles.snippet}>
            <Icon aria-hidden="true" />
            <span>
              {latest.kind === "note" && "Staff note: "}
              {latest.direction === "outbound" && "You: "}
              {latest.body}
            </span>
          </span>
        }
      />
      <span className={styles.when}>
        {formatWhen(latest.occurredAt)}
        {unread > 0 && <b aria-label={`${unread} unread`}>{unread}</b>}
      </span>
    </Link>
  );
}

// The key is the customer, so nothing of one shows while another loads.
function Thread({ customerId, asked, wanted }) {
  const { revision, can, refresh, openPanel } = useStaff();
  const request = useRequest(
    async (signal) => {
      const [conversation, history] = await Promise.all([
        conversations.get({ customerId }, { signal }),
        activity.list({ customerId, limit: THREAD }, { signal }),
      ]);
      return { conversation, history };
    },
    `${customerId} ${revision}`,
    { keepPrevious: true },
  );
  const { data, error, reload } = request;

  // Opening a conversation reads it for the whole team, up to its newest
  // message here.
  const received = data?.history.items.find(
    ({ direction }) => direction === "inbound",
  );
  const newest = received?.id;
  const unread = data?.conversation.unread ?? 0;
  const mayRead = asked && can("customers.contact");
  useEffect(() => {
    if (!mayRead || !unread || !newest) return;
    conversations
      .markRead({ customerId, activityId: newest })
      .then(refresh, () => {}); // It stays unread, and opening it tries again.
  }, [mayRead, unread, newest, customerId, refresh]);

  if (error || !data)
    return (
      <section aria-label="Conversation" className={styles.thread}>
        <div className="p-4">
          <ToList />
          {error ? (
            <ErrorNotice error={error} onRetry={reload} className="mt-3" />
          ) : (
            <CardSkeleton label="Loading conversation" />
          )}
        </div>
      </section>
    );

  const { conversation, history } = data;
  const { customer, work, channels } = conversation;
  const item = work.find(({ id }) => id === wanted) ?? work[0] ?? null;
  const chosen = wanted === GENERAL ? null : item;
  const context = {
    customer,
    openWork: work,
    engagementId: chosen?.id ?? null,
  };
  return (
    <section aria-label="Conversation" className={styles.thread}>
      <div className={styles.topic}>
        <ToList />
        <Identity
          name={customer.displayName}
          href={customerHref(customer.id)}
          reference={[
            customer.reference,
            languageLabels[customer.preferredLanguage],
            accessModeLabels[customer.accessMode],
          ].join(" · ")}
        />
        <div className={styles.tools}>
          {portalPreviewHref && customer.accessMode === "registered" && (
            <ButtonLink
              size="sm"
              variant="outline"
              href={portalPreviewHref(customer.id)}
            >
              <MonitorSmartphone data-icon="inline-start" />
              Customer view
            </ButtonLink>
          )}
          {can("follow_ups.manage") && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => openPanel({ kind: "task", ...context })}
            >
              <ListPlus data-icon="inline-start" />
              New task
            </Button>
          )}
          {can("tickets.manage") && (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                openPanel({ kind: "ticket", ...context, source: received })
              }
            >
              <MessageCircleQuestion data-icon="inline-start" />
              New request
            </Button>
          )}
          {can("appointments.manage") && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => openPanel({ kind: "appointment", ...context })}
            >
              <CalendarPlus data-icon="inline-start" />
              Book appointment
            </Button>
          )}
        </div>
      </div>
      <Context
        customerId={customerId}
        work={work}
        chosen={chosen}
        missing={chosen?.missing ?? []}
      />
      <Messages
        customer={customer}
        items={history.items.toReversed()}
        more={history.nextCursor !== null}
      />
      <Composer
        customer={customer}
        channels={channels}
        engagementId={context.engagementId}
      />
      <div className={styles.foot}>
        <Link href={customerHref(customer.id)}>
          <UserRound aria-hidden="true" />
          {conversation.openTasks} open{" "}
          {conversation.openTasks === 1 ? "task" : "tasks"} ·{" "}
          {conversation.appointments}{" "}
          {conversation.appointments === 1 ? "appointment" : "appointments"}
        </Link>
        {chosen && can("documents.receive") && (
          <button
            type="button"
            onClick={() =>
              openPanel({ kind: "receive-document", engagementId: chosen.id })
            }
          >
            <FileInput aria-hidden="true" />
            Record a file
          </button>
        )}
        {chosen && can("guest_links.manage") && (
          <button
            type="button"
            onClick={() =>
              openPanel({ kind: "guest-link", engagementId: chosen.id })
            }
          >
            <Link2 aria-hidden="true" />
            Guest link
          </button>
        )}
      </div>
    </section>
  );
}

const ToList = () => (
  <ButtonLink
    size="icon-sm"
    variant="ghost"
    aria-label="Back to conversations"
    href={inboxHref()}
    replace
    className={styles.toList}
  >
    <ChevronLeft />
  </ButtonLink>
);

// The case that new messages, notes, tasks and bookings belong to.
function Context({ customerId, work, chosen, missing }) {
  const options = [
    ...work.map((item) => ({
      value: item.id,
      label: `${getWorkLabel(item)} · ${item.reference}`,
    })),
    { value: GENERAL, label: "General, no service" },
  ];
  return (
    <div className={styles.context}>
      <Select
        items={options}
        value={chosen?.id ?? GENERAL}
        onValueChange={(value) =>
          window.history.replaceState(null, "", inboxHref(customerId, value))
        }
      >
        <SelectTrigger
          size="sm"
          aria-label="Case"
          className="min-w-0 max-w-full"
        >
          <FileText aria-hidden="true" className="text-info" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map(({ value, label }) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {chosen && (
        <Link href={engagementHref(chosen.id)} className={styles.caseLink}>
          Open case
        </Link>
      )}
      {missing.length > 0 && (
        <Badge
          variant="warning"
          dot
          className="max-w-full"
          title={missing.join(", ")}
        >
          <span className="truncate">
            Missing · {missing[0]}
            {missing.length > 1 && ` +${missing.length - 1}`}
          </span>
        </Badge>
      )}
    </div>
  );
}

const isMessage = ({ kind }) => contactChannels.includes(kind);

function Messages({ customer, items, more }) {
  const box = useRef(null);
  useLayoutEffect(() => {
    box.current.scrollTop = box.current.scrollHeight;
  }, [items.length]);
  return (
    <div
      ref={box}
      role="log"
      aria-label={`Conversation with ${customer.displayName}`}
      tabIndex={0}
      className={styles.log}
    >
      {more && (
        <p className={styles.event}>
          Only the latest {THREAD} entries are shown.
        </p>
      )}
      {items.map((item, index) => {
        const day = formatMoment(item.occurredAt);
        const first =
          !index || formatMoment(items[index - 1].occurredAt) !== day;
        return (
          <div key={item.id} className={styles.row}>
            {first && <p className={styles.day}>{day}</p>}
            <Message item={item} customer={customer} />
          </div>
        );
      })}
      {!items.length && (
        <p className={styles.event}>Nothing is recorded yet.</p>
      )}
    </div>
  );
}

function Message({ item, customer }) {
  const { icon: Icon, title } = describeActivity(item);
  const time = getLocalTime(new Date(item.occurredAt));
  const work = item.engagement && item.engagement.reference;
  if (!isMessage(item) && item.kind !== "note")
    return (
      <p className={styles.event}>
        <Icon aria-hidden="true" />
        {title} · {time}
      </p>
    );
  const inbound = item.direction === "inbound";
  const who =
    item.kind === "note"
      ? `Staff only · ${item.actorName}`
      : inbound
        ? `${customer.displayName} · ${contactChannelLabels[item.kind]}`
        : `${item.actorName ?? "Staff"} · ${contactChannelLabels[item.kind]} · Demo, not sent`;
  return (
    <div
      className={styles.message}
      data-kind={item.kind === "note" ? "note" : item.direction}
    >
      <small>
        <Icon aria-hidden="true" />
        {[who, work, time].filter(Boolean).join(" · ")}
      </small>
      <div>
        {item.subject && <b>{item.subject}</b>}
        {item.body}
      </div>
    </div>
  );
}

function Composer({ customer, channels, engagementId }) {
  const { can } = useStaff();
  const usable = channels.find(
    ({ channel, block }) => !block && channel !== "phone",
  );
  // Chosen again for each customer, because the key above is the customer.
  const [{ channel }, choose] = useListState(`inbox channel ${customer.id}`, {
    channel: can("customers.contact") && usable ? usable.channel : "note",
  });
  const info = channels.find((item) => item.channel === channel);
  const blocked =
    channel === "note"
      ? !can("notes.create") &&
        "Your role can read messages but not write them."
      : !can("customers.contact")
        ? "Your role can read messages but not write them."
        : info.block && contactBlockLabels[info.block];
  const draftKey = [customer.id, engagementId ?? GENERAL, channel].join(" ");
  return (
    <div className={styles.composer}>
      <div role="group" aria-label="Channel" className={styles.channels}>
        {tabs.map((value) => {
          const Icon = icons[value];
          return (
            <button
              key={value}
              type="button"
              aria-pressed={value === channel}
              onClick={() => choose({ channel: value })}
            >
              <Icon aria-hidden="true" />
              {value === "note" ? "Internal note" : contactChannelLabels[value]}
            </button>
          );
        })}
      </div>
      {blocked ? (
        <Notice icon={LockKeyhole} tone="blocked" className="my-3.5">
          {blocked}
          {customer.contactRestricted && " Internal notes stay available."}
        </Notice>
      ) : (
        <Draft
          key={draftKey}
          draftKey={draftKey}
          customerId={customer.id}
          engagementId={engagementId}
          channel={channel}
          templates={info?.templates}
        >
          {info && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck aria-hidden="true" className="size-4 text-success" />
              To {customer.displayName} · {info.destination} · Verified, allowed
              for {contactChannelLabels[channel]}
            </p>
          )}
        </Draft>
      )}
    </div>
  );
}

function Draft({ draftKey, ...props }) {
  const [draft, change] = useDraft(draftKey);
  return <MessageForm draft={draft} onDraft={change} {...props} />;
}
