import Link from "next/link";
import {
  ArrowRight,
  CircleCheck,
  ClipboardCheck,
  ClipboardList,
  Clock3,
} from "lucide-react";
import { getIntakeLabel } from "@/features/intake/intake-card";
import {
  engagementHref,
  intakeHref,
  preparationHref,
} from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { getDuePhrase } from "@/features/work-queue/due-date";
import { ownerName } from "@/features/work-queue/work-queue";
import { accessModeLabels, getWorkLabel, nextActionLabels } from "@/lib/labels";
import { getNextAction } from "@/lib/workflow/work-queue";
import styles from "./customer.module.css";

// The most urgent open service: what to do, who does it and by when.
export function NextStep({ item }) {
  const { can } = useStaff();
  if (!item)
    return (
      <section aria-label="Next step" className={styles.next}>
        <div>
          <p className={styles.flag}>
            <CircleCheck aria-hidden="true" />
            Up to date
          </p>
          <h2>No open work</h2>
          <p>Choose New service when this customer needs something.</p>
        </div>
      </section>
    );
  return (
    <section aria-label="Next step" className={styles.next}>
      <div>
        <p className={styles.flag}>
          <Clock3 aria-hidden="true" />
          {getDuePhrase(item.dueOn)} · {ownerName(item.owner)}
        </p>
        <h2>{nextActionLabels[getNextAction(item)]}</h2>
        <p>
          {getWorkLabel(item)} · {accessModeLabels[item.customer.accessMode]}
        </p>
      </div>
      <div className={styles.nextLinks}>
        <Link href={engagementHref(item.id)}>
          Open case
          <ArrowRight aria-hidden="true" />
        </Link>
        {item.status === "ready" || item.preparation.state !== "not_started" ? (
          <Link href={preparationHref(item.id)}>
            <ClipboardCheck aria-hidden="true" />
            Preparation
          </Link>
        ) : (
          <Link href={intakeHref(item.id)}>
            <ClipboardList aria-hidden="true" />
            {getIntakeLabel(item, can("intake.manage"))}
          </Link>
        )}
      </div>
    </section>
  );
}
