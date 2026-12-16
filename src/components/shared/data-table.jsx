import { cn } from "cn";
import { IdentitySkeleton, LoadingRegion } from "@/components/shared/loading";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const defaultRowId = (row) => row.id;

/*
 * A table from 768px, and a list of cards below it. Only one of the two is
 * displayed, so assistive technology never meets the records twice.
 *
 * columns: [{ id, header, cell(row), align?: "end", skeleton?: node,
 *   className?, sorted?: "ascending" | "descending" | "none" }]
 * renderCard(row): the contents of one mobile card
 * empty: shown when there are no rows
 */
export function DataTable({
  label,
  columns,
  rows,
  renderCard,
  getRowId = defaultRowId,
  selectedId,
  loading = false,
  loadingLabel = "Loading",
  loadingRows = 4,
  empty,
}) {
  if (!loading && rows.length === 0) return empty;

  const placeholders = Array.from({ length: loadingRows }, (_, index) => index);
  const alignment = (column) =>
    cn(column.align === "end" && "text-right", column.className);

  const content = (
    <>
      <div className="max-md:hidden">
        <Table aria-label={label}>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead
                  key={column.id}
                  scope="col"
                  aria-sort={column.sorted}
                  className={cn(alignment(column))}
                >
                  {column.header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody aria-hidden={loading || undefined}>
            {loading
              ? placeholders.map((index) => (
                  <TableRow key={index} className="hover:bg-transparent">
                    {columns.map((column) => (
                      <TableCell key={column.id} className={column.className}>
                        {column.skeleton ?? (
                          <Skeleton
                            className={cn(
                              "h-3.5 w-24",
                              column.align === "end" && "ml-auto",
                            )}
                          />
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              : rows.map((row) => {
                  const id = getRowId(row);
                  return (
                    <TableRow key={id} selected={id === selectedId}>
                      {columns.map((column) => (
                        <TableCell
                          key={column.id}
                          className={cn(alignment(column))}
                        >
                          {column.cell(row)}
                        </TableCell>
                      ))}
                    </TableRow>
                  );
                })}
          </TableBody>
        </Table>
      </div>

      <ul
        aria-label={label}
        aria-hidden={loading || undefined}
        className="divide-y md:hidden"
      >
        {loading
          ? placeholders.map((index) => (
              <li key={index} className="space-y-4 p-4">
                <IdentitySkeleton />
                <div className="flex items-center justify-between">
                  <Skeleton className="h-6 w-20" />
                  <Skeleton className="h-3.5 w-28" />
                </div>
              </li>
            ))
          : rows.map((row) => {
              const id = getRowId(row);
              const selected = id === selectedId;
              return (
                <li
                  key={id}
                  aria-current={selected || undefined}
                  className={cn(
                    "p-4 transition-colors duration-150",
                    selected &&
                      "bg-info-surface/40 shadow-[inset_3px_0_var(--brand-navy)]",
                  )}
                >
                  {renderCard(row)}
                </li>
              );
            })}
      </ul>
    </>
  );

  return loading ? (
    <LoadingRegion label={loadingLabel}>{content}</LoadingRegion>
  ) : (
    content
  );
}
