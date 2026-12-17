import {
  BriefcaseBusiness,
  CalendarDays,
  Files,
  FileWarning,
  FolderPlus,
  Folders,
  LayoutDashboard,
  ListChecks,
  MessagesSquare,
  PanelsTopLeft,
  PhoneCall,
  ShieldAlert,
  UserRoundPlus,
  UserRoundSearch,
  Users,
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
export const settingsHref = "/staff/settings";
export const customerHref = (id, tab) =>
  `${customersHref}/${id}${tab ? `?tab=${tab}` : ""}`;
export const engagementHref = (id) => `/staff/engagements/${id}`;
export const intakeHref = (id) => `${engagementHref(id)}/intake`;
export const isIntake = (pathname) =>
  /^\/staff\/engagements\/[^/]+\/intake$/.test(pathname ?? "");

// The customer whose page is open, so that quick actions apply to them.
export const getOpenCustomer = (pathname) =>
  pathname.match(/^\/staff\/customers\/([^/]+)$/)?.[1] ?? null;

const places = [
  [dashboardHref, "dashboard"],
  ["/staff/work", "work list"],
  ["/staff/engagements/", "case"],
  [`${customersHref}/`, "Customer 360"],
  [customersHref, "customers"],
];
// Where a "Back" link leads: the previous page, if it has a name above.
export function getBack(previousHref, fallback) {
  // An intake belongs to its case, so nothing goes back to it.
  if (isIntake(previousHref)) return fallback;
  const place = places.find(([path]) => previousHref?.startsWith(path));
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
  href: workHref({ view }),
});

// Each item opens a page. With `forOpenCustomer` it instead starts a service
// for the customer whose page is open. `view` names a list of work and the
// count beside the label.
export const navigation = [
  {
    id: "workspace",
    label: "Workspace",
    icon: PanelsTopLeft,
    items: [
      { label: "Dashboard", icon: LayoutDashboard, href: dashboardHref },
      work("My tasks", ListChecks, "my_tasks"),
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
      work("File review", Files, "review"),
      work("Urgent cases", ShieldAlert, "urgent"),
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
    ],
  },
];

// Where an address belongs. A list without its own menu item, such as one
// service type, belongs to the first group.
export function findActive(pathname, searchParams) {
  const view = searchParams.get("view");
  if (pathname.startsWith(`${customersHref}/`))
    return { group: 1, item: navigation[1].items[0] };
  if (pathname.startsWith(engagementHref(""))) return { group: 2, item: null };
  const address = [pathname, searchParams].join("?").replace(/\?$/, "");
  const all = navigation.flatMap(({ items }, group) =>
    items.map((item) => ({ group, item })),
  );
  return (
    all.find(({ item }) => item.href === address) ??
    all.find(
      ({ item }) =>
        item.href.split("?")[0] === pathname &&
        (!item.view || item.view === view),
    ) ?? { group: 0, item: null }
  );
}
