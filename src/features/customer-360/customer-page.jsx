"use client";

import { useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BriefcaseBusiness,
  ChevronLeft,
  ChevronRight,
  Files,
  LayoutGrid,
  LockKeyhole,
  MessagesSquare,
  UserRoundSearch,
  Users,
  Wallet,
} from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { Notice } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  DIRECTORY,
  emptyDirectory,
} from "@/features/customers/directory-state";
import { Booked } from "@/features/appointments/booked";
import { Documents } from "@/features/documents/documents";
import { FileEntries } from "@/features/documents/file-entries";
import { Releases } from "@/features/documents/releases";
import { customerHref, customersHref } from "@/features/staff-shell/navigation";
import { useStaff } from "@/features/staff-shell/staff-context";
import { getListState } from "@/hooks/use-list-state";
import { useRequest } from "@/hooks/use-request";
import { messageChannels } from "@/lib/constants";
import { contactBlockLabels } from "@/lib/labels";
import { customers, engagements } from "@/services";
import { Activity } from "./activity";
import { Billing } from "./billing";
import { ContactDialog } from "./contact-dialog";
import { CustomerActions } from "./customer-actions";
import { CustomerDetails } from "./customer-details";
import { CustomerHeader } from "./customer-header";
import { FollowUps } from "./follow-ups";
import { Messages } from "./messages";
import { NextStep } from "./next-step";
import { LinkedRecords, Relationships } from "./relationships";
import { CompletedWork, OpenWork, Tickets } from "./services";
import styles from "./customer.module.css";

const tabs = [
  ["overview", "Overview", LayoutGrid],
  ["services", "Services", BriefcaseBusiness],
  ["documents", "Documents", Files],
  ["messages", "Messages", MessagesSquare],
  ["billing", "Billing", Wallet],
  ["relationships", "Relationships", Users],
];

// Everything about one customer. The key starts again for each customer, so
// nothing typed or loaded for one can appear under another.
export function CustomerPage({ customerId }) {
  return <CustomerRecord key={customerId} customerId={customerId} />;
}

function CustomerRecord({ customerId }) {
  const { revision } = useStaff();
  const { data, error, reload } = useRequest(
    async (signal) => {
      const [customer, work] = await Promise.all([
        customers.get({ id: customerId }, { signal }),
        engagements.list(
          { customerId, includeClosed: true, limit: 100 },
          { signal },
        ),
      ]);
      return { customer, work: work.items };
    },
    `${customerId} ${revision}`,
    { keepPrevious: true },
  );

  return (
    <div className={styles.page}>
      <Crumbs customerId={customerId} found={error?.code !== "not_found"} />
      {error?.code === "not_found" ? (
        <Card>
          <EmptyState
            icon={UserRoundSearch}
            title="Customer not found"
            description="This address does not match a customer. Search the directory by name or customer ID."
            action={
              <ButtonLink variant="outline" href={customersHref}>
                Open the directory
              </ButtonLink>
            }
          />
        </Card>
      ) : error ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : data ? (
        <Record {...data} />
      ) : (
        <div className="space-y-4">
          <CardSkeleton label="Loading customer" />
          <CardSkeleton label="Loading services" />
        </div>
      )}
    </div>
  );
}

