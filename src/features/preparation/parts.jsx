"use client";

import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { Section } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { preparationHref } from "@/features/staff-shell/navigation";
import { preparationStateLabels } from "@/lib/labels";

const variants = {
  not_started: "secondary",
  preparing: "info",
  in_review: "review",
  awaiting_authorization: "warning",
  approved: "success",
  ready_to_file: "success",
  completed: "success",
};

// Work that is still blocked by the intake is not "ready to start".
export const PreparationBadge = ({ item }) => {
  const { state } = item.preparation;
  return (
    <Badge dot variant={variants[state]}>
      {state === "not_started" && item.status !== "ready"
        ? "Not started"
        : preparationStateLabels[state]}
    </Badge>
  );
};

// "2 of 6 confirmed · 1 flagged"
export const describeProgress = ({ confirmed, total, flagged }) =>
  [`${confirmed} of ${total} confirmed`, flagged && `${flagged} flagged`]
    .filter(Boolean)
    .join(" · ");

// The preparation of a case: where it stands, and the way into it.
export function PreparationCard({ engagement }) {
  const { preparation, closedAt, status } = engagement;
  const started = preparation.state !== "not_started";
  if (closedAt) return null;
  return (
    <Section
      title="Preparation"
      action={<PreparationBadge item={engagement} />}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-t py-3.5">
        <div className="min-w-0 flex-1 basis-52">
          <p className="font-medium">
            {started
              ? describeProgress(preparation)
              : `${preparation.total} checks before review`}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {started
              ? [
                  `Revision ${preparation.revision}`,
                  preparation.reviewer &&
                    `Reviewer ${preparation.reviewer.displayName}`,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : status === "ready"
                ? "The intake and the documents are complete."
                : "Finish the intake and the documents first."}
          </p>
        </div>
        <ButtonLink href={preparationHref(engagement.id)} variant="outline">
          {started ? "Open preparation" : "View checks"}
          <ArrowRight data-icon="inline-end" />
        </ButtonLink>
      </div>
    </Section>
  );
}
