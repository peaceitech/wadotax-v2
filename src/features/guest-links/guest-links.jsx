"use client";

import { ChartNoAxesColumn, FileUp, Plus } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import {
  Entry,
  EntryNote,
  Loaded,
  Section,
  SectionAction,
} from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { formatDate, getToday } from "@/lib/dates";
import { guestLinkStateLabels, guestScopeLabels } from "@/lib/labels";
import { guestLinks } from "@/services";

const variants = {
  active: "success",
  expired: "secondary",
  revoked: "destructive",
  used: "info",
};

// The links that a customer can use for one case without an account. Making
// one never changes how the customer works with us.
export function GuestLinks({ engagement }) {
  const { revision, can, openPanel } = useStaff();
  const request = useRequest(
    (signal) => guestLinks.list({ engagementId: engagement.id }, { signal }),
    `${engagement.id} ${revision}`,
    { keepPrevious: true },
  );
  const mayManage = can("guest_links.manage");
  return (
    <Section
      title="Guest links"
      action={
        mayManage &&
        !engagement.closedAt && (
          <SectionAction
            onClick={() =>
              openPanel({ kind: "guest-link", engagementId: engagement.id })
            }
          >
            <Plus data-icon="inline-start" />
            New link
          </SectionAction>
        )
      }
    >
      <Loaded request={request} label="Loading guest links">
        {({ items }) =>
          items.length ? (
            <ul>
              {items.map((link) => (
                <GuestLink key={link.id} link={link} mayRevoke={mayManage} />
              ))}
            </ul>
          ) : (
            <EntryNote>
              No links yet. A link lets someone send one document or check
              progress without an account.
            </EntryNote>
          )
        }
      </Loaded>
    </Section>
  );
}

function GuestLink({ link, mayRevoke }) {
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const { id, version, scope, state } = link;
  async function revoke() {
    const saved = await save((options) =>
      guestLinks.revoke({ id, version }, options),
    );
    if (!saved) return;
    refresh();
    notify("Link revoked");
  }
  return (
    <>
      <Entry
        icon={scope === "upload" ? FileUp : ChartNoAxesColumn}
        title={link.requirementLabel ?? guestScopeLabels[scope]}
        detail={`${state === "expired" ? "Expired" : "Until"} ${formatDate(getToday(new Date(link.expiresAt)))} · ${link.createdByName}`}
        end={
          state === "active" && mayRevoke ? (
            <Button
              size="sm"
              variant="outline"
              loading={saving}
              aria-label={`Revoke link: ${link.requirementLabel ?? guestScopeLabels[scope]}`}
              onClick={revoke}
            >
              Revoke
            </Button>
          ) : (
            <Badge variant={variants[state]}>
              {guestLinkStateLabels[state]}
            </Badge>
          )
        }
      />
      {error && (
        <li className="pb-3">
          <ErrorNotice error={error} />
        </li>
      )}
    </>
  );
}
