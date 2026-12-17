"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, ListFilter, RefreshCw, SearchX } from "lucide-react";
import { DataTable } from "@/components/shared/data-table";
import { EmptyState } from "@/components/shared/empty-state";
import { Identity } from "@/components/shared/identity";
import { IdentitySkeleton } from "@/components/shared/loading";
import { SearchInput } from "@/components/shared/search-input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { sampleCases, statuses } from "./sample-cases";

const filters = [
  { value: "all", label: "All statuses" },
  ...Object.entries(statuses).map(([value, { label }]) => ({ value, label })),
];

function CaseStatus({ status }) {
  const { label, variant } = statuses[status];
  return (
    <Badge dot variant={variant}>
      {label}
    </Badge>
  );
}

function NextAction({ item, onSelect, className }) {
  const { nextAction } = statuses[item.status];
  return (
    <Button
      size="sm"
      variant="ghost"
      className={className}
      aria-label={`${nextAction} for ${item.customer}`}
      onClick={onSelect}
    >
      {nextAction}
      <ArrowRight data-icon="inline-end" />
    </Button>
  );
}

export function TableDemo() {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [selectedId, setSelectedId] = useState(sampleCases[0].id);
  const [loading, setLoading] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  function previewLoading() {
    setLoading(true);
    timer.current = setTimeout(() => setLoading(false), 2000);
  }

  function clearFilters() {
    setSearch("");
    setStatus("all");
  }

  const term = search.trim().toLowerCase();
  const rows = sampleCases.filter(
    (item) =>
      (status === "all" || item.status === status) &&
      `${item.customer} ${item.reference}`.toLowerCase().includes(term),
  );
  const count = `${rows.length} ${rows.length === 1 ? "case" : "cases"}`;

  const columns = [
    {
      id: "customer",
      header: "Customer",
      skeleton: <IdentitySkeleton />,
      cell: (item) => (
        <Identity
          name={item.customer}
          reference={item.reference}
          onSelect={() => setSelectedId(item.id)}
        />
      ),
    },
    { id: "service", header: "Service", cell: (item) => item.service },
    {
      id: "status",
      header: "Status",
      skeleton: <Skeleton className="h-6 w-20" />,
      cell: (item) => <CaseStatus status={item.status} />,
    },
    { id: "access", header: "Access", cell: (item) => item.access },
    {
      id: "next",
      header: "Next action",
      align: "end",
      cell: (item) => (
        <NextAction
          item={item}
          className="-mr-3"
          onSelect={() => setSelectedId(item.id)}
        />
      ),
    },
  ];

  return (
    <Card className="gap-0 py-0">
      <div className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:px-5">
        <SearchInput
          label="Search cases"
          placeholder="Find a customer by name or ID"
          className="md:w-80"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <p
          role="status"
          className="text-xs text-muted-foreground max-md:order-last md:ml-auto"
        >
          {loading ? "" : count}
        </p>
        <div className="flex gap-3">
          <Select items={filters} value={status} onValueChange={setStatus}>
            <SelectTrigger
              aria-label="Filter by status"
              className="max-md:flex-1 md:w-44"
            >
              <ListFilter
                aria-hidden="true"
                className="text-muted-foreground"
              />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {filters.map((filter) => (
                <SelectItem key={filter.value} value={filter.value}>
                  {filter.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="icon"
            aria-label="Preview table loading"
            loading={loading}
            onClick={previewLoading}
          >
            <RefreshCw />
          </Button>
        </div>
      </div>
      <div className="border-t">
        <DataTable
          label="Sample cases"
          columns={columns}
          rows={rows}
          selectedId={selectedId}
          loading={loading}
          loadingLabel="Loading cases"
          renderCard={(item) => (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <Identity
                  name={item.customer}
                  reference={item.reference}
                  onSelect={() => setSelectedId(item.id)}
                />
                <CaseStatus status={item.status} />
              </div>
              <div className="flex items-center justify-between gap-3 text-sm">
                <div className="leading-snug">
                  {item.service}
                  <span className="block text-xs text-muted-foreground">
                    {item.access}
                  </span>
                </div>
                <NextAction
                  item={item}
                  className="-mr-3"
                  onSelect={() => setSelectedId(item.id)}
                />
              </div>
            </div>
          )}
          empty={
            <EmptyState
              icon={SearchX}
              title="No matching cases"
              description="Try another name, ID or status."
              action={
                <Button variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          }
        />
      </div>
    </Card>
  );
}
