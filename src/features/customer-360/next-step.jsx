import Link from "next/link";
import { ArrowRight, CircleCheck, Clock3 } from "lucide-react";
import { getNextStep } from "@/features/engagements/next-action";
import { engagementHref, intakeHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { getDuePhrase } from "@/features/work-queue/due-date";
import { ownerName } from "@/features/work-queue/work-queue";
import { accessModeLabels, getWorkLabel } from "@/lib/labels";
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
  const step = getNextStep(item, can);
  const caseHref = engagementHref(item.id);
  // An inquiry or a notice is read on its case. Its intake can start here.
  const startsIntake =
    item.intake.state === "not_started" && can("intake.manage");
  const first =
    step.href !== caseHref
      ? step
      : startsIntake && { label: "Start intake", href: intakeHref(item.id) };
  return (
    <section aria-label="Next step" className={styles.next}>
      <div>
        <p className={styles.flag}>
          <Clock3 aria-hidden="true" />
          {getDuePhrase(item.dueOn)} · {ownerName(item.owner)}
        </p>
        <h2>{step.label}</h2>
        <p>
          {getWorkLabel(item)} · {accessModeLabels[item.customer.accessMode]}
        </p>
      </div>
      <div className={styles.nextLinks}>
        {first && (
          <Link href={first.href}>
            {first.label}
            <ArrowRight aria-hidden="true" />
          </Link>
        )}
        <Link href={caseHref}>Open case</Link>
      </div>
    </section>
  );
}
