"use client";

import { CircleCheck, History } from "lucide-react";
import { formatMoment, formatMomentInText } from "@/lib/dates";
import { Answers } from "./answers";
import { ReviewNote } from "./checklist";
import styles from "./intake.module.css";

const nameOf = (actor) =>
  actor?.actorType === "customer"
    ? " by the customer"
    : actor?.actorName
      ? ` by ${actor.actorName}`
      : "";

/*
 * A submitted intake, read-only. Every version stays as it was confirmed.
 * `requirements` gives the latest version the current status of its files. It
 * is left out until that status is known.
 */
export function IntakeSummary({ record, requirements, next, children }) {
  const [latest, ...earlier] = record.versions;
  const missing = requirements?.filter(
    ({ status }) => status === "missing",
  ).length;
  const reviews = latest.reviewKeys.length;
  return (
    <div className={styles.summary}>
      <section className={styles.finish}>
        <CircleCheck aria-hidden="true" />
        <h2>Submitted for review</h2>
        <p>
          Sent {formatMomentInText(latest.submittedAt)}
          {nameOf(latest.submittedBy)}. This does not authorize a tax filing.
        </p>
        <p>
          {requirements &&
            `${missing} missing ${missing === 1 ? "document" : "documents"} · `}
          {reviews} {reviews === 1 ? "answer" : "answers"} for staff to check
        </p>
        {next && (
          <p>
            <strong>Next step:</strong> {next}
          </p>
        )}
        <div>{children}</div>
      </section>
      <section className={styles.main} aria-label="Submitted answers">
        <div className={styles.inner}>
          <h2>Submitted answers</h2>
          <Version version={latest} requirements={requirements} />
        </div>
      </section>
      {earlier.map((version) => (
        <details key={version.id} className={styles.earlier}>
          <summary>
            <History aria-hidden="true" />
            Version {version.number} · {formatMoment(version.submittedAt)}
            {nameOf(version.submittedBy)}
          </summary>
          <Version version={version} />
        </details>
      ))}
    </div>
  );
}

function Version({ version, requirements = version.documents }) {
  const { steps, questions, answers, reviewKeys } = version;
  return (
    <>
      <Answers
        steps={steps}
        questions={questions}
        answers={answers}
        checklist={requirements}
      />
      <ReviewNote
        questions={questions.filter(({ key }) => reviewKeys.includes(key))}
      />
    </>
  );
}
