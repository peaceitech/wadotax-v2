"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ChevronRight,
  Files,
  LayoutGrid,
  List,
  LockKeyhole,
  Plus,
  Send,
} from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Pager } from "@/components/shared/pager";
import { SearchInput } from "@/components/shared/search-input";
import { Notice } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  documentHref,
  documentsHref,
  folderHref,
} from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useDebounced } from "@/hooks/use-debounced";
import { useListState } from "@/hooks/use-list-state";
import { usePagedList } from "@/hooks/use-paged-list";
import { usePreferences } from "@/hooks/use-preferences";
import { documentSorts, documentSources, documentViews } from "@/lib/constants";
import {
  documentSortLabels,
  documentSourceLabels,
  getWorkLabel,
  toOptions,
} from "@/lib/labels";
import { documents } from "@/services";
import {
  describeSize,
  fileActions,
  FileIcon,
  FileStatus,
  FolderArt,
  formatReceived,
  Source,
} from "./parts";
import styles from "./documents.module.css";

const ANY = "any";
const titles = {
  all: "All files",
  needs_review: "Needs review",
  unmatched: "Unmatched",
  verified: "Verified",
  on_hold: "On hold",
};
const initial = {
  search: "",
  source: undefined,
  sort: "newest",
  grid: false,
  pages: null,
};

// Receive and request, for every page of the workspace.
export function DocumentActions({ engagementId }) {
  const { can, openPanel } = useStaff();
  return (
    <>
      {can("documents.request") && (
        <Button
          variant="outline"
          onClick={() => openPanel({ kind: "request-documents", engagementId })}
        >
          <Send data-icon="inline-start" />
          Request files
        </Button>
      )}
      {can("documents.receive") && (
        <Button
          onClick={() => openPanel({ kind: "receive-document", engagementId })}
        >
          <Plus data-icon="inline-start" />
          Receive documents
        </Button>
      )}
    </>
  );
}

export function RoleNotice() {
  const { can } = useStaff();
  return (
    !can("documents.review") && (
      <Notice icon={LockKeyhole} tone="blocked" className="mb-4">
        Your role sees these lists. Receiving paper, opening files and checking
        them need a document reviewer.
      </Notice>
    )
  );
}

// All files, or one of the views in lib/workflow/document-files.js.
export function DocumentsPage() {
  const asked = useSearchParams().get("view");
  const view = documentViews.includes(asked) ? asked : "all";
  const onHold = view === "on_hold";
  return (
    <>
      <PageHeader
        title={onHold ? "On hold" : "Documents"}
        detail={
          onHold
            ? "These files failed a check. They cannot be opened or approved."
            : "Receive, organize and verify customer documents."
        }
        back={null}
        start={false}
      >
        <DocumentActions />
      </PageHeader>
      <RoleNotice />
      {!onHold && <Cards view={view} />}
      <FileLibrary key={view} view={view} />
    </>
  );
}

const cards = [
  ["needs_review", "Needs review"],
  ["unmatched", "Unmatched"],
  ["missing", "Missing items", documentsHref("missing")],
  ["verified", "Verified"],
];
function Cards({ view }) {
  const counts = useStaff().summary.data?.documents;
  return (
    <nav aria-label="Document lists" className={styles.cards}>
      {cards.map(([code, label, href]) => (
        <Link
          key={code}
          // The open list closes again.
          href={
            href ??
            (view === code
              ? documentsHref()
              : `${documentsHref()}?view=${code}`)
          }
          aria-current={view === code ? "true" : undefined}
        >
          <FolderArt tone={code} />
          <span>
            {label}
            <strong>{counts?.[code] ?? "–"}</strong>
          </span>
          <ChevronRight aria-hidden="true" />
        </Link>
      ))}
    </nav>
  );
}

