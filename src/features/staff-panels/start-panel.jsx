"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "cn";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { Identity } from "@/components/shared/identity";
import { FormSkeleton } from "@/components/shared/loading";
import { RecordList } from "@/components/shared/record-list";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { engagementHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useDebounced } from "@/hooks/use-debounced";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import {
  accessModes,
  channels,
  customerTypes,
  languages,
  priorities,
} from "@/lib/constants";
import {
  accessModeLabels,
  channelLabels,
  customerTypeLabels,
  languageLabels,
  priorityLabels,
  serviceLabels,
  toOptions,
} from "@/lib/labels";
import { formatDate } from "@/lib/dates";
import { findDuplicate, usesPeriod } from "@/lib/workflow/engagements";
import { createCustomerSchema } from "@/lib/schemas";
import { customers, engagements, isFictional } from "@/services";
import { CustomerHints } from "./customer-picker";
import {
  createResolver,
  getInitialValues,
  getServices,
  getYears,
  isSameName,
  toCustomer,
  toEngagement,
} from "./start-form";

const accessHelp = {
  staff_assisted: "Staff guide the intake. No portal account is required.",
  guest: "The customer can send files using a personal link.",
  registered: "The customer can complete intake in the portal.",
};

// Starts work for an existing customer (customerId) or a new one.
export function StartPanel({ customerId, name, service }) {
  const { user } = useStaff();
  const { data, error, reload } = useRequest(async (signal) => {
    if (!customerId) return { customer: null, history: [] };
    const [customer, { items }] = await Promise.all([
      customers.get({ id: customerId }, { signal }),
      engagements.list(
        { customerId, includeClosed: true, limit: 100 },
        { signal },
      ),
    ]);
    return { customer, history: items };
  }, customerId ?? "new");
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (!data || !user.data) return <FormSkeleton />;
  return (
    <StartForm
      existing={data.customer}
      history={data.history}
      initial={getInitialValues({
        customer: data.customer,
        name,
        service,
        user: user.data,
      })}
    />
  );
}

const steps = { details: "1 · Service details", review: "2 · Review" };
const focusOnMount = (element) => element?.focus();

