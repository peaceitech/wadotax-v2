"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  AlarmClock,
  ChevronDown,
  CircleHelp,
  Search,
  UserRoundCog,
} from "lucide-react";
import { cn } from "cn";
import { isFictional } from "@/services";
import { forgetLists } from "@/hooks/use-list-state";
import {
  dashboardHref,
  findActive,
  getOpenCustomer,
  navigation,
  settingsHref,
  startHref,
  workHref,
} from "./navigation";
import { useStaff } from "./staff-context";
import { StaffLogo } from "./staff-logo";
import styles from "./shell.module.css";

// `compact` shows icons only. `onNavigate` closes the mobile drawer. With
// `slot`, a ref, the menu makes room for the steps of an intake.
export function Sidebar({ compact = false, onExpand, onNavigate, slot }) {
  const { summary, openPanel } = useStaff();
  const counts = summary.data?.views;
  const files = summary.data?.documents;
  const openCustomer = getOpenCustomer(usePathname());
  const open = (panel) => {
    onNavigate?.();
    openPanel(panel);
  };
  // The menu opens each list fresh. Back links return to it as it was.
  const navigate = () => {
    forgetLists();
    onNavigate?.();
  };

  return (
    <div className={cn(styles.sidebar, compact && styles.compact)}>
      <div className={styles.brand}>
        <Link
          href={dashboardHref}
          aria-label="WadoTax Services dashboard"
          onClick={onNavigate}
        >
          <StaffLogo compact={compact} />
        </Link>
      </div>
      {slot ? (
        <div ref={slot} className={styles.slot} />
      ) : (
        <>
          <Navigation
            compact={compact}
            counts={counts}
            files={files}
            prepared={summary.data?.preparations}
            onPanel={(kind) => open({ kind })}
            onExpand={onExpand}
            onNavigate={navigate}
            onLeave={onNavigate}
            onStart={
              openCustomer &&
              (({ service }) =>
                open({ kind: "start", customerId: openCustomer, service }))
            }
          />
          <div className={styles.shortcuts}>
            <p>Shortcuts</p>
            <button
              type="button"
              title="Find customer"
              onClick={() => open({ kind: "find-customer" })}
            >
              <Search />
              <span>Find customer</span>
            </button>
            <Link
              href={workHref({ view: "alerts" })}
              title="Priority alerts"
              onClick={navigate}
            >
              <AlarmClock />
              <span>Priority alerts</span>
              {counts && <em>{counts.alerts}</em>}
            </Link>
          </div>
        </>
      )}
      <div className={styles.foot}>
        <Link href={settingsHref} title="Profile settings" onClick={onNavigate}>
          <UserRoundCog />
          <span>Profile settings</span>
        </Link>
        <button
          type="button"
          title="Help and shortcuts"
          onClick={() => open({ kind: "help" })}
        >
          <CircleHelp />
          <span>Help & shortcuts</span>
        </button>
        {isFictional && (
          <p className={styles.demo}>Demo · Fictional data only</p>
        )}
      </div>
    </div>
  );
}

// `onNavigate` opens lists fresh. `onLeave` keeps them, for coming back after
// starting a service. `onStart` is there while a customer's page is open.
function Navigation({
  compact,
  counts,
  files,
  prepared,
  onPanel,
  onExpand,
  onNavigate,
  onLeave,
  onStart,
}) {
  const id = useId();
  const { can } = useStaff();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const active = findActive(pathname, searchParams);
  // Each keeps its own number, which findActive() uses.
  const groups = navigation
    .map((group, index) => ({ ...group, index }))
    .filter(({ permission }) => !permission || can(permission));

  // Moving to another page opens its group. A group that staff opened or
  // closed stays that way until then. -1 means that all are closed.
  const location = `${pathname} ${searchParams}`;
  const [choice, setChoice] = useState({ location, group: active.group });
  const openGroup = choice.location === location ? choice.group : active.group;

  function toggle(index) {
    const closing = !compact && openGroup === index;
    if (compact) onExpand();
    setChoice({ location, group: closing ? -1 : index });
  }

  return (
    <nav aria-label="Staff navigation">
      <div
        className={cn(styles.tree, openGroup < 0 && styles.folded)}
        style={{
          "--at": groups.findIndex(
            ({ index }) => index === (openGroup < 0 ? active.group : openGroup),
          ),
        }}
      >
        {groups.map(({ index, ...group }) => {
          const isOpen = openGroup === index;
          const isShown = isOpen && !compact;
          return (
            <div key={group.id} className={cn(isOpen && styles.opened)}>
              <button
                type="button"
                className={styles.group}
                title={compact ? group.label : undefined}
                aria-expanded={isShown}
                aria-controls={`${id}-${group.id}`}
                onClick={() => toggle(index)}
              >
                <group.icon />
                <span>{group.label}</span>
                <ChevronDown />
              </button>
              <div
                id={`${id}-${group.id}`}
                className={styles.branch}
                inert={!isShown}
              >
                <ul>
                  {group.items
                    .filter(({ permission }) => !permission || can(permission))
                    .map((item) => {
                      const isActive = active.item === item;
                      const content = (
                        <>
                          <item.icon />
                          <span>{item.label}</span>
                          {item.view && counts && <em>{counts[item.view]}</em>}
                          {item.files && files && <em>{files[item.files]}</em>}
                          {item.prepared && prepared && (
                            <em>{prepared[item.prepared]}</em>
                          )}
                        </>
                      );
                      return (
                        <li key={item.label}>
                          {item.panel ? (
                            <button
                              type="button"
                              onClick={() => onPanel(item.panel)}
                            >
                              {content}
                            </button>
                          ) : !(item.forOpenCustomer && onStart) ? (
                            <Link
                              href={item.href}
                              aria-current={isActive ? "page" : undefined}
                              onClick={
                                item.href.startsWith(startHref())
                                  ? onLeave
                                  : onNavigate
                              }
                            >
                              {content}
                            </Link>
                          ) : (
                            <button type="button" onClick={() => onStart(item)}>
                              {content}
                            </button>
                          )}
                        </li>
                      );
                    })}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
    </nav>
  );
}