function Record({ customer, work }) {
  const requested = useSearchParams().get("tab");
  const tab = tabs.some(([id]) => id === requested) ? requested : "overview";
  // What is open: a dialog, an inline form or the calendar. One at a time.
  const [surface, setSurface] = useState(null);
  const [channel, setChannel] = useState(
    messageChannels.includes(customer.preferredChannel)
      ? customer.preferredChannel
      : "whatsapp",
  );
  const [drafts, setDrafts] = useState({});
  const openWork = work.filter((item) => !item.closedAt);
  const close = () => setSurface(null);

  function showTab(next) {
    close();
    const query = next === "overview" ? "" : `?tab=${next}`;
    window.history.replaceState(null, "", customerHref(customer.id) + query);
  }
  function act(name, values) {
    if (!messageChannels.includes(name)) return setSurface({ name, ...values });
    setChannel(name);
    showTab("messages");
  }

  // A new tab starts at its top, just below the fixed header.
  const header = useRef(null);
  const bar = useRef(null);
  const shown = useRef(tab);
  useLayoutEffect(() => {
    if (shown.current === tab) return;
    shown.current = tab;
    const hidden =
      header.current.getBoundingClientRect().bottom -
      bar.current.getBoundingClientRect().top;
    if (hidden > 0) window.scrollBy(0, -hidden - 8);
  }, [tab]);

  const shared = { customer, work, openWork, surface, act, close };
  return (
    <>
      <CustomerHeader
        {...shared}
        ref={header}
        messaging={tab === "messages" ? channel : null}
      />
      {customer.contactRestricted && (
        <Notice icon={LockKeyhole} tone="blocked" className="mt-3">
          {contactBlockLabels.restricted}
        </Notice>
      )}
      <Tabs value={tab} onValueChange={showTab} className="gap-0">
        <TabsList ref={bar} variant="underline" className={styles.tabs}>
          {tabs.map(([id, label, Icon]) => (
            <TabsTrigger key={id} value={id} className={styles.tab}>
              <Icon />
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <div className={styles.columns}>
          {tabs.map(([id]) => (
            <TabsContent key={id} value={id} className={styles.stack}>
              {id === "overview" && (
                <>
                  <NextStep item={openWork[0]} />
                  <FollowUps customerId={customer.id} />
                  <OpenWork
                    items={openWork}
                    onMore={() => showTab("services")}
                  />
                  <CustomerActions customerId={customer.id} />
                  <Booked customer={customer} openWork={openWork} />
                  <Activity {...shared} />
                </>
              )}
              {id === "services" && (
                <>
                  <OpenWork items={openWork} />
                  <Tickets customer={customer} openWork={openWork} />
                  <CompletedWork work={work} />
                </>
              )}
              {id === "documents" && (
                <>
                  <Documents
                    customer={customer}
                    onRequest={() => act("file_request")}
                  />
                  <FileEntries customerId={customer.id} />
                  <Releases customerId={customer.id} />
                </>
              )}
              {id === "messages" && (
                <Messages
                  {...shared}
                  channel={channel}
                  onChannel={setChannel}
                  drafts={drafts}
                  onDraft={(draft) =>
                    setDrafts((current) => ({
                      ...current,
                      [channel]: { ...current[channel], ...draft },
                    }))
                  }
                />
              )}
              {id === "billing" && <Billing customerId={customer.id} />}
              {id === "relationships" && (
                <Relationships customer={customer} work={work} />
              )}
            </TabsContent>
          ))}
          <div className={styles.stack}>
            <CustomerDetails {...shared} />
            {tab === "overview" ? (
              <LinkedRecords
                customerId={customer.id}
                onMore={() => showTab("relationships")}
              />
            ) : (
              <Button variant="outline" onClick={() => showTab("overview")}>
                Back to overview
              </Button>
            )}
          </div>
        </div>
      </Tabs>
      <ContactDialog {...shared} />
    </>
  );
}

// Previous and next follow the search and filters of the directory.
function Crumbs({ customerId, found }) {
  const { data } = useRequest((signal) => {
    const { search, filters } = getListState(DIRECTORY) ?? emptyDirectory;
    return customers.getPosition(
      { id: customerId, search: search.trim(), ...filters },
      { signal },
    );
  }, customerId);
  const step = (label, id, Icon) =>
    id ? (
      <ButtonLink
        size="icon-sm"
        variant="outline"
        aria-label={label}
        href={customerHref(id)}
      >
        <Icon />
      </ButtonLink>
    ) : (
      <Button size="icon-sm" variant="outline" aria-label={label} disabled>
        <Icon />
      </Button>
    );
  return (
    <div className={styles.crumbs}>
      <nav aria-label="Breadcrumb">
        <ol>
          <li>
            <Link href={customersHref}>Customers</Link>
          </li>
          <li aria-current="page">
            <ChevronRight aria-hidden="true" />
            Customer 360
          </li>
        </ol>
      </nav>
      {found && (
        <div className={styles.position}>
          {step("Previous customer", data?.previousId, ChevronLeft)}
          <span>{data && `${data.position} of ${data.totalCount}`}</span>
          {step("Next customer", data?.nextId, ChevronRight)}
        </div>
      )}
    </div>
  );
}
