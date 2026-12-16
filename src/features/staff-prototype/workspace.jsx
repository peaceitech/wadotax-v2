"use client";
import { useState } from "react";
import { Button } from "@base-ui/react/button";
import {
  PanelsTopLeft,
  ClipboardList,
  Files,
  ReceiptText,
  Search,
  Plus,
  ChevronRight,
  X,
  CircleCheck,
  Inbox,
  FolderClock,
  ArrowUpRight,
  Monitor,
  Phone,
  Mail,
  MessageCircle,
  UserRound,
  RotateCcw,
  Menu,
} from "lucide-react";
import { useRequest } from "@/hooks/use-request";
import { accessModes, staffRoles } from "@/lib/constants";
import {
  accessModeLabels,
  channelLabels,
  engagementStatusLabels,
  errorMessages,
  serviceLabels,
  staffRoleLabels,
} from "@/lib/labels";
import { resetFictionalData } from "@/services/prototype";
import { CaseDrawer } from "./case-drawer";
import { loadQueue } from "./case-records";
import { StatusPill } from "./status-pill";
import "./workspace.css";

const channelIcons = {
  whatsapp: MessageCircle,
  phone: Phone,
  email: Mail,
  website: Monitor,
  walk_in: UserRound,
};
const sections = ["Work queue", "Intake", "Documents", "Invoices"];
const icons = [PanelsTopLeft, ClipboardList, Files, ReceiptText];
const cards = [
  ["all", "All cases", Inbox],
  ["intake", engagementStatusLabels.intake, ClipboardList],
  ["missing_documents", engagementStatusLabels.missing_documents, FolderClock],
  ["ready", engagementStatusLabels.ready, CircleCheck],
];

const inArea = (area) => (item) =>
  area === 1
    ? ["intake", "follow_up"].includes(item.status)
    : area === 2
      ? item.verified && item.status !== "ready"
      : true;

const searchText = (item) =>
  [
    item.name,
    item.reference,
    serviceLabels[item.service],
    channelLabels[item.channel],
    engagementStatusLabels[item.status],
  ]
    .join(" ")
    .toLowerCase();