function StartForm({ existing, history, initial }) {
  const { openPanel, closePanel, refresh, notify } = useStaff();
  const router = useRouter();
  const { saving, error, save } = useSave();
  const [step, setStep] = useState(null);
  // Kept when only the engagement fails, so a retry never adds them twice.
  const [created, setCreated] = useState(null);
  const customer = existing ?? created;
  const { register, control, handleSubmit, setValue, formState } = useForm({
    defaultValues: initial,
    resolver: createResolver(customer),
  });
  const values = useWatch({ control });
  const problem = (key) => formState.errors[key]?.message ?? error?.fields[key];
  const period = values.service === "corporate_t2" ? "Fiscal period" : "Period";

  const { matches, checking, checkError, recheck } = useMatches(
    customer ? null : values,
  );
  // Holds the matches that staff ruled out. A new match asks again.
  const matchKey = matches.map(({ id }) => id).join();
  const [ruledOut, setRuledOut] = useState("");
  const confirmed = matchKey === ruledOut;
  const existingWork = findDuplicate(
    history,
    toEngagement(values, customer?.id),
  );
  const blocked = !confirmed || Boolean(existingWork) || Boolean(checkError);
  const reviewing = step === "review" && !blocked;

  async function submit(form) {
    if (!reviewing) return setStep("review");
    let owner = customer;
    const saved = await save(async (options) => {
      if (!owner) {
        owner = await customers.create(toCustomer(form), options);
        setCreated(owner);
      }
      return engagements.create(toEngagement(form, owner.id), options);
    });
    if (!saved) return setStep("details");
    refresh();
    closePanel();
    notify(`${saved.reference} created for ${owner.reference}`);
    router.push(engagementHref(saved.id));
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
      {(attributes) => <Input {...attributes} {...register(key)} type="date" />}
    </Field>
  );

  const rail = (
    <ol aria-label="Steps" className="flex gap-5 text-[13px] font-medium">
      {Object.entries(steps).map(([key, label]) => {
        const current = (key === "review") === reviewing;
        return (
          <li
            key={key}
            aria-current={current ? "step" : undefined}
            className={cn(
              "border-b-2 border-transparent py-1.5 text-muted-foreground",
              current && "border-primary text-foreground",
            )}
          >
            {label}
          </li>
        );
      })}
    </ol>
  );

  if (reviewing)
    return (
      <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
        {rail}
        <Review values={values} customer={customer} period={period} />
        {error && <ErrorNotice error={error} />}
        <div className="flex justify-between gap-3 border-t pt-4">
          <Button
            variant="ghost"
            disabled={saving}
            onClick={() => setStep("details")}
          >
            <ArrowLeft data-icon="inline-start" />
            Change details
          </Button>
          <Button type="submit" loading={saving} disabled={checking}>
            <Check data-icon="inline-start" />
            {customer ? "Create engagement" : "Create customer & engagement"}
          </Button>
        </div>
      </form>
    );

  return (
    <form
      className="space-y-4 outline-none"
      onSubmit={handleSubmit(submit)}
      noValidate
      tabIndex={-1}
      // Back from the review, or after a failed save.
      ref={step ? focusOnMount : undefined}
    >
      {rail}
      <Button
        variant="ghost"
        size="sm"
        className="-ml-3"
        onClick={() =>
          openPanel({
            kind: "choose-customer",
            title: "Start service",
            service: initial.service,
          })
        }
      >
        <ArrowLeft data-icon="inline-start" />
        Find a different customer
      </Button>
      {isFictional && (
        <p className="rounded-lg bg-info-surface/60 p-3.5 text-[13px] leading-relaxed dark:bg-info-surface/40">
          Use fictional details only. Never enter a SIN. Nothing is sent, and
          changes are lost on refresh.
        </p>
      )}

      {customer ? (
        <div className="rounded-xl bg-soft p-4">
          <Identity
            name={customer.displayName}
            reference={`${customer.reference} · ${accessModeLabels[customer.accessMode]}`}
          />
        </div>
      ) : (
        <>
          <Field label="Customer name" error={problem("displayName")}>
            {(attributes) => (
              <Input
                {...attributes}
                {...register("displayName")}
                maxLength={75}
                autoComplete="off"
                placeholder="Full name"
              />
            )}
          </Field>
          <div className="grid gap-4 min-[400px]:grid-cols-2">
            <Field label="Phone (optional)" error={problem("phone")}>
              {(attributes) => (
                <Input
                  {...attributes}
                  {...register("phone")}
                  type="tel"
                  maxLength={12}
                  autoComplete="off"
                  placeholder="416-555-0100"
                />
              )}
            </Field>
            <Field label="Email (optional)" error={problem("email")}>
              {(attributes) => (
                <Input
                  {...attributes}
                  {...register("email")}
                  type="email"
                  autoComplete="off"
                  placeholder="name@example.com"
                />
              )}
            </Field>
          </div>
          {/* Without this check a duplicate could be created unnoticed. */}
          {checkError && <ErrorNotice error={checkError} onRetry={recheck} />}
          {matches.length > 0 && (
            <div className="rounded-lg border border-warning/40 p-3">
              <p role="status" className="text-[13px] font-medium">
                Possible duplicate. Check the existing record first.
              </p>
              <RecordList
                label="Possible matches"
                items={matches.map((match) => ({
                  id: match.id,
                  onSelect: () =>
                    openPanel({
                      kind: "start",
                      customerId: match.id,
                      service: values.service,
                    }),
                  content: (
                    <Identity
                      name={match.displayName}
                      reference={<CustomerHints customer={match} />}
                    />
                  ),
                }))}
              />
              <Label className="min-h-11 leading-snug font-normal">
                <Checkbox
                  checked={confirmed}
                  onCheckedChange={(checked) =>
                    setRuledOut(checked ? matchKey : "")
                  }
                />
                I checked that this is a different customer.
              </Label>
            </div>
          )}
          <div className="grid gap-4 min-[400px]:grid-cols-2">
            {select("type", {
              label: "Customer type",
              options: toOptions(customerTypes, customerTypeLabels),
              onChange: (type) => {
                setValue("type", type);
                const services = getServices(type);
                if (!services.includes(values.service))
                  setValue("service", services[0]);
              },
            })}
            {select("preferredLanguage", {
              label: "Preferred language",
              options: toOptions(languages, languageLabels),
            })}
          </div>
          {select("accessMode", {
            label: "How will the customer participate?",
            options: toOptions(accessModes, accessModeLabels),
            hint: accessHelp[values.accessMode],
          })}
        </>
      )}

      <div className="grid gap-4 min-[400px]:grid-cols-2">
        {select("service", {
          label: "Service",
          options: toOptions(
            getServices(customer?.type ?? values.type),
            serviceLabels,
          ),
        })}
        {select("taxYear", {
          label: values.service === "personal_t1" ? "Tax year" : "Service year",
          options: getYears().map((year) => ({
            value: year,
            label: String(year),
          })),
        })}
        {usesPeriod(values.service) && (
          <>
            {date("periodStart", `${period} start`)}
            {date("periodEnd", `${period} end`)}
            <p className="-mt-2 text-xs text-muted-foreground min-[400px]:col-span-2">
              Leave both dates empty if the period is not confirmed.
            </p>
          </>
        )}
        {select("channel", {
          label: "First contact",
          options: toOptions(channels, channelLabels),
        })}
        {date("dueOn", "Next action due")}
      </div>
      {select("priority", {
        label: "Priority",
        options: toOptions(priorities, priorityLabels),
        hint:
          values.service === "cra_letter" &&
          "Confirm the deadline on the notice itself.",
      })}

      {existingWork && (
        <div className="rounded-lg border border-warning/40 p-3 text-[13px]">
          <p role="status" className="font-medium">
            {customer.displayName} already has {existingWork.reference} for this
            {existingWork.closedAt && ", and it is completed"}.
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {values.service === "personal_t1"
              ? "There is one original T1 for each customer and tax year."
              : "There is one for each period."}
          </p>
          <Button
            size="sm"
            variant="outline"
            className="mt-3"
            onClick={() => {
              closePanel();
              router.push(engagementHref(existingWork.id));
            }}
          >
            Open existing work
          </Button>
        </div>
      )}
      {error && <ErrorNotice error={error} />}
      <Button type="submit" className="w-full" disabled={blocked}>
        Review
        <ArrowRight data-icon="inline-end" />
      </Button>
    </form>
  );
}

