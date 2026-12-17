"use client";

import Link from "next/link";
import {
  ArrowRight,
  ChevronRight,
  CircleCheck,
  ClipboardCheck,
  ClipboardList,
  FileText,
  MessageCircleQuestion,
  Plus,
  ReceiptText,
} from "lucide-react";
import {
  Entry,
  EntryNote,
  Loaded,
  Section,
  SectionAction,
} from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { getIntakeLabel } from "@/features/intake/intake-card";
import {
  engagementHref,
  intakeHref,
  preparationHref,
  ticketHref,
} from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { getDuePhrase } from "@/features/work-queue/due-date";
import { StatusBadge } from "@/features/work-queue/status-badge";
import { ownerName } from "@/features/work-queue/work-queue";
import { useRequest } from "@/hooks/use-request";
import { periodServices } from "@/lib/constants";
import { formatDate, getToday } from "@/lib/dates";
import {
  accessModeLabels,
  getWorkLabel,
  preparationStateLabels,
  ticketKindLabels,
  ticketStatusLabels,
} from "@/lib/labels";
import { tickets } from "@/services";
import styles from "./customer.module.css";

export function OpenWork({ items, onMore }) {
  const mayManage = useStaff().can("intake.manage");
  return (
    <Section
      title="Open work"
      count={items.length}
      action={
        onMore && (
          <SectionAction onClick={onMore}>
            All services
            <ArrowRight data-icon="inline-end" />
          </SectionAction>
        )
      }
    >
      {items.length ? (
        <ul>
          {items.map((item) => {
            const isBusiness = periodServices.includes(item.service);
            const Icon = isBusiness ? ReceiptText : FileText;
            return (
              <li key={item.id}>
                <Link href={engagementHref(item.id)} className={styles.job}>
                  <span
                    aria-hidden="true"
                    data-business={isBusiness}
                    className={styles.tile}
                  >
                    <Icon />
                  </span>
                  <span>
                    {getWorkLabel(item)}
                    <small>
                      {item.reference} ·{" "}
                      {accessModeLabels[item.customer.accessMode]}
                    </small>
                  </span>
                  <span className={styles.owner}>
                    {ownerName(item.owner)}
                    <small>{getDuePhrase(item.dueOn)}</small>
                  </span>
                  <StatusBadge status={item.status} priority={item.priority} />
                  <ChevronRight aria-hidden="true" />
                </Link>
                {item.preparation.state !== "not_started" && (
                  <Link
                    href={preparationHref(item.id)}
                    aria-label={`Preparation, ${getWorkLabel(item)}`}
                    className={styles.jobIntake}
                  >
                    <ClipboardCheck aria-hidden="true" />
                    {preparationStateLabels[item.preparation.state]} ·{" "}
                    {item.preparation.confirmed} of {item.preparation.total}
                  </Link>
                )}
                {item.intake.state !== "submitted" && (
                  <Link
                    href={intakeHref(item.id)}
                    aria-label={`${getIntakeLabel(item, mayManage)}, ${getWorkLabel(item)}`}
                    className={styles.jobIntake}
                  >
                    <ClipboardList aria-hidden="true" />
                    {getIntakeLabel(item, mayManage)}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <EntryNote>No open work for this customer.</EntryNote>
      )}
    </Section>
  );
}

export function CompletedWork({ work }) {
  const items = work
    .filter((item) => item.closedAt)
    .sort((a, b) => b.closedAt.localeCompare(a.closedAt));
  return (
    <Section title="Completed work" count={items.length}>
      {items.length ? (
        <ul>
          {items.map((item) => (
            <Entry
              key={item.id}
              icon={CircleCheck}
              tone="green"
              title={getWorkLabel(item)}
              detail={`${item.reference} · ${formatDate(getToday(new Date(item.closedAt)), { dateStyle: "medium" })}`}
              href={engagementHref(item.id)}
              end={<Badge variant="success">Completed</Badge>}
            />
          ))}
        </ul>
      ) : (
        <EntryNote>No completed services on file.</EntryNote>
      )}
    </Section>
  );
}

// Questions and requests that are not a paid service.
export function Tickets({ customer, openWork }) {
  const { revision, can, openPanel } = useStaff();
  const customerId = customer.id;
  const request = useRequest(
    (signal) => tickets.list({ customerId }, { signal }),
    `${customerId} ${revision}`,
    { keepPrevious: true },
  );
  return (
    <Section
      title="Questions and requests"
      count={request.data?.items.length}
      action={
        can("tickets.manage") && (
          <SectionAction
            onClick={() => openPanel({ kind: "ticket", customer, openWork })}
          >
            <Plus data-icon="inline-start" />
            New request
          </SectionAction>
        )
      }
    >
      <Loaded request={request} label="Loading questions">
        {({ items }) =>
          items.length ? (
            <ul>
              {items.map((item) => (
                <Entry
                  key={item.id}
                  icon={MessageCircleQuestion}
                  title={item.subject}
                  detail={[
                    item.reference,
                    ticketKindLabels[item.kind],
                    item.ownerName,
                    item.status === "open" &&
                      item.dueOn &&
                      getDuePhrase(item.dueOn),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  href={ticketHref(item.id)}
                  end={
                    <Badge
                      variant={
                        item.needsReview
                          ? "warning"
                          : item.status === "open"
                            ? "info"
                            : "secondary"
                      }
                    >
                      {item.needsReview
                        ? "Check deadline"
                        : ticketStatusLabels[item.status]}
                    </Badge>
                  }
                />
              ))}
            </ul>
          ) : (
            <EntryNote>No questions or requests on file.</EntryNote>
          )
        }
      </Loaded>
    </Section>
  );
}
