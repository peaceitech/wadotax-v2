"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCheck,
  ClipboardList,
  Clock3,
  Download,
  MessagesSquare,
  FileText,
  FileUp,
  LockKeyhole,
  MessageCircleQuestionMark,
  PenLine,
  ReceiptText,
  UserRound,
} from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getDuePhrase } from "@/features/work-queue/due-date";
import { formatDate, getToday } from "@/lib/dates";
import {
  appointmentKindLabels,
  customerActionLabels,
  customerDocumentLabels,
  customerStatusLabels,
  getActionHelp,
} from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import {
  describeReason,
  describeService,
  ServiceProgress,
  ServiceSteps,
} from "./parts";
import { Empty, Line, Tile } from "./portal-parts";
import styles from "./customer-access.module.css";

const SHOWN = 3;
const icons = {
  intake: ClipboardList,
  upload: FileUp,
  signature: PenLine,
  approval: PenLine,
  reply: MessageCircleQuestionMark,
  appointment: CalendarDays,
};
const documentTones = {
  missing: "warning",
  paper: "info",
  received: "info",
  verified: "success",
  not_needed: "secondary",
};

const isOpen = ({ done }) => !done;
const serviceOf = (home, id) => home.services.find((item) => item.id === id);

// What an action belongs to: the service and period, or the visit itself.
function describeAction(home, { kind, serviceId, appointment, signature }) {
  // A director signs for a company whose work is not in their own portal.
  if (signature) return describeService(signature);
  if (kind === "appointment")
    return `${appointmentKindLabels[appointment.kind]} · ${formatDate(appointment.date)}, ${appointment.time}`;
  return describeService(serviceOf(home, serviceId));
}

/* Pieces */

const TextLink = ({ href, label, children }) => (
  <Link href={href} className={styles.text} aria-label={label}>
    {children}
    <ArrowRight aria-hidden="true" />
  </Link>
);
function Panel({ title, link, children }) {
  return (
    <section aria-label={title} className={styles.panel}>
      <div className={styles.head}>
        <h2>{title}</h2>
        {link}
      </div>
      {children}
    </section>
  );
}

// An intake and a document to sign open on their own page, and everything
// else in a dialog.
const getPage = ({ kind, serviceId, signature }, hrefOf) =>
  kind === "intake"
    ? hrefOf("intake", serviceId)
    : kind === "signature"
      ? hrefOf("sign", signature.id)
      : null;
function ActionLine({ home, action, hrefOf, onOpen }) {
  const { kind, done, dueOn } = action;
  const labels = customerActionLabels[kind];
  const page = getPage(action, hrefOf);
  const opening = page
    ? { href: page }
    : { onSelect: () => onOpen({ kind, action }) };
  return (
    <Line
      icon={done ? Check : icons[kind]}
      kind={kind}
      title={done ? labels.done(action) : labels.title(action)}
      detail={describeAction(home, action)}
      due={!done && getDuePhrase(dueOn)}
      {...(!done && opening)}
    />
  );
}

/* Home */

