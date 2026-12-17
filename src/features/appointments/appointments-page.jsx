"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  MapPin,
  MessageSquareText,
  Phone,
  Plus,
} from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  appointmentsHref,
  customerHref,
  inboxHref,
} from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { addDays, formatDate, getToday } from "@/lib/dates";
import {
  appointmentKindLabels,
  appointmentStatusLabels,
  getWorkLabel,
} from "@/lib/labels";
import { appointments } from "@/services";
import styles from "./appointments.module.css";

const isDate = (text) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text ?? "") && !Number.isNaN(Date.parse(text));

// The team's schedule, one day at a time. The address holds the date only.
export function AppointmentsPage() {
  const { revision, openPanel, can } = useStaff();
  const asked = useSearchParams().get("date");
  const today = getToday();
  const day = isDate(asked) ? asked : today;
  const [history, setHistory] = useState(false);
  function show(date) {
    setHistory(false);
    window.history.replaceState(null, "", appointmentsHref(date));
  }
  const days = Array.from({ length: 7 }, (_, index) => addDays(day, index - 2));
  const { data, error, reload } = useRequest(
    (signal) =>
      appointments.list(
        history ? { view: "history" } : { from: days[0], to: days[6] },
        { signal },
      ),
    `${history || day} ${revision}`,
    { keepPrevious: true },
  );
  const booked = (data?.items ?? []).filter(
    ({ status }) => status === "booked",
  );
  const countOn = (date) => booked.filter((item) => item.date === date).length;
  const items = history
    ? (data?.items ?? []).filter(({ status }) => status !== "booked")
    : booked.filter(({ date }) => date === day);
  const mayManage = can("appointments.manage");
  return (
    <>
      <PageHeader
        title="Appointments"
        detail="Toronto time · Sample opening hours"
        back={null}
        start={false}
      >
        {mayManage && (
          <Button onClick={() => openPanel({ kind: "appointment", date: day })}>
            <Plus data-icon="inline-start" />
            Book appointment
          </Button>
        )}
      </PageHeader>
      <section aria-label="Schedule" className={styles.schedule}>
        <div className={styles.bar}>
          <h2>{formatDate(day, { month: "long", year: "numeric" })}</h2>
          <Button size="sm" variant="outline" onClick={() => show(today)}>
            Today
          </Button>
          <span className="ml-auto flex gap-2">
            <Button
              size="icon"
              variant="outline"
              aria-label="Previous week"
              onClick={() => show(addDays(day, -7))}
            >
              <ChevronLeft />
            </Button>
            <Button
              size="icon"
              variant="outline"
              aria-label="Next week"
              onClick={() => show(addDays(day, 7))}
            >
              <ChevronRight />
            </Button>
          </span>
        </div>
        <div role="group" aria-label="Day" className={styles.days}>
          {days.map((date) => (
            <button
              key={date}
              type="button"
              aria-pressed={!history && date === day}
              aria-current={date === today ? "date" : undefined}
              aria-label={formatDate(date, { dateStyle: "full" })}
              onClick={() => show(date)}
            >
              <span>{formatDate(date, { weekday: "short" })}</span>
              <b>{Number(date.slice(8))}</b>
              <small>{history ? "–" : countOn(date) || "–"}</small>
            </button>
          ))}
        </div>
        <div className={styles.bar}>
          <h3>
            {history
              ? "Completed and cancelled"
              : formatDate(day, {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
          </h3>
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto text-info"
            onClick={() => setHistory(!history)}
          >
            {history ? "Back to schedule" : "History"}
          </Button>
        </div>
        {error ? (
          <ErrorNotice error={error} onRetry={reload} />
        ) : !data ? (
          <CardSkeleton label="Loading appointments" />
        ) : items.length ? (
          <ul aria-label="Appointments">
            {items.map((item) => (
              <Visit
                key={item.id}
                item={item}
                onManage={
                  mayManage && !history
                    ? () =>
                        openPanel({
                          kind: "manage-appointment",
                          appointment: item,
                        })
                    : null
                }
              />
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={CalendarDays}
            title={history ? "No history yet" : "Nothing booked"}
            description={
              history
                ? "Completed and cancelled appointments appear here."
                : "Walk-ins need no appointment."
            }
          />
        )}
      </section>
    </>
  );
}

function Visit({ item, onManage }) {
  const { customer, engagement, kind, status } = item;
  const Icon = kind === "phone" ? Phone : MapPin;
  return (
    <li className={styles.visit}>
      <div className={styles.time}>
        <b>{item.time}</b>
        <small>{status === "booked" ? "30 min" : formatDate(item.date)}</small>
      </div>
      <div className={styles.who}>
        <Link href={customerHref(customer.id)}>{customer.displayName}</Link>
        <small>
          {engagement
            ? `${getWorkLabel(engagement)} · ${engagement.reference}`
            : "General, no service"}
        </small>
      </div>
      <div className={styles.kind}>
        <span>
          <Icon aria-hidden="true" />
          {appointmentKindLabels[kind]}
        </span>
        <small>{item.ownerName}</small>
      </div>
      <div className={styles.end}>
        {status !== "booked" && (
          <Badge variant={status === "completed" ? "success" : "secondary"}>
            {appointmentStatusLabels[status]}
          </Badge>
        )}
        <ButtonLink
          size="icon"
          variant="ghost"
          aria-label={`Open conversation with ${customer.displayName}`}
          href={inboxHref(customer.id, item.engagementId)}
        >
          <MessageSquareText />
        </ButtonLink>
        {onManage && (
          <Button
            size="sm"
            variant="outline"
            aria-label={`Manage ${item.time}, ${customer.displayName}`}
            onClick={onManage}
          >
            Manage
          </Button>
        )}
      </div>
    </li>
  );
}
