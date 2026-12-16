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

export function PageHeader({ title, back = true, children }) {
  const { openPanel } = useStaff();
  return (
    <>
      {back && (
        <Link
          href={dashboardHref}
          aria-label="Back to dashboard"
          className={styles.back}
        >
          <ChevronLeft />
          Dashboard
        </Link>
      )}
      <div className={styles.title}>
        <div>
          <h1>{title}</h1>
          {/* Server and browser can disagree for a moment at midnight. */}
          <p className={styles.date} suppressHydrationWarning>
            <CalendarDays aria-hidden="true" />
            {formatDate(getToday(), longDate)}
          </p>
        </div>
        <div className={styles.actions}>
          {children}
          <Button
            onClick={() =>
              openPanel({ kind: "choose-customer", title: "Start service" })
            }
          >
            <Plus data-icon="inline-start" />
            Start service
          </Button>
        </div>
      </div>
    </>
  );
}
