"use client";

import { useState } from "react";
import { Lock, PenLine } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { ErrorNotice } from "@/components/shared/error-notice";
import { FormDialog } from "@/components/shared/form-dialog";
import { Identity } from "@/components/shared/identity";
import { FormSkeleton } from "@/components/shared/loading";
import { Notice } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { contactBlockLabels, languageLabels } from "@/lib/labels";
import { findDuplicate } from "@/lib/workflow/engagements";
import { customers, engagements, relationships, staffUsers } from "@/services";
import { Review } from "./review";
import { ServiceForm } from "./service-form";
import {
  createServiceResolver,
  getServiceValues,
  toEngagement,
} from "./start-form";
import { Steps } from "./steps";
import styles from "./start.module.css";

async function load(customerId, signal) {
  const [staff, customer, work, links] = await Promise.all([
    staffUsers.list({}, { signal }),
    ...(customerId
      ? [
          customers.get({ id: customerId }, { signal }),
          engagements.list(
            { customerId, includeClosed: true, limit: 100 },
            { signal },
          ),
          relationships.list({ customerId }, { signal }),
        ]
      : []),
  ]);
  return {
    staff: staff.items,
    customer: customer ?? null,
    history: work?.items ?? [],
    links: links ?? null,
  };
}

/*
 * The service and review steps, for every way of starting work.
 *   customerId              a returning customer, or
 *   newCustomer, matches    someone who is saved together with the service
 *   visit, onVisit          { accessMode, channel }, shared with the page
 *   onClose                 back to the customer. The draft is kept
 *   onChange                choose another customer
 *   onSwitch(id, service)   continue on a company's own record
 *   onCustomerSaved, onMatches, onDone(engagement, isNew)
 * Give it a new `key` for another customer, so that no draft carries over.
 */
export function ServiceDialog({
  open,
  customerId,
  newCustomer,
  matches,
  service,
  visit,
  onVisit,
  backLabel = "Back",
  onClose,
  onChange,
  onSwitch,
  onCustomerSaved,
  onMatches,
  onDone,
}) {
  const { user, revision, refresh } = useStaff();
  const [step, setStep] = useState("service");
  const { saving, error, save } = useSave();
  const request = useRequest(
    (signal) => load(customerId, signal),
    `${customerId} ${revision}`,
    { keepPrevious: true },
  );
  const { customer, history, links, staff } = request.data ?? {};
  const person = customer ?? newCustomer;

  const context = {
    customer: { id: customer?.id, type: person?.type },
    ownOrganizationId: links?.company?.id ?? null,
    channel: visit.channel,
  };
  const form = useForm({
    defaultValues: getServiceValues({ service, userId: user.data.id }),
    resolver: createServiceResolver(context),
  });
  const values = useWatch({ control: form.control });
  const engagement = toEngagement(values, context);
  const existingWork = history && findDuplicate(history, engagement);

  // A message from the server is about the values it was sent.
  const describe = (draft) =>
    JSON.stringify([
      toEngagement(draft, context).taxYear,
      draft,
      visit.channel,
    ]);
  const [refused, setRefused] = useState(null);
  const serverError = refused === describe(values) ? error : null;

  const leave = (action) => {
    if (saving) return;
    setStep("service");
    action();
  };

  async function submit(draft) {
    if (step === "service") return setStep("review");
    let owner = customer;
    let failure = null;
    const saved = await save(async (options) => {
      try {
        if (!owner) {
          owner = await customers.create(
            {
              ...newCustomer,
              accessMode: visit.accessMode,
              firstChannel: visit.channel,
              reviewedMatches: matches,
            },
            options,
          );
          // Kept when only the service fails, so that a retry never adds the
          // person twice.
          onCustomerSaved(owner);
        }
        return await engagements.create(
          toEngagement(draft, { ...context, customer: owner }),
          options,
        );
      } catch (problem) {
        failure = problem;
        throw problem;
      }
    });
    if (saved) {
      refresh();
      return onDone(saved, Boolean(newCustomer));
    }
    if (!failure) return;
    // Someone may have added the same work or person. Show what exists now.
    if (failure.code === "conflict" || owner !== customer) refresh();
    if (failure.fields?.matches) {
      setStep("service");
      return onMatches();
    }
    setRefused(describe(draft));
    if (Object.keys(failure.fields ?? {}).length) setStep("service");
  }

  const reviewing = step === "review" && !existingWork;
  return (
    <FormDialog
      open={open}
      title={reviewing ? "Review and confirm" : "Choose a service"}
      size="large"
      onClose={() => leave(onClose)}
    >
      {request.error ? (
        <ErrorNotice error={request.error} onRetry={request.reload} />
      ) : !request.data ? (
        <FormSkeleton />
      ) : (
        <form
          className={styles.inDialog}
          onSubmit={form.handleSubmit(submit, () => setStep("service"))}
          noValidate
        >
          <Steps at={reviewing ? 2 : 1} />
          <div className="flex items-center justify-between gap-3 rounded-[11px] bg-soft px-3.5 py-3">
            <Identity
              name={person.displayName}
              reference={`${customer?.reference ?? "New customer"} · ${languageLabels[person.preferredLanguage]}`}
            />
            <Button
              variant="ghost"
              size="sm"
              className="-mr-2 text-info"
              disabled={saving}
              onClick={() => leave(onChange)}
            >
              <PenLine data-icon="inline-start" />
              Change
              <span className="sr-only"> customer</span>
            </Button>
          </div>
          {customer?.contactRestricted && (
            <Notice icon={Lock} tone="blocked" className="mt-3">
              {contactBlockLabels.restricted}
            </Notice>
          )}
          {reviewing ? (
            <Review
              engagement={engagement}
              customer={customer}
              newCustomer={newCustomer}
              accessMode={customer?.accessMode ?? visit.accessMode}
              staff={staff}
              links={links}
              error={serverError}
              saving={saving}
              onBack={() => setStep("service")}
            />
          ) : (
            <ServiceForm
              form={form}
              values={values}
              person={person}
              customer={customer}
              links={links}
              staff={staff}
              user={user.data}
              visit={visit}
              onVisit={onVisit}
              existingWork={existingWork}
              error={serverError}
              backLabel={backLabel}
              onBack={() => leave(onClose)}
              onSwitch={onSwitch}
            />
          )}
        </form>
      )}
    </FormDialog>
  );
}
