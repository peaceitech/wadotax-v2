import { buildTables } from "../records.js";
import * as customerRecords from "./customer-records.js";
import * as documentFixtures from "./documents.js";
import { customers } from "./customers.js";
import { dailySnapshots } from "./daily-snapshots.js";
import { details, engagements } from "./engagements.js";
import { issuedInvoices } from "./invoices.js";
import { preparations } from "./preparations.js";
import * as practice from "./practice.js";
import * as scheduling from "./scheduling.js";
import { serviceOfferings } from "./service-offerings.js";
import { staffUsers } from "./staff-users.js";

// The fictional practice behind every new screen.
export const tables = buildTables({
  customers,
  engagements,
  details,
  serviceOfferings,
  staffUsers,
  dailySnapshots,
  ...customerRecords,
  ...scheduling,
  ...practice,
  documentFixtures,
  preparations,
  issuedInvoices,
});
