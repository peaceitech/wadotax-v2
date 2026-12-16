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

// A filtered list of work. The address holds codes only, never a name or
// anything that was typed.
export const workHref = (query) => `/staff/work?${new URLSearchParams(query)}`;

const work = (label, icon, view) => ({
  label,
  icon,
  view,
  href: workHref({ view }),
});

// Each item opens a page (href) or a side panel. `view` names a list of work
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
        },
      },
      {
        label: "Log CRA notice",
        icon: FileWarning,
        panel: {
          kind: "choose-customer",
          title: "Log CRA notice",
          service: "cra_letter",
        },
      },
    ],
  },
];

// Where an address belongs. A list without its own menu item, such as one
// service type, belongs to the first group.
export function findActive(pathname, view) {
  for (const [group, { items }] of navigation.entries())
    for (const item of items)
      if (
        item.href?.split("?")[0] === pathname &&
        (!item.view || item.view === view)
      )
        return { group, item };
  return { group: 0, item: null };
}
