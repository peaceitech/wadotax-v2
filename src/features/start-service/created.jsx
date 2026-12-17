import { ArrowRight, CircleCheck } from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { describePeriod } from "@/features/engagements/period";
import {
  customerHref,
  engagementHref,
  intakeHref,
} from "@/features/staff-shell/navigation";
import { accessModeLabels, serviceLabels } from "@/lib/labels";
import { isFictional } from "@/services";

const nextSteps = {
  staff_assisted: "Continue intake with the customer. No sign-up is required.",
  guest: "Verify the recipient before requesting files.",
  registered: "Confirm the portal account before sharing the intake.",
};
const focusOnMount = (element) => element?.focus();

// What was saved and where to go next. `onLeave` closes a dialog around it.
export function Created({ engagement, isNew, onLeave, level: Title = "h1" }) {
  const { customer, organization, owner, service } = engagement;
  return (
    <div className="text-center text-[13px]">
      <CircleCheck
        aria-hidden="true"
        className="mx-auto mb-4 size-12 text-success"
      />
      <Title
        tabIndex={-1}
        ref={focusOnMount}
        className="text-2xl font-semibold tracking-tight outline-none"
      >
        {isNew ? "Customer and service created" : "Service created"}
      </Title>
      <p className="mt-1.5 text-muted-foreground">
        {customer.displayName} · {customer.reference}
      </p>
      <div className="my-5 rounded-xl bg-soft p-4">
        <p className="text-base font-medium">{serviceLabels[service]}</p>
        <p className="mt-0.5 font-medium">
          {describePeriod(engagement).join(": ")}
        </p>
        <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
          {[
            engagement.reference,
            organization &&
              !organization.customerId &&
              organization.displayName,
            owner?.displayName ?? "Unassigned",
            accessModeLabels[customer.accessMode],
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <p className="font-semibold">Next step</p>
      <p className="mt-1 text-muted-foreground">
        {service === "cra_letter"
          ? "Review the notice and confirm its deadline."
          : nextSteps[customer.accessMode]}
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2.5 border-t pt-4">
        <ButtonLink
          href={customerHref(customer.id)}
          variant="outline"
          onClick={onLeave}
        >
          Customer 360
        </ButtonLink>
        <ButtonLink
          href={engagementHref(engagement.id)}
          variant="outline"
          onClick={onLeave}
        >
          Open case
        </ButtonLink>
        <ButtonLink href={intakeHref(engagement.id)} onClick={onLeave}>
          Start intake
          <ArrowRight data-icon="inline-end" />
        </ButtonLink>
      </div>
      {isFictional && (
        <p className="mt-4 text-xs text-muted-foreground">
          Demo only. No invitation or message was sent.
        </p>
      )}
    </div>
  );
}
