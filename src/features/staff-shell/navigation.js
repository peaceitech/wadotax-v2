import {
  ChartColumn,
  Settings2,
  ShieldCheck,
  BriefcaseBusiness,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  FileInput,
  Files,
  FileWarning,
  FolderOpen,
  FolderPlus,
  Folders,
  History,
  Inbox,
  LayoutDashboard,
  ListChecks,
  ListTodo,
  MessagesSquare,
  PanelsTopLeft,
  PhoneCall,
  Plus,
  ReceiptText,
  Send,
  ShieldAlert,
  ShieldEllipsis,
  UserRoundPlus,
  UserRoundSearch,
  Users,
  Wallet,
  Zap,
} from "lucide-react";

export const dashboardHref = "/staff/dashboard";
export const customersHref = "/staff/customers";

// { service } chooses one in advance. { existing: 1 } is for returning
// customers only.
export const startHref = (query = {}) => {
  const given = Object.entries(query).filter(([, value]) => value);
  return `/staff/start${given.length ? `?${new URLSearchParams(given)}` : ""}`;
};
export const reportsHref = "/staff/reports";
export const teamHref = "/staff/admin/team";
export const practiceSettingsHref = "/staff/admin/settings";
export const practiceActivityHref = "/staff/admin/activity";
export const settingsHref = "/staff/settings";
export const customerHref = (id, tab) =>
  `${customersHref}/${id}${tab ? `?tab=${tab}` : ""}`;
export const engagementHref = (id) => `/staff/engagements/${id}`;
export const intakeHref = (id) => `${engagementHref(id)}/intake`;

export const preparationQueueHref = "/staff/preparation";
export const preparationHref = (id) => `${engagementHref(id)}/preparation`;

// The customer's signature on the approved work of one case.
export const signatureHref = (id) => `${engagementHref(id)}/signature`;

// One question or request. The lists are in Customer 360.
export const ticketHref = (id) => `/staff/tickets/${id}`;

// The document workspace: "folders", "missing", "requests" or "activity".
export const documentsHref = (section) =>
  `/staff/documents${section ? `/${section}` : ""}`;
export const documentHref = (id) => documentsHref(id);
export const folderHref = (engagementId) =>
  documentsHref(`folders/${engagementId}`);

// The shared inbox. The address holds IDs only: the customer, and the case
// ("general" for none) that new messages and tasks belong to.
export const inboxHref = (customerId, engagementId) => {
  const query = new URLSearchParams();
  if (customerId) query.set("customer", customerId);
  if (customerId && engagementId) query.set("case", engagementId);
  return `/staff/inbox${query.size ? `?${query}` : ""}`;
};
export const tasksHref = "/staff/tasks";
export const appointmentsHref = (date) =>
  `/staff/appointments${date ? `?date=${date}` : ""}`;

// The portal as one customer sees it, for demonstrations. There is no such
// page in production, so there is no link either.
export const portalPreviewHref =
  process.env.NODE_ENV === "production"
    ? null
    : (customerId) => `/dev/customer?view=portal&customer=${customerId}`;

export const invoicesHref = "/staff/invoices";
export const paymentsHref = "/staff/payments";
export const invoiceHref = (id) => `${invoicesHref}/${id}`;
export const editInvoiceHref = (id) => `${invoiceHref(id)}/edit`;
export const newInvoiceHref = (engagementId) =>
  `${invoicesHref}/new${engagementId ? `?case=${engagementId}` : ""}`;

export const isIntake = (pathname) =>
  /^\/staff\/engagements\/[^/]+\/intake$/.test(pathname ?? "");

// The customer whose page is open, so that quick actions apply to them.
export const getOpenCustomer = (pathname) =>
  pathname.match(/^\/staff\/customers\/([^/]+)$/)?.[1] ?? null;

const places = [
  [/^\/staff\/engagements\/[^/]+\/preparation/, "preparation"],
  [dashboardHref, "dashboard"],
  [preparationQueueHref, "preparation"],
  ["/staff/work", "work list"],
  [inboxHref(), "inbox"],
  [tasksHref, "tasks"],
  [appointmentsHref(), "appointments"],
  ["/staff/tickets/", "request"],
  ["/staff/engagements/", "case"],
  [`${documentsHref("folders")}/`, "folder"],
  [documentsHref("folders"), "folders"],
  [documentsHref("missing"), "missing items"],
  [documentsHref("requests"), "requests"],
  [documentsHref("activity"), "activity"],
  [documentHref("doc_"), "document"],
  [documentsHref(), "documents"],
  [`${invoicesHref}/`, "invoice"],
  [invoicesHref, "invoices"],
  [paymentsHref, "payments"],
  [`${customersHref}/`, "Customer 360"],
  [customersHref, "customers"],
];
// Where a "Back" link leads: the previous page, if it has a name above.
export function getBack(previousHref, fallback) {
  // An intake belongs to its case, so nothing goes back to it.
  if (isIntake(previousHref)) return fallback;
  // Neither does a form that was just saved.
  if (/^\/staff\/invoices\/(new|.+\/edit)/.test(previousHref ?? ""))
    return fallback;
  const place = places.find(([path]) =>
    path instanceof RegExp
      ? path.test(previousHref ?? "")
      : previousHref?.startsWith(path),
  );
  return place
    ? { href: previousHref, label: `Back to ${place[1]}` }
    : fallback;
}

// A filtered list of work. The address holds codes only, never a name or
// anything that was typed.
export const workHref = (query) => `/staff/work?${new URLSearchParams(query)}`;

const work = (label, icon, view) => ({
  label,
  icon,
  view,
  count: ["views", view],
  href: workHref({ view }),
});

