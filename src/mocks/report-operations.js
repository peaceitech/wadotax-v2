import { accessModes, serviceTypes } from "../lib/constants.js";
import { addDays, getToday } from "../lib/dates.js";
import { listReportSchema, reportSchema } from "../lib/schemas.js";
import { reportCsv, reportFilters } from "../lib/workflow/reports.js";

const counts = (rows, field, keys) =>
  Object.fromEntries(
    keys.map((key) => [key, rows.filter((item) => item[field] === key).length]),
  );

export function createReportOperations({
  store,
  allow,
  parse,
  paginate,
  audit,
  presentEngagement,
  collectedFor,
}) {
  // Start with cases. Never join through tasks, messages, files or payments.
  function select({ period, service, accessMode, view }) {
    const { zone } = store.find("offices", "office");
    const through = getToday(new Date(), zone);
    const from = period === "all" ? null : addDays(through, 1 - period);
    const scope = [];
    for (const record of store.all("engagements")) {
      const openedOn = getToday(new Date(record.openedAt), zone);
      if (
        openedOn > through ||
        (from && openedOn < from) ||
        (service && record.service !== service)
      )
        continue;
      const customer = store.find("customers", record.customerId);
      if (accessMode && customer.accessMode !== accessMode) continue;
      scope.push({
        id: record.id,
        reference: record.reference,
        displayName: customer.displayName,
        accessMode: customer.accessMode,
        restricted: customer.contactRestricted,
        service: record.service,
        openedOn,
        status: record.closedAt
          ? "completed"
          : presentEngagement(record).status,
        collectedCents: collectedFor(record.id),
      });
    }
    const rows = scope
      .filter(reportFilters[view])
      .sort(
        (a, b) =>
          b.openedOn.localeCompare(a.openedOn) ||
          b.reference.localeCompare(a.reference),
      );
    return { scope, rows, zone, through };
  }

  function authorize() {
    allow("reports.view");
    allow("billing.view");
  }
  return {
    list(input) {
      authorize();
      const { cursor, limit, ...query } = parse(listReportSchema, input);
      const { scope, rows, zone, through } = select(query);
      return {
        ...paginate(rows, { cursor, limit }),
        zone,
        through,
        summary: {
          all: scope.length,
          open: scope.filter(reportFilters.open).length,
          waiting: scope.filter(reportFilters.waiting).length,
          collected: scope.reduce((sum, row) => sum + row.collectedCents, 0),
        },
        byService: counts(rows, "service", serviceTypes),
        byAccess: counts(rows, "accessMode", accessModes),
      };
    },
    exportCsv(input) {
      authorize();
      const query = parse(reportSchema, input);
      const { rows, zone, through } = select(query);
      const csv = reportCsv(rows);
      audit("report_exported", ["cases"], {
        ...query,
        zone,
        through,
        count: rows.length,
      });
      return { csv, count: rows.length };
    },
  };
}