export function Home({ home, hrefOf, onOpen }) {
  const open = home.actions.filter(isOpen);
  const list =
    open.length > 1
      ? open.slice(1, SHOWN + 1)
      : home.actions.filter(({ done }) => done).slice(0, SHOWN);
  const recent = home.services
    .flatMap((item) => item.documents.map((document) => ({ item, document })))
    .filter(
      ({ document }) =>
        document.receivedOn &&
        ["paper", "received", "verified"].includes(document.status),
    )
    .toSorted((a, b) =>
      b.document.receivedOn.localeCompare(a.document.receivedOn),
    )
    .slice(0, SHOWN);
  return (
    <>
      <NextAction
        home={home}
        action={open[0]}
        hrefOf={hrefOf}
        onOpen={onOpen}
      />
      {list.length > 0 && (
        <Panel
          title={open.length > 1 ? "Also to do" : "Finished"}
          link={
            <TextLink href={hrefOf("actions")} label="View all actions">
              View all
            </TextLink>
          }
        >
          <ul>
            {list.map((action) => (
              <ActionLine
                key={action.id}
                home={home}
                action={action}
                hrefOf={hrefOf}
                onOpen={onOpen}
              />
            ))}
          </ul>
        </Panel>
      )}
      {recent.length > 0 && (
        <Panel
          title="Recent documents"
          link={
            <TextLink href={hrefOf("documents")} label="View all documents">
              View all
            </TextLink>
          }
        >
          <ul>
            {recent.map(({ item, document }) => (
              <DocumentLine
                key={`${item.id} ${document.key}`}
                document={document}
                detail={describeService(item)}
              />
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

// The most urgent action, with the only yellow button of the page.
function NextAction({ home, action, hrefOf, onOpen }) {
  const labels = action && customerActionLabels[action.kind];
  const page = action && getPage(action, hrefOf);
  const Icon = action ? Clock3 : CheckCheck;
  return (
    <section
      aria-label={action ? "Your next action" : "Up to date"}
      className={styles.hero}
    >
      <div>
        <p className={styles.eyebrow}>
          <Icon aria-hidden="true" />
          {action
            ? `Next action · ${getDuePhrase(action.dueOn)}`
            : "All caught up"}
        </p>
        <h2>{action ? labels.title(action) : "You have nothing to do"}</h2>
        <p>
          {action && <strong>{describeAction(home, action)}</strong>}
          {action
            ? getActionHelp(action)
            : home.services.length
              ? "We are working on it, and will tell you if we need anything."
              : "Call us when you need something."}
        </p>
        {!action ? (
          home.services.length > 0 && (
            <ButtonLink href={hrefOf("services")}>
              View my services
              <ArrowRight data-icon="inline-end" />
            </ButtonLink>
          )
        ) : page ? (
          <ButtonLink href={page}>
            {labels.button(action)}
            <ArrowRight data-icon="inline-end" />
          </ButtonLink>
        ) : (
          <Button onClick={() => onOpen({ kind: action.kind, action })}>
            {labels.button(action)}
            <ArrowRight data-icon="inline-end" />
          </Button>
        )}
      </div>
      <Image
        src="/illustrations/documents.svg"
        alt=""
        width={320}
        height={260}
        loading="eager"
        unoptimized
      />
    </section>
  );
}

/* Beside the sections */

// The service that needs the customer first, and how many there are.
export function MyService({ home, hrefOf }) {
  const next = home.actions.find((item) => isOpen(item) && item.serviceId);
  const service = serviceOf(home, next?.serviceId) ?? home.services[0];
  const count = home.services.length;
  return (
    <section aria-label="My service" className={styles.side}>
      <div className={styles.head}>
        <h2>My service</h2>
        {service && (
          <TextLink href={hrefOf("services")} label="View my services">
            {count > 1 ? `All ${count}` : "Details"}
          </TextLink>
        )}
      </div>
      {service ? (
        <>
          <div className={styles.service}>
            <Tile icon={FileText} />
            <div>
              <strong>{describeService(service)}</strong>
              <small>{customerStatusLabels[service.progress.status]}</small>
            </div>
          </div>
          <ServiceSteps progress={service.progress} />
        </>
      ) : (
        <p className={styles.quiet}>No open services.</p>
      )}
    </section>
  );
}

export function NextAppointment({ home, onOpen }) {
  const [appointment] = home.appointments;
  if (!appointment)
    return (
      <section aria-label="Next appointment" className={styles.side}>
        <div className={styles.head}>
          <h2>Next appointment</h2>
        </div>
        <p className={styles.quiet}>
          Nothing is booked. Call us to arrange a visit or a call.
        </p>
      </section>
    );
  const { date, time, kind, confirmed } = appointment;
  return (
    <section aria-label="Next appointment" className={styles.side}>
      <div className={styles.head}>
        <h2>Next appointment</h2>
        <Badge variant={confirmed ? "success" : "warning"}>
          {confirmed ? "Confirmed" : "Please confirm"}
        </Badge>
      </div>
      <div className={styles.service}>
        <span aria-hidden="true" className={styles.day}>
          {formatDate(date, { month: "short" })}
          <b>{Number(date.slice(8))}</b>
        </span>
        <div>
          <strong>
            {formatDate(date, { weekday: "long" })}, {time}
          </strong>
          <small>
            <span className="sr-only">{formatDate(date)}. </span>
            Toronto time · 30 minutes
          </small>
          <small>{kind === "phone" ? "We call you" : "Toronto office"}</small>
        </div>
      </div>
      <button
        type="button"
        className={styles.text}
        onClick={() => onOpen({ kind: "appointment", appointment })}
      >
        View appointment
        <ArrowRight aria-hidden="true" />
      </button>
    </section>
  );
}

export function Help({ onOpen }) {
  return (
    <section aria-label="Need a hand?" className={styles.help}>
      <Tile icon={MessageCircleQuestionMark} />
      <div>
        <h2>Need a hand?</h2>
        <p>We can help by phone or in person.</p>
        <button
          type="button"
          className={styles.text}
          onClick={() => onOpen({ kind: "help" })}
        >
          Ask for help
          <ArrowRight aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}

/* My actions */

export function Actions({ home, hrefOf, onOpen }) {
  const [showDone, setShowDone] = useState(false);
  const listOf = (done) => home.actions.filter((item) => item.done === done);
  const list = listOf(showDone);
  return (
    <section aria-label="Actions" className={styles.panel}>
      <div role="group" aria-label="Show actions" className={styles.tabs}>
        {[false, true].map((done) => (
          <button
            key={String(done)}
            type="button"
            aria-pressed={showDone === done}
            onClick={() => setShowDone(done)}
          >
            {done ? "Completed" : "To do"} <em>{listOf(done).length}</em>
          </button>
        ))}
      </div>
      {list.length ? (
        <ul aria-label={showDone ? "Completed" : "To do"}>
          {list.map((action) => (
            <ActionLine
              key={action.id}
              home={home}
              action={action}
              hrefOf={hrefOf}
              onOpen={onOpen}
            />
          ))}
        </ul>
      ) : showDone ? (
        <Empty icon={CheckCheck} title="Nothing finished yet">
          What you send or confirm will appear here.
        </Empty>
      ) : (
        <Empty icon={CheckCheck} title="You’re all caught up">
          We will tell you if anything changes. This does not mean that a return
          has been filed.
        </Empty>
      )}
    </section>
  );
}

/* Documents */

function DocumentLine({ document, detail, onSend }) {
  const { label, status, replacementReason } = document;
  return (
    <Line
      icon={FileText}
      title={label}
      detail={detail}
      onSelect={onSend}
      end={
        <Badge variant={documentTones[status]}>
          {replacementReason ? "Replace file" : customerDocumentLabels[status]}
        </Badge>
      }
    />
  );
}
// Receiving a document never counts as checking it.
const describeArrival = ({ receivedOn, status }) =>
  receivedOn &&
  `${formatDate(receivedOn)} · ${status === "verified" ? "Checked by our team" : "Waiting for our team"}`;

export function DocumentList({ home, onOpen }) {
  const lists = home.services.filter(({ documents }) => documents.length);
  const { downloads } = home;
  // Only what staff released to this customer.
  const copies = downloads.length > 0 && (
    <Panel title="From WadoTax">
      <ul>
        {downloads.map((copy) => (
          <Line
            key={copy.id}
            icon={Download}
            title={copy.label}
            detail={`${describeService(copy)} · Released ${formatDate(getToday(new Date(copy.releasedAt)))}`}
            end={
              <Badge variant={copy.opened ? "secondary" : "info"}>
                {copy.opened ? "Opened" : "New"}
              </Badge>
            }
            onSelect={() => onOpen({ kind: "copy", copy })}
          />
        ))}
      </ul>
    </Panel>
  );
  if (!lists.length)
    return (
      copies || (
        <section aria-label="Documents" className={styles.panel}>
          <Empty icon={FileText} title="No documents yet">
            We will list what we need after your questions.
          </Empty>
        </section>
      )
    );
  return (
    <>
      {copies}
      {lists.map((item) => (
        <Panel key={item.id} title={describeService(item)}>
          <ul>
            {item.documents.map((document) => {
              const action = home.actions.find(
                ({ id, done }) =>
                  id === `upload:${item.id}:${document.key}` && !done,
              );
              return (
                <DocumentLine
                  key={document.key}
                  document={document}
                  detail={
                    describeReason(document) ||
                    (action
                      ? getDuePhrase(action.dueOn)
                      : describeArrival(document))
                  }
                  onSend={action && (() => onOpen({ kind: "upload", action }))}
                />
              );
            })}
          </ul>
        </Panel>
      ))}
      <p className={styles.foot}>
        <LockKeyhole aria-hidden="true" />
        {downloads.length
          ? "Files that you send stay under review until our team checks them."
          : "Files stay under review until our team checks them. Nothing is ready to download yet."}
      </p>
    </>
  );
}

/* Services */

export function Services({ home, hrefOf }) {
  return (
    <>
      {home.services.map((item) => (
        <ServiceRecord
          key={item.id}
          item={item}
          open={
            home.actions.filter(
              (action) => isOpen(action) && action.serviceId === item.id,
            ).length
          }
          hrefOf={hrefOf}
        />
      ))}
      {!home.services.length && (
        <section aria-label="Services" className={styles.panel}>
          <Empty icon={FileText} title="No open services">
            Call us when you need something.
          </Empty>
        </section>
      )}
      {home.completed.length > 0 && (
        <Panel title="Completed services">
          <ul>
            {home.completed.map((item) => (
              <Line
                key={item.id}
                icon={Check}
                title={describeService(item)}
                detail={`${item.reference} · Completed ${formatDate(getToday(new Date(item.completedAt)), { dateStyle: "medium" })}`}
              />
            ))}
          </ul>
        </Panel>
      )}
    </>
  );
}

// Intake, documents and filing are separate facts. `open`: actions left for
// the customer.
function ServiceRecord({ item, open, hrefOf }) {
  const name = describeService(item);
  const needed = item.documents.filter(({ status }) => status !== "not_needed");
  const arrived = needed.filter(({ status }) => status !== "missing").length;
  const facts = [
    {
      name: "Intake",
      value: !item.intakeOpen
        ? "Submitted"
        : item.intakeStarted
          ? "Started, not submitted"
          : "Not started",
      href: hrefOf("intake", item.id),
      link: item.intakeOpen ? "Continue" : "View",
    },
    {
      name: "Documents",
      value: needed.length
        ? `${arrived} of ${needed.length} received`
        : "None needed so far",
      href: needed.length ? hrefOf("documents") : null,
      link: "View",
    },
    item.filed !== null && {
      name: "Filing with the CRA",
      value: item.filed ? "Filed" : "Not filed",
    },
  ].filter(Boolean);
  return (
    <ServiceProgress
      item={item}
      turn={
        open
          ? `${open} ${open === 1 ? "action" : "actions"} for you`
          : "With our team"
      }
    >
      <ul className={styles.facts}>
        {facts.map((fact) => (
          <li key={fact.name}>
            <span>
              {fact.name}
              <small>{fact.value}</small>
            </span>
            {fact.href && (
              <TextLink
                href={fact.href}
                label={`${fact.link} ${fact.name.toLowerCase()}, ${name}`}
              >
                {fact.link}
              </TextLink>
            )}
          </li>
        ))}
      </ul>
    </ServiceProgress>
  );
}

/* More */

export function More({ home, hrefOf, onOpen }) {
  const due = home.invoices.reduce((sum, item) => sum + item.balanceCents, 0);
  const [appointment] = home.appointments;
  const answered = home.tickets.filter(
    ({ progress }) => progress === "answered",
  ).length;
  const copies = home.downloads.length;
  const rows = [
    [
      "questions",
      "Questions and CRA letters",
      MessagesSquare,
      answered
        ? `${answered} answered`
        : home.tickets.length
          ? `${home.tickets.length} on file`
          : "Ask us, or send a letter",
      hrefOf("questions"),
    ],
    [
      "appointments",
      "Appointments",
      CalendarDays,
      appointment
        ? `Next: ${formatDate(appointment.date)}, ${appointment.time}`
        : "Nothing is booked",
    ],
    [
      "billing",
      "Billing",
      ReceiptText,
      due ? `${formatMoney(due)} to pay` : "Nothing to pay",
    ],
    [
      "files",
      "Files for you",
      Download,
      copies
        ? `${copies} ${copies === 1 ? "copy" : "copies"} ready`
        : "Nothing is ready yet",
      copies > 0 && hrefOf("documents"),
    ],
    ["profile", "My profile", UserRound, home.customer.reference],
    [
      "help",
      "Help and support",
      MessageCircleQuestionMark,
      "Phone, office or a call back",
    ],
  ];
  return (
    <section aria-label="More" className={styles.panel}>
      <ul>
        {rows.map(([kind, title, icon, detail, href]) => (
          <Line
            key={kind}
            icon={icon}
            title={title}
            detail={detail}
            href={href || undefined}
            onSelect={() => onOpen({ kind })}
          />
        ))}
      </ul>
    </section>
  );
}
