"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { SegmentedControl } from "@/components/shared/segmented-control";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDebounced } from "@/hooks/use-debounced";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { useStaff } from "@/features/staff-shell/staff-context";
import { languages } from "@/lib/constants";
import { contactChannelLabels, languageLabels, toOptions } from "@/lib/labels";
import { customers } from "@/services";
import { CustomerRow } from "./customer-row";
import {
  contactOptions,
  getNewCustomerValues,
  newCustomerResolver,
  toDetails,
  toNewCustomer,
} from "./start-form";
import styles from "./start.module.css";

const focusOnMount = (element) => element?.focus();

/*
 * The basics of a new customer. Nothing is saved here: `onContinue` receives
 * the details and the possible matches that staff ruled out.
 */
export function NewCustomer({ search, onBack, onSelect, onContinue }) {
  const { revision, user } = useStaff();
  const { register, control, handleSubmit, setValue, formState, getValues } =
    useForm({
      defaultValues: {
        ...getNewCustomerValues(search),
        ...(user.data?.defaultLanguage && {
          preferredLanguage: user.data.defaultLanguage,
        }),
      },
      resolver: newCustomerResolver,
    });
  const values = useWatch({ control });
  const problem = (key) => formState.errors[key]?.message;
  const { saving: checking, save } = useSave();

  // Existing customers who share a detail. Changed details drop both the old
  // matches and the confirmation that belonged to them.
  const details = JSON.stringify(toDetails(values));
  const settled = useDebounced(details);
  const lookup = useRequest(
    (signal) => customers.findMatches(JSON.parse(settled), { signal }),
    `${settled} ${revision}`,
  );
  const matches = details === settled ? (lookup.data?.items ?? []) : [];
  const review = JSON.stringify([details, matches.map(({ id }) => id)]);
  const [ruledOut, setRuledOut] = useState(null);

  // Asks again, so that a quick click cannot overtake the check above.
  async function submit(form) {
    const found = await save(() => customers.findMatches(toDetails(form)));
    // The check above then shows why this one failed.
    if (!found) return lookup.reload();
    // Typing while the check runs asks for another look.
    if (JSON.stringify(toDetails(getValues())) !== details) return;
    const ids = found.items.map(({ id }) => id);
    if (ids.length && JSON.stringify([details, ids]) !== ruledOut)
      return lookup.reload();
    onContinue(toNewCustomer(form), ids);
  }

  const text = (key, label, props) => (
    <Field label={label} error={problem(key)}>
      {(attributes) => (
        <Input
          {...attributes}
          {...register(key)}
          autoComplete="off"
          maxLength={75}
          {...props}
        />
      )}
    </Field>
  );
  const select = (key, label, options) => (
    <Controller
      name={key}
      control={control}
      // The preferred contact decides which address is required.
      rules={{ deps: ["phone", "email"] }}
      render={({ field }) => (
        <SelectField
          label={label}
          value={field.value}
          onChange={field.onChange}
          options={options}
          error={problem(key)}
        />
      )}
    />
  );
  const byEmail = values.preferredChannel === "email";

  return (
    <form onSubmit={handleSubmit(submit)} noValidate>
      <div className={styles.heading}>
        <h2 tabIndex={-1} ref={focusOnMount}>
          New customer
        </h2>
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft data-icon="inline-start" />
          Search again
        </Button>
      </div>
      <p className="mt-1.5 mb-4 text-muted-foreground">
        Collect only the basics here. Tax details come later.
      </p>
      <SegmentedControl
        label="Customer type"
        value={values.type}
        onChange={(type) => setValue("type", type)}
        options={[
          { value: "individual", label: "Person" },
          { value: "corporation", label: "Company" },
        ]}
      />
      <div className="mt-4 grid gap-4 min-[551px]:grid-cols-2">
        {values.type === "corporation" ? (
          <div className="min-[551px]:col-span-2">
            {text("companyName", "Legal company name")}
          </div>
        ) : (
          <>
            {text("firstName", "First name")}
            {text("lastName", "Last name")}
          </>
        )}
        {select(
          "preferredLanguage",
          "Preferred language",
          toOptions(languages, languageLabels),
        )}
        {select(
          "preferredChannel",
          "Preferred contact",
          toOptions(contactOptions, contactChannelLabels),
        )}
        {text("phone", byEmail ? "Phone (optional)" : "Phone", {
          type: "tel",
          maxLength: 24,
          placeholder: "416-555-0100",
        })}
        {text("email", byEmail ? "Email" : "Email (optional)", {
          type: "email",
          placeholder: "name@example.com",
        })}
      </div>

      {matches.length > 0 && (
        <section aria-label="Possible matches" className={styles.alert}>
          <p role="status" className="font-medium">
            Possible existing customer
          </p>
          <p className="mb-2 text-muted-foreground">
            Select an existing record, or confirm that this is someone else.
            Relatives may share a phone.
          </p>
          <ul className="divide-y border-y">
            {matches.map((customer) => (
              <li key={customer.id}>
                <CustomerRow customer={customer} onSelect={onSelect} />
              </li>
            ))}
          </ul>
          <Label className="mt-1 min-h-11 leading-snug font-normal">
            <Checkbox
              checked={ruledOut === review}
              onCheckedChange={(checked) =>
                setRuledOut(checked ? review : null)
              }
            />
            I checked these matches. This is a different customer.
          </Label>
        </section>
      )}
      {/* Without this check a duplicate could be created unnoticed. */}
      {lookup.error && (
        <ErrorNotice
          error={lookup.error}
          onRetry={lookup.reload}
          className="mt-4"
        />
      )}

      <p className="mt-4 flex gap-2 text-xs text-muted-foreground">
        <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
        Contact preferences do not give permission to send messages.
      </p>
      <div className="mt-5 flex justify-end border-t pt-4">
        <Button
          type="submit"
          loading={checking}
          disabled={matches.length > 0 && ruledOut !== review}
        >
          Choose service
          <ArrowRight data-icon="inline-end" />
        </Button>
      </div>
    </form>
  );
}
