"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CircleCheck,
  Download,
  Files,
  LockKeyhole,
  ReceiptText,
} from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useRequest } from "@/hooks/use-request";
import { formatDate, getToday } from "@/lib/dates";
import { appointmentKindLabels, invoiceStatusLabels } from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { access, documentRequirements, intake } from "@/services/customer";
import { CustomerIntake } from "./customer-intake";
import { CustomerFrame } from "./frame";
import {
  ActionCard,
  describeReason,
  describeService,
  SendButton,
  ServiceProgress,
} from "./parts";
import styles from "./customer-access.module.css";

const services = { intake, documentRequirements };

// The home of a registered customer. The server decides whose it is: nothing
// on this page says which customer to load.
export function PortalPage() {
  const { data, error, reload } = useRequest((signal) =>
    access.getHome({}, { signal }),
  );
  // The service whose intake is open.
  const [answering, setAnswering] = useState(null);
  const label = data && !error ? "Customer portal" : null;
  if (answering)
    return (
      <CustomerFrame label={label}>
        <Button
          variant="ghost"
          className="mb-3 -ml-2"
          onClick={() => {
            setAnswering(null);
            reload();
          }}
        >
          <ArrowLeft data-icon="inline-start" />
          Back to your services
        </Button>
        <CustomerIntake engagementId={answering} services={services} />
      </CustomerFrame>
    );
  return (
    <CustomerFrame label={label}>
      {["unauthenticated", "forbidden"].includes(error?.code) ? (
        <SignedOut />
      ) : error ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : !data ? (
        <CardSkeleton label="Loading your services" />
      ) : (
        <Home home={data} onIntake={setAnswering} onSent={reload} />
      )}
    </CustomerFrame>
  );
}

function SignedOut() {
  return (
    <section className={styles.closed}>
      <LockKeyhole aria-hidden="true" />
      <h1>Sign in to continue</h1>
      <p>
        Online sign-in is not available yet. Our team can help you by phone,
        WhatsApp or at the office, and you never need an account.
      </p>
      <div>
        <ButtonLink href="/welcome">See all options</ButtonLink>
      </div>
    </section>
  );
}

const send =
  (engagementId, { key }) =>
  (values, options) =>
    access.uploadToCase(
      { engagementId, requirementKey: key, ...values },
      options,
    );

function Home({ home, onIntake, onSent }) {
  const { customer, services: items, appointments, invoices } = home;
  const outstanding = items.flatMap((item) =>
    item.documents
      .filter(({ status }) => status === "missing")
      .map((document) => ({ item, document })),
  );
  const received = items.flatMap((item) =>
    item.documents
      .filter(({ status }) => status === "received")
      .map((document) => ({ item, document })),
  );
  const name =
    customer.type === "corporation"
      ? customer.displayName
      : customer.displayName.split(" ")[0];
  return (
    <>
      <h1>Welcome, {name}</h1>
      <p className={styles.intro}>
        {customer.reference} · Here is what you can do next.
      </p>
      <NextAction home={home} onIntake={onIntake} onSent={onSent} />
      {items.map((item) => (
        <ServiceProgress key={item.id} item={item}>
          {item.intakeOpen && (
            <Button
              size="sm"
              variant="outline"
              className="mt-4"
              onClick={() => onIntake(item.id)}
            >
              {item.intakeStarted ? "Continue your answers" : "Start intake"}
              <ArrowRight data-icon="inline-end" />
            </Button>
          )}
        </ServiceProgress>
      ))}
      {!items.length && (
        <section className={styles.card}>
          <h2>No open services</h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            Call us when you need something.
          </p>
        </section>
      )}
      <div className={styles.grid}>
        <Panel icon={Files} title="Documents we need">
          {outstanding.length ? (
            <ul>
              {outstanding.map(({ item, document }) => (
                <li key={`${item.id} ${document.key}`}>
                  <span>
                    {document.label}
                    <small>
                      {describeReason(document) || describeService(item)}
                    </small>
                  </span>
                  <SendButton
                    size="sm"
                    variant="outline"
                    item={document}
                    send={send(item.id, document)}
                    onSent={onSent}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p>Nothing is missing.</p>
          )}
          {received.length > 0 && (
            <p className="mt-3 flex items-center gap-2 border-t pt-3">
              <CircleCheck
                aria-hidden="true"
                className="size-4 shrink-0 text-success"
              />
              {received.length}{" "}
              {received.length === 1 ? "document" : "documents"} received
            </p>
          )}
        </Panel>
        <Panel icon={CalendarDays} title="Your appointments">
          {appointments.length ? (
            <ul>
              {appointments.map((item) => (
                <li key={item.id}>
                  <span>
                    {formatDate(item.date, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                    , {item.time}
                    <small>
                      {appointmentKindLabels[item.kind]} · Toronto time
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Nothing is booked. Call us to arrange a visit or a call.</p>
          )}
        </Panel>
        <Panel icon={ReceiptText} title="Invoices">
          {invoices.length ? (
            <ul>
              {invoices.map((item) => (
                <li key={item.id}>
                  <span>
                    {item.reference}
                    <small>
                      {item.balanceCents
                        ? `${formatMoney(item.balanceCents)} due ${formatDate(item.dueOn)}`
                        : `${formatMoney(item.totalCents)} paid`}
                    </small>
                  </span>
                  <Badge
                    variant={
                      { paid: "success", overdue: "destructive" }[
                        item.status
                      ] ?? "info"
                    }
                  >
                    {invoiceStatusLabels[item.status]}
                  </Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p>You have no invoices.</p>
          )}
        </Panel>
        <Panel icon={Download} title="Files for you">
          <p>Nothing is ready to download yet.</p>
          {home.completed.length > 0 && (
            <ul className="mt-2 border-t pt-1">
              {home.completed.map((item) => (
                <li key={item.id}>
                  <span>
                    {describeService(item)}
                    <small>
                      Completed{" "}
                      {formatDate(getToday(new Date(item.completedAt)), {
                        dateStyle: "medium",
                      })}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}

function NextAction({ home, onIntake, onSent }) {
  const { kind, serviceId, document, started } = home.nextAction;
  const item = home.services.find(({ id }) => id === serviceId);
  if (kind === "intake")
    return (
      <ActionCard
        label="Your next action"
        title={started ? "Finish your answers" : "Answer a few questions"}
        detail={`${describeService(item)}. You can stop and continue later.`}
      >
        <Button onClick={() => onIntake(serviceId)}>
          {started ? "Continue" : "Start"}
          <ArrowRight data-icon="inline-end" />
        </Button>
      </ActionCard>
    );
  if (kind === "upload")
    return (
      <ActionCard
        label="Your next action"
        title={document.label}
        detail={
          describeReason(document) ||
          "Send a copy, or bring it to our Toronto office."
        }
      >
        <SendButton
          item={document}
          send={send(serviceId, document)}
          onSent={onSent}
        />
      </ActionCard>
    );
  if (kind === "needs_approval" || kind === "needs_reply")
    return (
      <ActionCard
        done
        label="Your next action"
        title={
          kind === "needs_approval"
            ? "Your work is ready for your approval"
            : "We are waiting for your reply"
        }
        detail={`${describeService(item)}. Call us, or visit the office.`}
      />
    );
  return (
    <ActionCard
      done
      label="Up to date"
      title="You have nothing to do right now"
      detail="We will contact you when we need something."
    />
  );
}

const Panel = ({ icon: Icon, title, children }) => (
  <section aria-label={title} className={styles.panel}>
    <h2>
      <Icon aria-hidden="true" />
      {title}
    </h2>
    {children}
  </section>
);
