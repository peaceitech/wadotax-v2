"use client";

import { useState } from "react";
import {
  Link2,
  MonitorSmartphone,
  ShieldCheck,
  ShieldX,
  UserRoundPlus,
  UsersRound,
} from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { SelectField } from "@/components/shared/field";
import { CardSkeleton } from "@/components/shared/loading";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { dashboardHref, getBack } from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { channels } from "@/lib/constants";
import { channelLabels, toOptions } from "@/lib/labels";
import { isFictional } from "@/services";
import { Created } from "./created";
import { FindCustomer } from "./find-customer";
import { NewCustomer } from "./new-customer";
import { RadioCards } from "./radio-cards";
import { ServiceDialog } from "./service-dialog";
import { defaultVisit } from "./start-form";
import { Steps } from "./steps";
import styles from "./start.module.css";

const accessOptions = [
  {
    value: "staff_assisted",
    label: "Staff-assisted",
    hint: "Help by phone or in person. No account needed.",
    icon: UsersRound,
  },
  {
    value: "guest",
    label: "Guest link",
    hint: "Files are requested through a personal link.",
    icon: Link2,
  },
  {
    value: "registered",
    label: "Registered portal",
    hint: "The customer continues in their own account.",
    icon: MonitorSmartphone,
  },
];

/*
 * Starts a service for a returning or new customer. `service` chooses one in
 * advance. Nothing is saved before the review is confirmed.
 */
export function StartPage({ service, existingOnly }) {
  const { user, can, previousHref } = useStaff();
  const [search, setSearch] = useState("");
  const [visit, setVisit] = useState(defaultVisit);
  // The new customer form. Each opening has its own number, so that it starts
  // empty.
  const [form, setForm] = useState({ open: false, number: 0 });
  // Who the service is for: { key, service, customerId } or
  // { key, service, newCustomer, matches }. A new key starts a new draft.
  const [flow, setFlow] = useState(null);
  const [choosing, setChoosing] = useState(false);
  const [created, setCreated] = useState(null);

  if (created)
    return (
      <div className={styles.done}>
        <Created {...created} />
      </div>
    );

  const header = (
    <PageHeader
      title="Start service"
      detail={
        existingOnly
          ? "Find the customer who needs another service."
          : "Find a returning customer or register someone new."
      }
      back={null}
      start={false}
    >
      <ButtonLink
        variant="outline"
        href={getBack(previousHref, { href: dashboardHref }).href}
      >
        Cancel
      </ButtonLink>
    </PageHeader>
  );
  if (!user.data || !can("engagements.create"))
    return (
      <div className="mx-auto max-w-[1190px]">
        {header}
        {user.error ? (
          <ErrorNotice error={user.error} onRetry={user.reload} />
        ) : !user.data ? (
          <CardSkeleton label="Loading" />
        ) : (
          <Card>
            <EmptyState
              icon={ShieldX}
              title="Your role cannot start a service"
              description="Ask reception or a preparer to start it."
            />
          </Card>
        )}
      </div>
    );

  const begin = (next) => {
    setFlow(next);
    setChoosing(true);
  };
  const stop = () => setChoosing(false);
  // The same customer again continues the draft.
  const select = (customerId, forService = service) =>
    begin(
      flow?.customerId === customerId && flow.service === forService
        ? flow
        : {
            key: `${customerId} ${forService}`,
            customerId,
            service: forService,
          },
    );
  const closeForm = () => setForm({ ...form, open: false });
  const openForm = () => setForm({ open: true, number: form.number + 1 });
  const mayAdd = !existingOnly && can("customers.manage");

  return (
    <div className="mx-auto max-w-[1190px]">
      {header}
      <div className={styles.layout}>
        <div className={styles.main}>
          <Steps at={0} />
          {form.open ? (
            <NewCustomer
              key={form.number}
              search={search}
              onBack={closeForm}
              onSelect={({ id }) => {
                closeForm();
                select(id);
              }}
              onContinue={(newCustomer, matches) =>
                begin({
                  key: `new ${form.number} ${newCustomer.type}`,
                  service,
                  newCustomer,
                  matches,
                })
              }
            />
          ) : (
            <FindCustomer
              search={search}
              onSearch={setSearch}
              onSelect={({ id }) => select(id)}
              onCreate={mayAdd ? openForm : undefined}
            />
          )}
        </div>
        <div className={styles.side}>
          {mayAdd && !form.open && (
            <section className={styles.visit}>
              <h2>
                <span aria-hidden="true">
                  <UserRoundPlus />
                </span>
                First visit?
              </h2>
              <p>
                Create a customer record without requiring an online account.
              </p>
              <Button className="w-full" onClick={openForm}>
                <UserRoundPlus data-icon="inline-start" />
                New customer
              </Button>
            </section>
          )}
          <section>
            {mayAdd && (
              <RadioCards
                label="How will they continue?"
                value={visit.accessMode}
                onChange={(accessMode) => setVisit({ ...visit, accessMode })}
                options={accessOptions}
              >
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  For a new customer. Returning customers keep their access.
                </p>
              </RadioCards>
            )}
            <SelectField
              label="Contact channel"
              className={mayAdd ? "mt-4" : undefined}
              value={visit.channel}
              onChange={(channel) => setVisit({ ...visit, channel })}
              options={toOptions(channels, channelLabels)}
              hint="How they reached you this time."
            />
          </section>
        </div>
      </div>
      <p className="mt-4 flex gap-2 text-xs text-muted-foreground">
        <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
        <span>
          {isFictional && "Use fictional details only. Never enter a SIN. "}
          Verify identity before discussing a customer’s records.
        </span>
      </p>

      {flow && (
        <ServiceDialog
          key={flow.key}
          open={choosing}
          customerId={flow.customerId}
          newCustomer={flow.newCustomer}
          matches={flow.matches}
          service={flow.service}
          visit={visit}
          onVisit={(changes) => setVisit({ ...visit, ...changes })}
          onClose={stop}
          onChange={stop}
          onSwitch={select}
          onCustomerSaved={({ id }) => {
            setFlow({ ...flow, customerId: id });
            closeForm();
          }}
          onMatches={stop}
          onDone={(engagement, isNew) => setCreated({ engagement, isNew })}
        />
      )}
    </div>
  );
}
