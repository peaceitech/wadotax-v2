"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { Identity } from "@/components/shared/identity";
import { FormSkeleton } from "@/components/shared/loading";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { usesPeriod } from "@/lib/workflow/engagements";
import { customers, engagements, isFictional } from "@/services";
import { RecordList } from "./record-list";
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
  const { data, error, reload } = useRequest(
    async (signal) => ({
      customer: customerId
        ? await customers.get({ id: customerId }, { signal })
        : null,
    }),
    customerId ?? "new",
  );
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (!data || !user.data) return <FormSkeleton />;
  return (
    <StartForm
      existing={data.customer}
      initial={getInitialValues({
        customer: data.customer,
        name,
        service,
        user: user.data,
      })}
    />
  );
}

function StartForm({ existing, initial }) {
  const { openPanel, refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  // Kept when only the engagement fails, so a retry never adds them twice.
  const [created, setCreated] = useState(null);
  const customer = existing ?? created;
  const { register, control, handleSubmit, setValue, formState } = useForm({
    defaultValues: initial,
    resolver: createResolver(customer),
  });
  const values = useWatch({ control });
  const problem = (key) => formState.errors[key]?.message ?? error?.fields[key];

  const duplicates = useSameName(customer ? "" : values.displayName);
  const [checkedName, setCheckedName] = useState(null);
  const confirmed = checkedName === values.displayName;
  const period = values.service === "corporate_t2" ? "Fiscal period" : "Period";

  async function submit(form) {
    let owner = customer;
    const saved = await save(async () => {
      if (!owner) {
        owner = await customers.create(toCustomer(form));
        setCreated(owner);
      }
      return engagements.create(toEngagement(form, owner.id));
    });
    if (!saved) return;
    refresh();
    notify(`${saved.reference} created for ${owner.reference}`);
    openPanel({ kind: "engagement", engagementId: saved.id });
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

  return (
    <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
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
          {duplicates.length > 0 && (
            <div className="rounded-lg border border-warning/40 p-3">
              <p role="status" className="text-[13px] font-medium">
                Possible duplicate. Check the existing record first.
              </p>
              <RecordList
                label="Customers with the same name"
                items={duplicates.map((match) => ({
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
                      reference={match.reference}
                    />
                  ),
                }))}
              />
              <Label className="min-h-11 leading-snug font-normal">
                <Checkbox
                  checked={confirmed}
                  onCheckedChange={(checked) =>
                    setCheckedName(checked ? values.displayName : null)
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

      {error && <ErrorNotice error={error} />}
      <Button
        type="submit"
        className="w-full"
        disabled={duplicates.length > 0 && !confirmed}
        loading={saving}
      >
        {customer ? "Create engagement" : "Create customer & engagement"}
        <ArrowRight data-icon="inline-end" />
      </Button>
    </form>
  );
}

// Existing customers with this name, ignoring case and spacing.
function useSameName(displayName) {
  const term = useDebounced(displayName.trim().replace(/\s+/g, " "));
  const { data } = useRequest(
    async (signal) =>
      term
        ? customers.list({ search: term, limit: 100 }, { signal })
        : { items: [] },
    term,
  );
  return (data?.items ?? []).filter((item) =>
    isSameName(item.displayName, displayName),
  );
}
