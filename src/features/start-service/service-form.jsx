"use client";

import {
  ArrowRight,
  BookOpen,
  Building2,
  Calculator,
  Files,
  Mail,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import { Controller } from "react-hook-form";
import { ButtonLink } from "@/components/shared/button-link";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { Notice } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { engagementHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { accessModes, channels, priorities } from "@/lib/constants";
import {
  accessModeLabels,
  channelLabels,
  priorityLabels,
  serviceLabels,
  toOptions,
} from "@/lib/labels";
import { usesPeriod } from "@/lib/workflow/engagements";
import { RadioCards } from "./radio-cards";
import {
  getPriority,
  getServices,
  getYears,
  SELF,
  UNASSIGNED,
} from "./start-form";
import { showStep } from "./steps";
import styles from "./start.module.css";

const icons = {
  personal_t1: UserRound,
  corporate_t2: Building2,
  gst_hst: Calculator,
  bookkeeping: BookOpen,
  cra_letter: Mail,
  form: Files,
};
// The two dates of a period are checked together.
const dateRules = {
  periodStart: { deps: "periodEnd" },
  periodEnd: { deps: "periodStart" },
};

// The first of the two steps in ServiceDialog.
export function ServiceForm({
  form,
  values,
  person,
  customer,
  links,
  staff,
  user,
  visit,
  onVisit,
  existingWork,
  error,
  backLabel,
  onBack,
  onSwitch,
}) {
  const { can, closePanel } = useStaff();
  const { register, control, setValue, formState } = form;
  const problem = (key) =>
    formState.errors[key]?.message ??
    error?.fields[key === "taxpayer" ? "organizationId" : key];
  const { service } = values;
  const isCompany = person.type === "corporation";
  const withPeriod = usesPeriod(service);
  const isT2 = service === "corporate_t2";

  // Only companies that staff verified. Being linked is not authority.
  const linked = isCompany ? [] : (links?.organizations ?? []);
  const verified = linked.filter((item) => item.mayStart);
  const getDefaultTaxpayer = (next) => {
    if (next !== "corporate_t2" || isCompany) return SELF;
    return verified.length === 1 ? verified[0].organization.id : "";
  };
  const chosen = verified.find(
    ({ organization }) => organization.id === values.taxpayer,
  )?.organization;
  const separate = withPeriod && chosen?.customerId ? chosen : null;
  const noAuthority = isT2 && !isCompany && !verified.length;

  function chooseService(next) {
    setValue("taxpayer", getDefaultTaxpayer(next));
    setValue("priority", getPriority(next));
    setValue("service", next, { shouldValidate: formState.isSubmitted });
  }

  const select = (key, props) => (
    <Controller
      name={key}
      control={control}
      render={({ field }) => (
        <SelectField
          value={field.value}
          onChange={field.onChange}
          error={problem(key)}
          {...props}
        />
      )}
    />
  );
  const date = (key, label) => (
    <Field label={label} error={problem(key)}>
      {(attributes) => (
        <Input {...attributes} {...register(key, dateRules[key])} type="date" />
      )}
    </Field>
  );

  const mayAssign = can("engagements.reassign");
  const mayPrioritize =
    can("engagements.set_priority") || service === "cra_letter";
  const unit = withPeriod ? "period" : "tax year";

  return (
    <div className="mt-4 space-y-4 outline-none" tabIndex={-1} ref={showStep}>
      <RadioCards
        label="Service"
        hideLabel
        layout="tiles"
        value={service}
        onChange={chooseService}
        error={problem("service")}
        options={getServices(person.type).map((value) => ({
          value,
          label: serviceLabels[value],
          icon: icons[value],
        }))}
      />

      {noAuthority ? (
        <Notice icon={ShieldAlert} tone="blocked">
          {linked.length
            ? `Authority is not verified for ${linked.map(({ organization }) => organization.displayName).join(", ")}, so a T2 cannot start yet. Ask a supervisor to verify it.`
            : "No company is linked to this person. Register the company as a customer, or ask a supervisor to review who may act for it."}
        </Notice>
      ) : (
        withPeriod &&
        verified.length > 0 &&
        select("taxpayer", {
          label: "Taxpayer",
          placeholder: "Select a company",
          options: [
            ...(isT2 ? [] : [{ value: SELF, label: person.displayName }]),
            ...verified.map(({ organization }) => ({
              value: organization.id,
              label: `${organization.displayName} · ${organization.reference}`,
            })),
          ],
        })
      )}
      {separate && (
        <div className={styles.alert}>
          <p>
            {separate.displayName} has its own customer record, and its services
            belong there.
          </p>
          <Button
            size="sm"
            variant="outline"
            className="mt-2.5"
            onClick={() => onSwitch(separate.customerId, service)}
          >
            Continue on that record
            <ArrowRight data-icon="inline-end" />
          </Button>
        </div>
      )}

      {service && !noAuthority && !separate && (
        <div className="grid gap-4 min-[500px]:grid-cols-2">
          {withPeriod && (
            <>
              {date("periodStart", isT2 ? "Fiscal start" : "Period start")}
              {date("periodEnd", isT2 ? "Fiscal end" : "Period end")}
              <p className="-mt-2 text-xs leading-relaxed text-muted-foreground min-[500px]:col-span-2">
                {isT2
                  ? "Enter the company’s own fiscal dates."
                  : "Leave both dates empty if the period is not known yet."}{" "}
                A preparer confirms the period before any deadline relies on it.
              </p>
            </>
          )}
          {/* A period belongs to the year in which it ends. */}
          {!isT2 &&
            !(withPeriod && values.periodEnd) &&
            select("taxYear", {
              label: service === "personal_t1" ? "Tax year" : "Service year",
              options: getYears().map((year) => ({
                value: year,
                label: String(year),
              })),
              hint:
                service === "personal_t1" &&
                "Employment, self-employment and rideshare income go in this one return.",
            })}
          <SelectField
            label="Access mode"
            value={customer?.accessMode ?? visit.accessMode}
            disabled={Boolean(customer)}
            onChange={(accessMode) => onVisit({ accessMode })}
            options={toOptions(accessModes, accessModeLabels)}
            hint={customer && "Set for all of this customer’s services."}
          />
          <SelectField
            label="Contact channel"
            value={visit.channel}
            onChange={(channel) => onVisit({ channel })}
            options={toOptions(channels, channelLabels)}
            error={problem("intakeChannel")}
          />
          {select("assignedTo", {
            label: "Assigned to",
            options: [
              ...staff
                .filter(
                  ({ id, active }) => active && (mayAssign || id === user.id),
                )
                .map(({ id, displayName }) => ({
                  value: id,
                  label: displayName,
                })),
              { value: UNASSIGNED, label: "Unassigned" },
            ],
            hint: !mayAssign && "Your role cannot assign work to others.",
          })}
          {date("dueOn", "Next action due")}
          {select("priority", {
            label: "Priority",
            disabled: !mayPrioritize,
            options: toOptions(priorities, priorityLabels),
            hint:
              service === "cra_letter"
                ? "Confirm the deadline on the notice itself."
                : !mayPrioritize && "Your role cannot change priority.",
          })}
        </div>
      )}

      {existingWork && (
        <div className={styles.alert}>
          <p role="status" className="font-medium">
            {existingWork.closedAt
              ? `${existingWork.reference} for this ${unit} is already completed.`
              : `This customer already has ${existingWork.reference} for this ${unit}.`}
          </p>
          <p className="mt-0.5 text-muted-foreground">
            {service !== "personal_t1"
              ? "There is one case for each period."
              : existingWork.closedAt
                ? "The original return stays as it is. Review it before asking a supervisor about an adjustment."
                : "There is one original T1 for each customer and tax year."}
          </p>
          <ButtonLink
            size="sm"
            variant="outline"
            className="mt-2.5"
            href={engagementHref(existingWork.id)}
            onClick={closePanel}
          >
            Open existing case
            <ArrowRight data-icon="inline-end" />
          </ButtonLink>
        </div>
      )}
      {error && <ErrorNotice error={error} />}
      <div className="flex justify-end gap-2.5 border-t pt-4">
        <Button variant="ghost" onClick={onBack}>
          {backLabel}
        </Button>
        <Button
          type="submit"
          disabled={Boolean(existingWork || noAuthority || separate)}
        >
          Review service
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </div>
  );
}