export function Workspace() {
  const { status, data, error, reload } = useRequest(loadQueue);
  const [role, setRole] = useState(staffRoles[0]),
    [area, go] = useState(0),
    [filter, pick] = useState("all"),
    [term, search] = useState(""),
    [route, via] = useState("all"),
    [opened, open] = useState(null),
    [menu, toggle] = useState(false),
    [notice, say] = useState("");
  const docOnly = role === "document_reviewer",
    canBill = role === "business_admin";
  const list = data?.items ?? [];

  function nav(i) {
    go(i);
    pick("all");
    search("");
    via("all");
    toggle(false);
    say("");
  }
  function openCase(item) {
    const tab = !item ? 0 : docOnly || area === 2 ? 2 : area === 3 ? 3 : 0;
    open({ item, tab });
    say("");
  }
  function saved(engagement) {
    open(null);
    nav(docOnly ? 2 : 0);
    say(
      `${engagement.customer.displayName} saved · ${engagementStatusLabels[engagement.status]}`,
    );
    reload();
  }
  async function reset() {
    if (!confirm("Reset all demo changes?")) return;
    await resetFictionalData();
    nav(docOnly ? 2 : 0);
    reload();
  }

  const visible = list.filter(
    (item) =>
      inArea(area)(item) &&
      (filter === "all" || filter === item.status) &&
      (route === "all" || item.accessMode === route) &&
      searchText(item).includes(term.toLowerCase()),
  );
  return (
    <div className="shell">
      <aside className={menu ? "expanded" : ""}>
        <div className="brand">
          Wado<span>Tax</span>
          <button
            className="mobile"
            onClick={() => toggle(false)}
            aria-label="Close menu"
          >
            <X />
          </button>
        </div>
        <small>Workspace</small>
        {sections.map((s, i) => {
          let Icon = icons[i];
          return (
            <Button
              key={s}
              disabled={(docOnly && i !== 2) || (i === 3 && !canBill)}
              className={area === i ? "active" : ""}
              onClick={() => nav(i)}
            >
              <Icon />
              {s}
            </Button>
          );
        })}
        <div className="bottom">
          <small>Preview role</small>
          <select
            aria-label="Preview role"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              nav(e.target.value === "document_reviewer" ? 2 : 0);
            }}
          >
            {staffRoles.map((code) => (
              <option key={code} value={code}>
                {staffRoleLabels[code]}
              </option>
            ))}
          </select>
          <Button onClick={reset}>
            <RotateCcw />
            Reset demo
          </Button>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <span>Staff workspace</span>
          <ChevronRight />
          {sections[area]}
          <b>Demo · Fictional data only</b>
        </header>
        <article>
          <div className="heading">
            <div>
              <h1>{sections[area]}</h1>
              <p>
                {
                  [
                    "Manage requests across all three service routes.",
                    "Complete missing answers and follow up.",
                    "Verified cases with outstanding document work.",
                    "Preview sample fees and print draft invoices.",
                  ][area]
                }
              </p>
            </div>
            {!docOnly && (
              <Button
                className="primary"
                disabled={!data}
                onClick={() => openCase(null)}
              >
                <Plus />
                New intake
              </Button>
            )}
          </div>
          {notice && <div role="status">{notice}</div>}
          {area === 0 && (
            <div className="cards">
              {cards.map(([code, label, I]) => (
                <Button
                  className={filter === code ? "chosen" : ""}
                  key={code}
                  onClick={() => pick(code)}
                >
                  <I />
                  {label}
                  <strong>
                    {!data
                      ? "–"
                      : code === "all"
                        ? list.length
                        : list.filter((item) => item.status === code).length}
                  </strong>
                  <ArrowUpRight />
                </Button>
              ))}
            </div>
          )}
          <section>
            <div className="tools">
              <h2>
                Cases <em>{visible.length}</em>
              </h2>
              <label>
                <Search />
                <input
                  type="search"
                  placeholder="Search name, ID or service"
                  aria-label="Search cases"
                  value={term}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <select
                aria-label="Filter route"
                value={route}
                onChange={(e) => via(e.target.value)}
              >
                <option value="all">All routes</option>
                {accessModes.map((code) => (
                  <option key={code} value={code}>
                    {accessModeLabels[code]}
                  </option>
                ))}
              </select>
            </div>
            <div className="row labels">
              <span>Customer</span>
              <span>Service</span>
              <span>Route</span>
              <span>Contact</span>
              <span>{area === 3 ? "Sample fee" : "Status"}</span>
            </div>
            {visible.map((x) => {
              const Icon = channelIcons[x.channel];
              return (
                <Button
                  className="row entry"
                  key={x.id}
                  onClick={() => openCase(x)}
                >
                  <div className="person">
                    <i>
                      {x.name
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")}
                    </i>
                    <div>
                      {x.name}
                      <p>{x.reference}</p>
                    </div>
                  </div>
                  <span>
                    {serviceLabels[x.service]}
                    <p>{x.taxYear}</p>
                  </span>
                  <span>{accessModeLabels[x.accessMode]}</span>
                  <span className="contact">
                    <Icon />
                    {channelLabels[x.channel]}
                  </span>
                  {area === 3 ? (
                    <span>${x.feeCents / 100} CAD</span>
                  ) : (
                    <StatusPill status={x.status} />
                  )}
                  <ChevronRight />
                </Button>
              );
            })}
            {!data && status === "loading" && (
              <p className="notice" aria-live="polite">
                Loading cases…
              </p>
            )}
            {error && (
              <p className="notice" role="alert">
                {errorMessages[error.code]}{" "}
                <Button className="retry" onClick={reload}>
                  Try again
                </Button>
              </p>
            )}
            {data && !visible.length && (
              <Button className="empty" onClick={() => nav(area)}>
                No matching cases · Clear filters
              </Button>
            )}
          </section>
          <p className="foot">
            Sample records and fees only. Changes clear on refresh. No files or
            messages are sent.
          </p>
        </article>
      </main>
      {opened && (
        <CaseDrawer
          item={opened.item}
          role={role}
          initialTab={opened.tab}
          offerings={data.offerings}
          onClose={() => open(null)}
          onSaved={saved}
        />
      )}
    </div>
  );
}
