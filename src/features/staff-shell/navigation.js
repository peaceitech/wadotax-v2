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

export const settingsHref = "/staff/settings";
export const customerHref = (id, tab) =>
  `${customersHref}/${id}${tab ? `?tab=${tab}` : ""}`;
export const engagementHref = (id) => `/staff/engagements/${id}`;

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

// Each item opens a page (href) or a centred form (panel). With
// `forOpenCustomer` the form starts with the customer whose page is open. `view` names a list of work
// and the count beside the label.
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
        panel: { kind: "choose-customer", title: "Start service" },
      },
      {
        label: "New engagement",
        icon: FolderPlus,
        panel: {
          kind: "choose-customer",
          title: "Choose customer",
          existingOnly: true,
          forOpenCustomer: true,
        },
      },
      {
        label: "Log CRA notice",
        icon: FileWarning,
        panel: {
          kind: "choose-customer",
          title: "Log CRA notice",
          service: "cra_letter",
          forOpenCustomer: true,
        },
      },
    ],
  },
];

// Where an address belongs. A list without its own menu item, such as one
// service type, belongs to the first group.
export function findActive(pathname, view) {
  if (pathname.startsWith(`${customersHref}/`))
    return findActive(customersHref, null);
  if (pathname.startsWith(engagementHref(""))) return { group: 2, item: null };
  for (const [group, { items }] of navigation.entries())
    for (const item of items)
      if (
        item.href?.split("?")[0] === pathname &&
        (!item.view || item.view === view)
      )
        return { group, item };
  return { group: 0, item: null };
}
