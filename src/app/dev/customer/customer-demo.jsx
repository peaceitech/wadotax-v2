"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { GuestPage } from "@/features/customer-access/guest-page";
import { PortalProvider } from "@/features/customer-access/portal-context";
import { PortalPage } from "@/features/customer-access/portal-page";
import { useRequest } from "@/hooks/use-request";
import { previewPortal, previewScenario } from "@/services/customer";

const address = (query) => `/dev/customer?${new URLSearchParams(query)}`;
const guests = {
  upload: ["Upload link", "sample-upload"],
  status: ["Status link", "sample-status"],
  expired: ["Expired link", "sample-expired"],
};
// Situations that take many steps to reach. They change the sample records,
// and say so here and nowhere else.
const scenarios = {
  approve: ["Approve Fatima’s T1", "eng_3220"],
  contact_changed: ["Change Fatima’s phone", "eng_3220"],
  contact_confirmed: ["Confirm Fatima’s phone", "eng_3220"],
};
const tab =
  "inline-flex min-h-10 items-center rounded-md px-2.5 font-medium outline-none hover:bg-hover focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-info-surface aria-[current]:text-info";

/*
 * Opens what a guest or a registered customer sees, on the same records as
 * the staff workspace until the page is refreshed. Standing in for a sign-in
 * is only possible here, never on /portal or /guest.
 */
export function CustomerDemo({ view, customerId, customers, section, caseId }) {
  const router = useRouter();
  const [round, setRound] = useState(0);
  const [prepared, setPrepared] = useState(null);
  async function prepare(name) {
    await previewScenario(name);
    setPrepared(name);
    setRound(round + 1);
  }
  return (
    <>
      <nav
        aria-label="Preview as"
        className="flex flex-wrap items-center gap-x-1.5 gap-y-1 border-b bg-card px-4 py-2 text-[13px]"
      >
        <Link href="/staff/inbox" className={tab}>
          Staff inbox
        </Link>
        <span className="mx-1 text-muted-foreground">Development</span>
        <select
          aria-label="Portal customer"
          value={customerId}
          onChange={({ target }) =>
            router.push(address({ view: "portal", customer: target.value }))
          }
          className="min-h-10 rounded-md border bg-card px-2"
        >
          {customers.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <Link
          href={address({ view: "portal", customer: customerId })}
          aria-current={view === "portal" ? "page" : undefined}
          className={tab}
        >
          Portal
        </Link>
        {Object.entries(guests).map(([key, [label]]) => (
          <Link
            key={key}
            href={address({ view: key })}
            aria-current={view === key ? "page" : undefined}
            className={tab}
          >
            {label}
          </Link>
        ))}
      </nav>
      <div
        role="group"
        aria-label="Sample situations"
        className="flex flex-wrap items-center gap-x-1.5 gap-y-1 border-b bg-card px-4 py-1.5 text-[13px]"
      >
        <span className="mr-1 text-muted-foreground">Prepare</span>
        {Object.entries(scenarios).map(([name, [label]]) => (
          <button
            key={name}
            type="button"
            onClick={() => prepare(name)}
            className={tab}
          >
            {label}
          </button>
        ))}
        <span role="status">
          {prepared && (
            <>
              Done.{" "}
              <Link
                href={`/staff/engagements/${scenarios[prepared][1]}/signature`}
                className="font-medium text-info underline underline-offset-4"
              >
                Open the signature page
              </Link>
            </>
          )}
        </span>
      </div>
      {view === "portal" ? (
        <Portal
          key={`${customerId} ${round}`}
          customerId={customerId}
          section={section}
          caseId={caseId}
        />
      ) : (
        <GuestPage key={view} token={guests[view][1]} />
      )}
    </>
  );
}

function Portal({ customerId, section, caseId }) {
  const hrefOf = useCallback(
    (name, id) =>
      address({
        view: "portal",
        customer: customerId,
        ...(name !== "home" && { section: name }),
        ...(id && { case: id }),
      }),
    [customerId],
  );
  const { data, error } = useRequest(async () => {
    await previewPortal(customerId);
    return { ready: true };
  }, customerId);
  if (error) return <ErrorNotice error={error} />;
  if (!data) return <CardSkeleton label="Loading" />;
  return (
    <PortalProvider hrefOf={hrefOf}>
      <PortalPage section={section} caseId={caseId} />
    </PortalProvider>
  );
}
