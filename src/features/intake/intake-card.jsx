"use client";

import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { Section } from "@/components/shared/section";
import { intakeHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { formatMomentInText } from "@/lib/dates";

// What opening an engagement's intake does now.
export function getIntakeLabel({ intake, closedAt }, mayManage) {
  if (intake.state === "submitted") return "View submission";
  if (!mayManage || closedAt) return "View intake";
  return intake.state === "not_started" ? "Start intake" : "Continue intake";
}

const names = {
  not_started: "Not started",
  draft: "Draft",
  submitted: "Submitted",
};
// "Draft · 3 to answer" or "Submitted · 1 uncertain".
export function describeIntake({ intake }) {
  const { state, openQuestions } = intake;
  return openQuestions && state !== "not_started"
    ? `${names[state]} · ${openQuestions} ${state === "draft" ? "to answer" : "uncertain"}`
    : names[state];
}

const details = {
  not_started: () =>
    "Go through the questions with the customer. No account is needed.",
  draft: ({ savedAt }) =>
    savedAt
      ? `Saved ${formatMomentInText(savedAt)}. Continue where it stopped.`
      : "",
  submitted: ({ submittedAt, openQuestions }) =>
    `Submitted ${formatMomentInText(submittedAt)}.${
      openQuestions
        ? " Open it to correct the uncertain answers once you know them."
        : ""
    }`,
};

// The intake of a case: where it stands, and the way into it.
export function IntakeCard({ engagement }) {
  const mayManage = useStaff().can("intake.manage");
  const { state } = engagement.intake;
  return (
    <Section title="Intake">
      <div className="flex flex-wrap items-center justify-between gap-3 border-t py-3.5">
        <div className="min-w-0 flex-1 basis-52">
          <p className="font-medium">{describeIntake(engagement)}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {details[state](engagement.intake)}
          </p>
        </div>
        <ButtonLink
          href={intakeHref(engagement.id)}
          variant={state === "submitted" || !mayManage ? "outline" : "default"}
        >
          {getIntakeLabel(engagement, mayManage)}
          <ArrowRight data-icon="inline-end" />
        </ButtonLink>
      </div>
    </Section>
  );
}
