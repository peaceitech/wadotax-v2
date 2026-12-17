"use client";

import { History } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { Pager } from "@/components/shared/pager";
import { SearchInput } from "@/components/shared/search-input";
import { Loaded, Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useDebounced } from "@/hooks/use-debounced";
import { useListState } from "@/hooks/use-list-state";
import { usePagedList } from "@/hooks/use-paged-list";
import { usePreferences } from "@/hooks/use-preferences";
import { auditLabels } from "@/lib/labels";
import { practice } from "@/services";
import { PracticeAccess } from "./practice-access";

const title = "Activity log";
const timestamp = new Intl.DateTimeFormat("en-CA", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "America/Toronto",
});
export function ActivityPage() {
  return (
    <PracticeAccess title={title}>
      <Activity />
    </PracticeAccess>
  );
}
function Activity() {
  const { revision } = useStaff();
  const [{ pageSize }] = usePreferences();
  const [{ search, pages }, set] = useListState("practice-activity", {
    search: "",
    pages: null,
  });
  const change = (search) => set({ search, pages: null });
  const query = { search: useDebounced(search.trim()), limit: pageSize };
  const request = usePagedList(practice.activity, query, {
    pages,
    setPages: (pages) => set({ pages }),
    revision,
  });
  return (
    <>
      <PageHeader
        title={title}
        detail="Practice changes this session · Toronto time"
        start={false}
        back={null}
      />
      <Section
        title="Events"
        count={request.data?.totalCount}
        action={
          <SearchInput
            label="Search activity"
            placeholder="Search activity"
            className="max-w-[58%] sm:w-60"
            value={search}
            onChange={(event) => change(event.target.value)}
          />
        }
      >
        <Loaded request={request} label="Loading events">
          {({ items }) =>
            items.length ? (
              <ul aria-label="Practice activity" aria-busy={request.updating}>
                {items.map((event) => (
                  <li
                    key={event.id}
                    className="flex items-start gap-3 border-t py-4"
                  >
                    <span className="rounded-lg bg-info-surface p-2.5 text-info">
                      <History className="size-4" />
                    </span>
                    <div className="min-w-0 space-y-1 leading-relaxed wrap-anywhere">
                      <h3 className="font-semibold">
                        {auditLabels[event.action]}
                      </h3>
                      <p>
                        {event.detail}
                        {event.reason && " · " + event.reason}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {event.actorName} ·{" "}
                        <time dateTime={event.at}>
                          {timestamp.format(new Date(event.at))}
                        </time>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {event.targets.join(" · ")}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                icon={History}
                title={
                  query.search
                    ? "No matching events"
                    : "No practice changes yet"
                }
                description={
                  query.search
                    ? undefined
                    : "Relationship changes, report exports, staff and office changes appear here."
                }
                action={
                  query.search && (
                    <Button variant="outline" onClick={() => change("")}>
                      Clear search
                    </Button>
                  )
                }
              />
            )
          }
        </Loaded>
        <Pager {...request.pager} />
      </Section>
    </>
  );
}
