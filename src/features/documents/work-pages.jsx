"use client";

import Link from "next/link";
import {
  ClipboardList,
  Clock3,
  FolderSearch,
  History,
  Send,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { Pager } from "@/components/shared/pager";
import { SearchInput } from "@/components/shared/search-input";
import { Entry, Section } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { documentHref, folderHref } from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useDebounced } from "@/hooks/use-debounced";
import { useListState } from "@/hooks/use-list-state";
import { usePagedList } from "@/hooks/use-paged-list";
import { formatMoment, formatMomentInText } from "@/lib/dates";
import {
  contactChannelLabels,
  documentEventLabels,
  documentSourceLabels,
  rejectionLabels,
  requirementStatusLabels,
} from "@/lib/labels";
import { getOutstandingState } from "@/lib/workflow/document-files";
import { documents } from "@/services";
import { DocumentActions, RoleNotice } from "./documents-page";
import { describeCase, FolderArt, formatReceived, sourceIcons } from "./parts";
import styles from "./documents.module.css";

// Folders, missing items, requests and the activity log. Each is one searched,
// paged list, so they share this frame.
function WorkPage({
  title,
  detail,
  placeholder,
  load,
  limit,
  empty,
  actions = true,
  children,
}) {
  const { revision } = useStaff();
  const [{ search, pages }, change] = useListState(`documents ${title}`, {
    search: "",
    pages: null,
  });
  const term = useDebounced(search.trim());
  const { data, error, reload, updating, pager } = usePagedList(
    load,
    { search: term, limit },
    { pages, setPages: (next) => change({ pages: next }), revision },
  );
  return (
    <>
      <PageHeader title={title} detail={detail} back={null} start={false}>
        {actions && <DocumentActions />}
      </PageHeader>
      <RoleNotice />
      <SearchInput
        label={placeholder}
        placeholder={placeholder}
        className="mb-4 max-w-[480px]"
        value={search}
        onChange={(event) => change({ search: event.target.value })}
      />
      {error ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : !data ? (
        <CardSkeleton label={`Loading ${title.toLowerCase()}`} />
      ) : data.items.length ? (
        <div
          className="transition-opacity data-[updating=true]:opacity-60"
          data-updating={updating}
        >
          {children(data, <Pager {...pager} />)}
        </div>
      ) : (
        <div className="rounded-[15px] border bg-card">
          <EmptyState icon={FolderSearch} {...empty} />
        </div>
      )}
    </>
  );
}
const nothing = {
  title: "Nothing found",
  description: "Check the spelling, or try a customer or case ID.",
};

export function FoldersPage() {
  return (
    <WorkPage
      title="Customer folders"
      detail="One folder for each service and year. Open cases come first."
      placeholder="Find a customer or case"
      load={documents.listFolders}
      limit={12}
      empty={nothing}
    >
      {({ items }, pager) => (
        <>
          <ul aria-label="Folders" className={styles.folders}>
            {items.map((folder) => (
              <li key={folder.id}>
                <Folder folder={folder} />
              </li>
            ))}
          </ul>
          <div className="mt-4 rounded-[15px] border bg-card [&>*]:border-t-0">
            {pager}
          </div>
        </>
      )}
    </WorkPage>
  );
}

function Folder({ folder }) {
  const { id, total, verified, received, missing } = folder;
  const tone = missing
    ? "missing"
    : received
      ? "needs_review"
      : total
        ? "verified"
        : "needs_review";
  return (
    <Link href={folderHref(id)} className={styles.folder}>
      <FolderArt tone={tone} />
      <h2>{folder.case.customer.displayName}</h2>
      <p>
        {describeCase(folder.case)}
        {folder.case.closedAt && " · Completed"}
      </p>
      <div
        aria-hidden="true"
        className="mt-4 mb-2 h-[5px] overflow-hidden rounded-full bg-border"
      >
        <div
          className="h-full rounded-full bg-metric-inquiries"
          style={{ width: `${total ? (verified * 100) / total : 0}%` }}
        />
      </div>
      <p>
        {total
          ? `${verified} of ${total} verified · ${missing} missing`
          : "No checklist yet"}
      </p>
    </Link>
  );
}

const outstanding = {
  missing: ["destructive", "Missing"],
  requested: ["info", "Requested"],
  replacement: ["warning", "Replacement"],
};