function FileLibrary({ view }) {
  const { revision } = useStaff();
  const [{ pageSize }] = usePreferences();
  const [state, change] = useListState(`documents ${view}`, initial);
  const { search, source, sort, grid, pages } = state;
  const term = useDebounced(search.trim());
  const { data, error, reload, updating, pager } = usePagedList(
    documents.list,
    { view, source, sort, search: term, limit: pageSize },
    { pages, setPages: (next) => change({ pages: next }), revision },
  );
  const empty = (
    <EmptyState
      icon={Files}
      title="No matching files"
      description={
        search || source
          ? "Check the search, or choose another source."
          : "Nothing is waiting here."
      }
      action={
        (search || source) && (
          <Button
            variant="outline"
            onClick={() => change({ search: "", source: undefined })}
          >
            Clear filters
          </Button>
        )
      }
    />
  );
  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-col gap-3 p-4 md:px-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-[17px] font-semibold tracking-tight">
            {titles[view]}
          </h2>
          <p role="status" className="text-xs text-muted-foreground">
            {data &&
              `${data.totalCount} ${data.totalCount === 1 ? "file" : "files"}`}
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,1fr)_10.5rem_8rem_auto] md:gap-3">
          <SearchInput
            label="Search documents"
            placeholder="File, customer or case ID"
            className="max-md:col-span-2"
            value={search}
            onChange={(event) => change({ search: event.target.value })}
          />
          <Choice
            label="Source"
            value={source ?? ANY}
            onChange={(next) =>
              change({ source: next === ANY ? undefined : next })
            }
            options={[
              { value: ANY, label: "All sources" },
              ...toOptions(documentSources, documentSourceLabels),
            ]}
          />
          <Choice
            label="Sort by"
            value={sort}
            onChange={(next) => change({ sort: next })}
            options={toOptions(documentSorts, documentSortLabels)}
          />
          <div
            role="group"
            aria-label="Layout"
            className="flex gap-1 max-md:hidden"
          >
            {[
              ["List", List, false],
              ["Grid", LayoutGrid, true],
            ].map(([label, Icon, value]) => (
              <Button
                key={label}
                size="icon"
                variant={grid === value ? "secondary" : "ghost"}
                aria-label={label}
                aria-pressed={grid === value}
                onClick={() => change({ grid: value })}
              >
                <Icon />
              </Button>
            ))}
          </div>
        </div>
      </div>
      <div
        className="border-t transition-opacity data-[updating=true]:opacity-60"
        data-updating={updating}
      >
        {error ? (
          <div className="p-5">
            <ErrorNotice error={error} onRetry={reload} />
          </div>
        ) : grid && data ? (
          <>
            {!data.items.length && empty}
            {/* Phones always show cards, so the choice is for wider screens. */}
            <ul aria-label="Documents" className={styles.grid}>
              {data.items.map((file) => (
                <li key={file.id}>
                  <FileCard file={file} />
                </li>
              ))}
            </ul>
          </>
        ) : (
          <DataTable
            label="Documents"
            loading={!data}
            loadingLabel="Loading documents"
            loadingRows={pageSize}
            rows={data?.items ?? []}
            columns={columns}
            renderCard={(file) => <FileCard file={file} />}
            empty={empty}
          />
        )}
      </div>
      {!error && <Pager {...pager} />}
    </Card>
  );
}

const columns = [
  {
    id: "document",
    header: "Document",
    cell: (file) => <FileName file={file} />,
  },
  {
    id: "case",
    header: "Customer and service",
    cell: (file) => <FileCase file={file} />,
  },
  {
    id: "source",
    header: "Source",
    cell: (file) => <Source source={file.source} />,
  },
  {
    id: "received",
    header: "Received",
    cell: (file) => formatReceived(file.receivedAt),
  },
  {
    id: "status",
    header: "Status",
    cell: (file) => <FileStatus status={file.status} />,
  },
  {
    id: "open",
    header: <span className="sr-only">Action</span>,
    align: "end",
    cell: (file) => <OpenFile file={file} />,
  },
];

function FileCard({ file }) {
  return (
    <div className="space-y-3">
      <FileName file={file} />
      <div className="border-t pt-3">
        <FileCase file={file} />
      </div>
      <div className="flex items-center justify-between gap-3 text-[13px]">
        <Source source={file.source} />
        <span className="text-xs text-muted-foreground">
          {formatReceived(file.receivedAt)}
        </span>
      </div>
      <div className="flex min-h-9 items-center justify-between gap-3">
        <FileStatus status={file.status} />
        <OpenFile file={file} />
      </div>
    </div>
  );
}

const FileName = ({ file }) => (
  <div className="flex min-w-0 items-center gap-3">
    <FileIcon fileName={file.fileName} />
    <span className="min-w-0 text-[13px] font-medium wrap-anywhere">
      {file.fileName}
      <span className="block text-xs font-normal text-muted-foreground">
        {describeSize(file)} · {file.reference}
      </span>
    </span>
  </div>
);

function FileCase({ file }) {
  if (!file.case)
    return (
      <span className="text-[13px] text-muted-foreground">No case yet</span>
    );
  return (
    <span className="text-[13px] wrap-anywhere">
      <Link
        href={folderHref(file.case.id)}
        className="rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {file.case.customer.displayName}
      </Link>
      <span className="block text-xs text-muted-foreground">
        {getWorkLabel(file.case)}
      </span>
    </span>
  );
}

function OpenFile({ file }) {
  if (!useStaff().can("documents.review"))
    return (
      <span className="text-xs text-muted-foreground">Reviewers only</span>
    );
  return (
    <ButtonLink
      size="sm"
      variant="ghost"
      className="-mr-2 text-info"
      aria-label={`${fileActions[file.status]} ${file.fileName}`}
      href={documentHref(file.id)}
    >
      {fileActions[file.status]}
      <ChevronRight data-icon="inline-end" />
    </ButtonLink>
  );
}

function Choice({ label, value, onChange, options }) {
  return (
    <Select items={options} value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="w-full min-w-0">
        <SelectValue className="truncate" />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
