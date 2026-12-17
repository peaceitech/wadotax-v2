import { formatDate } from "@/lib/dates";
import { usesPeriod } from "@/lib/workflow/engagements";

// The year or period an engagement covers, as [label, text].
export function describePeriod({ service, taxYear, periodStart, periodEnd }) {
  if (!usesPeriod(service))
    return [service === "personal_t1" ? "Tax year" : "Service year", taxYear];
  const label = service === "corporate_t2" ? "Fiscal period" : "Period";
  if (!periodStart) return [label, "Not confirmed yet"];
  const [start, end] = [periodStart, periodEnd].map((date) =>
    formatDate(date, { dateStyle: "medium" }),
  );
  return [label, `${start} to ${end}`];
}