export function MissingPage() {
  const { can, openPanel } = useStaff();
  return (
    <WorkPage
      title="Missing items"
      detail="Everything the intake asks for that has not arrived."
      placeholder="Search missing items or customers"
      load={documents.listMissing}
      limit={15}
      empty={nothing}
    >
      {({ items, totalCount }, pager) => (
        <Section title="Outstanding items" count={totalCount} className="pb-0">
          <ul>
            {items.map((item) => {
              const [variant, label] = outstanding[getOutstandingState(item)];
              const restricted = item.case.customer.contactRestricted;
              const open = (kind) =>
                openPanel({
                  kind,
                  engagementId: item.engagementId,
                  requirementKey: item.key,
                  keys: [item.key],
                });
              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t py-3"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-warning-surface text-warning max-[570px]:hidden">
                    <ClipboardList aria-hidden="true" className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1 basis-52">
                    <p className="font-medium wrap-anywhere">{item.label}</p>
                    <Link
                      href={folderHref(item.engagementId)}
                      className="mt-0.5 block text-xs leading-relaxed wrap-anywhere text-muted-foreground underline-offset-4 hover:underline"
                    >
                      {item.case.customer.displayName} ·{" "}
                      {describeCase(item.case)}
                    </Link>
                  </div>
                  <div className="text-xs min-[571px]:min-w-32 text-muted-foreground">
                    <Badge variant={variant}>{label}</Badge>
                    {(item.requestedAt || item.replacementReason) && (
                      <span className="mt-1 block">
                        {item.requestedAt
                          ? `Asked ${formatMomentInText(item.requestedAt)}`
                          : rejectionLabels[item.replacementReason]}
                      </span>
                    )}
                  </div>
                  <div className="ml-auto flex gap-1.5 min-[571px]:min-w-44">
                    {can("documents.receive") && (
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Receive ${item.label} for ${item.case.reference}`}
                        onClick={() => open("receive-document")}
                      >
                        Receive
                      </Button>
                    )}
                    {can("documents.request") && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-info"
                        disabled={restricted}
                        aria-label={
                          restricted
                            ? `Contact restricted for ${item.case.reference}`
                            : `Request ${item.label} for ${item.case.reference}`
                        }
                        onClick={() => open("request-documents")}
                      >
                        {restricted
                          ? "Restricted"
                          : item.requestedAt
                            ? "Remind"
                            : "Request"}
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="-mx-3.5 min-[571px]:-mx-4 min-[1211px]:-mx-[23px]">
            {pager}
          </div>
        </Section>
      )}
    </WorkPage>
  );
}

const itemVariants = {
  missing: "warning",
  received: "review",
  accepted: "success",
  not_needed: "secondary",
};

export function RequestsPage() {
  const { can, openPanel } = useStaff();
  return (
    <WorkPage
      title="Requests"
      detail="What customers were asked for, and what has arrived since."
      placeholder="Search requests or customers"
      load={documents.listRequests}
      limit={15}
      empty={{
        title: "No requests",
        description: "Requests for missing files appear here.",
      }}
    >
      {({ items, totalCount }, pager) => (
        <Section title="Request history" count={totalCount} className="pb-0">
          <ul>
            {items.map((request) => {
              const missing = request.items.filter(
                ({ status }) => status === "missing",
              );
              return (
                <li
                  key={request.id}
                  className="flex flex-wrap items-start gap-x-4 gap-y-2.5 border-t py-3.5"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-info-surface/70 text-info max-[570px]:hidden">
                    <Send aria-hidden="true" className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1 basis-60">
                    <Link
                      href={folderHref(request.engagementId)}
                      className="font-medium wrap-anywhere underline-offset-4 hover:underline"
                    >
                      {request.case.customer.displayName} ·{" "}
                      {describeCase(request.case)}
                    </Link>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {contactChannelLabels[request.channel]} ·{" "}
                      {formatMoment(request.requestedAt)} ·{" "}
                      {request.requestedByName}
                    </p>
                    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5">
                      {request.items.map((item) => (
                        <li
                          key={item.key}
                          className="flex items-center gap-2 text-xs"
                        >
                          {item.label}
                          <Badge variant={itemVariants[item.status]}>
                            {requirementStatusLabels[item.status]}
                          </Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                  {can("documents.request") &&
                    !request.case.closedAt &&
                    missing.length > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={request.case.customer.contactRestricted}
                        aria-label={`Remind ${request.case.customer.displayName} about ${request.case.reference}`}
                        onClick={() =>
                          openPanel({
                            kind: "request-documents",
                            engagementId: request.engagementId,
                            keys: missing.map(({ key }) => key),
                          })
                        }
                      >
                        Remind
                      </Button>
                    )}
                </li>
              );
            })}
          </ul>
          <div className="-mx-3.5 min-[571px]:-mx-4 min-[1211px]:-mx-[23px]">
            {pager}
          </div>
        </Section>
      )}
    </WorkPage>
  );
}

// Who did something. A sender is not a confirmed customer.
export const describeActor = ({ actorType, actorName, source }) =>
  actorName ??
  (actorType === "customer"
    ? "Customer"
    : `Sender on ${documentSourceLabels[source]}`);

export function ActivityPage() {
  const { can } = useStaff();
  return (
    <WorkPage
      title="Document activity"
      detail="Every arrival, check and request, newest first."
      placeholder="Search activity or customers"
      load={documents.listActivity}
      limit={15}
      empty={nothing}
      actions={false}
    >
      {({ items, totalCount }, pager) => (
        <Section title="Activity log" count={totalCount} className="pb-0">
          <ul>
            {items.map((item) => (
              <Entry
                key={item.id}
                icon={
                  ["received", "requested"].includes(item.event)
                    ? sourceIcons[item.source]
                    : item.event === "verified"
                      ? History
                      : Clock3
                }
                tone={item.event === "verified" ? "green" : "blue"}
                title={`${documentEventLabels[item.event](item.detail)} · ${item.title}`}
                detail={[
                  item.case
                    ? `${item.case.customer.displayName} · ${describeCase(item.case)}`
                    : "No case yet",
                  describeActor(item),
                ].join(" · ")}
                end={formatReceived(item.at)}
                href={
                  item.documentId && can("documents.review")
                    ? documentHref(item.documentId)
                    : undefined
                }
              />
            ))}
          </ul>
          <div className="-mx-3.5 min-[571px]:-mx-4 min-[1211px]:-mx-[23px]">
            {pager}
          </div>
        </Section>
      )}
    </WorkPage>
  );
}