// The choices in words, before anything is created.
function Review({ values, customer, period }) {
  const details = [
    [
      "Customer",
      customer
        ? `${customer.displayName} · ${customer.reference}`
        : `${values.displayName} · New customer`,
    ],
    [
      "How they take part",
      accessModeLabels[customer?.accessMode ?? values.accessMode],
    ],
    ["Service", `${serviceLabels[values.service]} · ${values.taxYear}`],
    usesPeriod(values.service) && [
      period,
      values.periodStart
        ? `${formatDate(values.periodStart, { dateStyle: "medium" })} to ${formatDate(values.periodEnd, { dateStyle: "medium" })}`
        : "Not confirmed yet",
    ],
    ["First contact", channelLabels[values.channel]],
    [
      "Next action due",
      values.dueOn
        ? formatDate(values.dueOn, { dateStyle: "medium" })
        : "No date",
    ],
    ["Priority", priorityLabels[values.priority]],
  ].filter(Boolean);
  return (
    <section className="outline-none" tabIndex={-1} ref={focusOnMount}>
      <h3 className="font-semibold">Check before creating</h3>
      <dl className="mt-2 divide-y text-[13px]">
        {details.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-6 py-2.5">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right font-medium wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/*
 * Existing customers with the same name, phone or email as a new one. A match
 * on phone or email can be a relative, so staff decide.
 */
function useMatches(values) {
  const { displayName = "", phone = "", email = "" } = values ?? {};
  const { shape } = createCustomerSchema;
  const isComplete = (key, text) => text && shape[key].safeParse(text).success;
  const current = [
    displayName.trim().replace(/\s+/g, " "),
    isComplete("phone", phone.trim()) ? phone.trim() : "",
    isComplete("email", email.trim()) ? email.trim() : "",
  ];
  const key = JSON.stringify(current);
  const settled = useDebounced(key);
  const { status, data, error, reload } = useRequest(async (signal) => {
    const [name, ...addresses] = JSON.parse(settled);
    const find = async (search) =>
      search
        ? (await customers.list({ search, limit: 100 }, { signal })).items
        : [];
    const [named, ...others] = await Promise.all(
      [name, ...addresses].map(find),
    );
    const found = [
      ...named.filter((item) => isSameName(item.displayName, name)),
      ...others.flat(),
    ];
    return [...new Map(found.map((item) => [item.id, item])).values()];
  }, settled);
  return {
    matches: data ?? [],
    checking: key !== settled || status === "loading",
    checkError: error,
    recheck: reload,
  };
}