// Each item opens a page. With `forOpenCustomer` it instead starts a service
// for the customer whose page is open. `view` names a list of work. The count
// beside a label comes from the dashboard summary: `count` says where, and a
// list of work has its own. `panel` opens a form instead. A `permission`
// limits who sees an item or a whole group.
export const navigation = [
  {
    id: "workspace",
    label: "Workspace",
    icon: PanelsTopLeft,
    items: [
      { label: "Dashboard", icon: LayoutDashboard, href: dashboardHref },
      {
        label: "Inbox",
        icon: Inbox,
        href: inboxHref(),
        count: ["inbox", "unread"],
      },
      {
        label: "Tasks",
        icon: ListTodo,
        href: tasksHref,
        count: ["tasks", "open"],
      },
      {
        label: "Appointments",
        icon: CalendarCheck,
        href: appointmentsHref(),
        count: ["appointments", "today"],
      },
      work("My cases", ListChecks, "my_tasks"),
      work("Due today", CalendarDays, "due_today"),
    ],
  },
  {
    id: "customers",
    label: "Customers",
    icon: Users,
    items: [
      { label: "Directory", icon: UserRoundSearch, href: customersHref },
      work("Inquiries", MessagesSquare, "inquiries"),
      work("Follow-ups", PhoneCall, "follow_ups"),
    ],
  },
  {
    id: "casework",
    label: "Casework",
    icon: Folders,
    items: [
      work("Engagements", BriefcaseBusiness, "active"),
      {
        label: "Preparation",
        icon: ClipboardCheck,
        href: preparationQueueHref,
        count: ["preparations", "all"],
      },
      work("File review", Files, "review"),
      work("Urgent cases", ShieldAlert, "urgent"),
    ],
  },
  {
    id: "documents",
    label: "Documents",
    icon: FolderOpen,
    items: [
      { label: "All documents", icon: Files, href: documentsHref() },
      {
        label: "Customer folders",
        icon: Folders,
        href: documentsHref("folders"),
      },
      {
        label: "Missing items",
        icon: ClipboardList,
        href: documentsHref("missing"),
        count: ["documents", "missing"],
      },
      { label: "Requests", icon: Send, href: documentsHref("requests") },
      {
        label: "Activity log",
        icon: History,
        href: documentsHref("activity"),
      },
      {
        label: "On hold",
        icon: ShieldEllipsis,
        href: `${documentsHref()}?view=on_hold`,
        count: ["documents", "on_hold"],
      },
    ],
  },
  {
    id: "billing",
    label: "Billing",
    icon: ReceiptText,
    permission: "billing.view",
    items: [
      { label: "Invoices", icon: ReceiptText, href: invoicesHref },
      { label: "Payments", icon: Wallet, href: paymentsHref },
      {
        label: "New invoice",
        icon: Plus,
        href: newInvoiceHref(),
        permission: "billing.manage",
      },
    ],
  },
  {
    id: "practice",
    label: "Practice",
    icon: ChartColumn,
    permission: "practice.manage",
    items: [
      {
        label: "Practice reports",
        icon: ChartColumn,
        href: reportsHref,
        permission: "reports.view",
      },
      { label: "Staff & permissions", icon: ShieldCheck, href: teamHref },
      {
        label: "Practice settings",
        icon: Settings2,
        href: practiceSettingsHref,
      },
      { label: "Activity log", icon: History, href: practiceActivityHref },
    ],
  },
  {
    id: "quick-actions",
    label: "Quick actions",
    icon: Zap,
    items: [
      {
        label: "Start service",
        icon: UserRoundPlus,
        href: startHref(),
      },
      {
        label: "New engagement",
        icon: FolderPlus,
        href: startHref({ existing: 1 }),
        forOpenCustomer: true,
      },
      {
        label: "Log CRA notice",
        icon: FileWarning,
        href: startHref({ service: "cra_letter" }),
        service: "cra_letter",
        forOpenCustomer: true,
      },
      {
        label: "Receive document",
        icon: FileInput,
        panel: "receive-document",
        permission: "documents.receive",
      },
    ],
  },
];

// Where an address belongs. A list without its own menu item, such as one
// service type, belongs to the first group.
export function findActive(pathname, searchParams) {
  const view = searchParams.get("view");
  if (pathname.startsWith(`${customersHref}/`))
    return { group: 1, item: navigation[1].items[0] };
  // Requests belong to the inbox, where most of them start.
  if (pathname.startsWith(ticketHref("")))
    return { group: 0, item: navigation[0].items[1] };
  if (pathname.startsWith(engagementHref("")))
    return {
      group: 2,
      item: /\/(preparation|signature)$/.test(pathname)
        ? navigation[2].items.find(({ href }) => href === preparationQueueHref)
        : null,
    };
  if (pathname.startsWith(`${documentsHref("folders")}/`))
    return { group: 3, item: navigation[3].items[1] };
  const address = [pathname, searchParams].join("?").replace(/\?$/, "");
  const all = navigation.flatMap(({ items }, group) =>
    items.map((item) => ({ group, item })),
  );
  return (
    all.find(({ item }) => item.href === address) ??
    all.find(
      ({ item }) =>
        item.href?.split("?")[0] === pathname &&
        (!item.view || item.view === view),
    ) ??
    // One invoice belongs to the list of invoices.
    (pathname.startsWith(`${invoicesHref}/`)
      ? { group: 4, item: navigation[4].items[0] }
      : null) ??
    // One document belongs to the list of all documents.
    (pathname.startsWith(`${documentsHref()}/`)
      ? { group: 3, item: navigation[3].items[0] }
      : { group: 0, item: null })
  );
}
