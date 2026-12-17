"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { GuestPage } from "@/features/customer-access/guest-page";
import { PortalPage } from "@/features/customer-access/portal-page";
import { useRequest } from "@/hooks/use-request";
import { previewPortal } from "@/services/customer";

const address = (query) => `/dev/customer?${new URLSearchParams(query)}`;
const guests = {
  upload: ["Upload link", "sample-upload"],
  status: ["Status link", "sample-status"],
  expired: ["Expired link", "sample-expired"],
};
const tab =
  "inline-flex min-h-10 items-center rounded-md px-2.5 font-medium outline-none hover:bg-hover focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current]:bg-info-surface aria-[current]:text-info";

/*
 * Opens what a guest or a registered customer sees, on the same records as
 * the staff workspace until the page is refreshed. Standing in for a sign-in
 * is only possible here, never on /portal or /guest.
 */
export function CustomerDemo({ view, customerId, customers }) {
  const router = useRouter();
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
      {view === "portal" ? (
        <Portal key={customerId} customerId={customerId} />
      ) : (
        <GuestPage key={view} token={guests[view][1]} />
      )}
    </>
  );
}

function Portal({ customerId }) {
  const { data, error } = useRequest(async () => {
    await previewPortal(customerId);
    return { ready: true };
  }, customerId);
  if (error) return <ErrorNotice error={error} />;
  return data ? <PortalPage /> : <CardSkeleton label="Loading" />;
}
