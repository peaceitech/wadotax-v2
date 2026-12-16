"use client";

import Link from "next/link";
import { CalendarDays, ChevronLeft, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDate, getToday } from "@/lib/dates";
import { dashboardHref } from "./navigation";
import { useStaff } from "./staff-context";
import styles from "./shell.module.css";

const longDate = {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
};

const toDashboard = { href: dashboardHref, label: "Back to dashboard" };

// `back`: { href, label }, or null on the dashboard itself. `detail` replaces
// the date. `children` are more actions, and `start` adds "Start service".
export function PageHeader({
  title,
  back = toDashboard,
  detail,
  start = true,
  children,
}) {
  const { openPanel, can } = useStaff();
  return (
    <>
      {back && (
        <Link href={back.href} className={styles.back}>
          <ChevronLeft />
          {back.label}
        </Link>
      )}
      <div className={styles.title}>
        <div>
          <h1>{title}</h1>
          {detail ? (
            <p className={styles.date}>{detail}</p>
          ) : (
            // Server and browser can disagree for a moment at midnight.
            <p className={styles.date} suppressHydrationWarning>
              <CalendarDays aria-hidden="true" />
              {formatDate(getToday(), longDate)}
            </p>
          )}
        </div>
        <div className={styles.actions}>
          {children}
          {start && can("engagements.create") && (
            <Button
              onClick={() =>
                openPanel({ kind: "choose-customer", title: "Start service" })
              }
            >
              <Plus data-icon="inline-start" />
              Start service
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
