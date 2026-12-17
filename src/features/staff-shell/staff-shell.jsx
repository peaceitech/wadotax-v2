"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  CircleCheck,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
} from "lucide-react";
import { cn } from "cn";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { PanelHost } from "@/features/staff-panels/panel-host";
import { usePreferences } from "@/hooks/use-preferences";
import { useRequest } from "@/hooks/use-request";
import { staffRoleLabels } from "@/lib/labels";
import { currentUser, dashboard, isFictional } from "@/services";
import { AlertsMenu } from "./alerts-menu";
import { isIntake, settingsHref } from "./navigation";
import { Sidebar } from "./sidebar";
import { StaffAvatar } from "./staff-avatar";
import { StaffContext } from "./staff-context";
import { StaffTheme } from "./staff-theme";
import styles from "./shell.module.css";

const DRAWER_ENDS_AT = "(min-width: 1011px)";
const TOAST_TIME = 3500;

export function StaffShell({ children }) {
  const [revision, setRevision] = useState(0);
  const [panel, setPanel] = useState(null);
  const [compact, setCompact] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [sidebarSlot, setSidebarSlot] = useState(null);
  const [message, setMessage] = useState(null);
  const timer = useRef(null);
  // Settings can also be left through a search result or a demo role change.
  const beforeLeaveRef = useRef(null);

  // The address of the page before this one, for "Back" links.
  const pathname = usePathname();
  const href = [pathname, useSearchParams().toString()]
    .filter(Boolean)
    .join("?");
  const [trail, setTrail] = useState({ pathname, href, previousHref: null });
  if (trail.href !== href)
    setTrail({
      pathname,
      href,
      previousHref:
        trail.pathname === pathname ? trail.previousHref : trail.href,
    });
  const { previousHref } = trail;

  const user = useRequest((signal) => currentUser.get({}, { signal }));
  const summary = useRequest(
    (signal) => dashboard.getSummary({}, { signal }),
    revision,
    { keepPrevious: true },
  );

  const openPanel = useCallback((next) => {
    setDrawer(false);
    setPanel(next);
  }, []);
  // Until the person is known, actions are offered and the server decides.
  const permissions = user.data?.permissions;
  const can = useCallback(
    (permission) => permissions?.includes(permission) ?? true,
    [permissions],
  );
  const closePanel = useCallback(() => setPanel(null), []);
  const refresh = useCallback(() => setRevision((current) => current + 1), []);
  const notify = useCallback((text) => {
    clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(null), TOAST_TIME);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    function onKeyDown(event) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !event.altKey &&
        !event.shiftKey
      ) {
        event.preventDefault();
        openPanel({ kind: "find-customer" });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openPanel]);

  useEffect(() => {
    const media = window.matchMedia(DRAWER_ENDS_AT);
    const close = () => setDrawer(false);
    media.addEventListener("change", close);
    return () => media.removeEventListener("change", close);
  }, []);

  const context = useMemo(
    () => ({
      user,
      summary,
      revision,
      refresh,
      openPanel,
      closePanel,
      notify,
      can,
      previousHref,
      sidebarSlot,
      beforeLeaveRef,
    }),
    [
      user,
      summary,
      revision,
      refresh,
      openPanel,
      closePanel,
      notify,
      can,
      previousHref,
      sidebarSlot,
    ],
  );

  return (
    <StaffContext value={context}>
      <StaffTheme />
      <div className={styles.shell} data-compact={compact}>
        <aside className={styles.rail}>
          <Sidebar
            compact={compact}
            onExpand={() => setCompact(false)}
            slot={isIntake(pathname) ? setSidebarSlot : null}
          />
        </aside>
        <Sheet open={drawer} onOpenChange={setDrawer}>
          <SheetContent
            side="left"
            className="block gap-0 overflow-y-auto bg-brand-navy data-[side=left]:w-[235px] data-[side=left]:border-r-0 [&>[data-slot=sheet-close]]:text-brand-white [&>[data-slot=sheet-close]]:hover:bg-brand-white/10"
          >
            <SheetTitle className="sr-only">Menu</SheetTitle>
            <Sidebar onNavigate={() => setDrawer(false)} />
          </SheetContent>
        </Sheet>

        <div className={styles.body}>
          <Header
            user={user.data}
            alerts={summary.data?.views.alerts ?? 0}
            compact={compact}
            onCompact={() => setCompact(!compact)}
            onMenu={() => setDrawer(true)}
            openPanel={openPanel}
          />
          <main className={styles.main}>{children}</main>
        </div>
      </div>

      <PanelHost panel={panel} />
      <div role="status">
        {message && (
          <div className={styles.toast}>
            <CircleCheck aria-hidden="true" />
            {message}
          </div>
        )}
      </div>
    </StaffContext>
  );
}

function Header({ user, alerts, compact, onCompact, onMenu, openPanel }) {
  const [preferences, setPreferences] = usePreferences();
  const dark = preferences.theme === "dark";
  const showDot = preferences.priorityIndicator && alerts > 0;
  return (
    <header className={styles.header}>
      <button
        type="button"
        aria-label="Open navigation"
        aria-haspopup="dialog"
        className={cn(styles.iconButton, styles.mobileOnly)}
        onClick={onMenu}
      >
        <Menu />
      </button>
      <button
        type="button"
        aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
        className={cn(styles.iconButton, styles.desktopOnly)}
        onClick={onCompact}
      >
        {compact ? <PanelLeftOpen /> : <PanelLeftClose />}
      </button>
      <button
        type="button"
        aria-label="Find customer or ID"
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+K Meta+K"
        className={styles.search}
        onClick={() => openPanel({ kind: "find-customer" })}
      >
        <Search />
        <span>Find customer or ID</span>
        <kbd>Ctrl K</kbd>
      </button>
      <div className={styles.headerEnd}>
        <button
          type="button"
          aria-label={dark ? "Use light theme" : "Use dark theme"}
          className={styles.iconButton}
          onClick={() => setPreferences({ theme: dark ? "light" : "dark" })}
        >
          {dark ? <Sun /> : <Moon />}
        </button>
        <AlertsMenu
          count={alerts}
          showDot={showDot}
          className={styles.iconButton}
          dotClassName={styles.dot}
        />
        <Link
          href={settingsHref}
          aria-label={
            user ? `Profile settings, ${user.displayName}` : "Profile settings"
          }
          className={styles.identity}
        >
          {user ? (
            <>
              <StaffAvatar name={user.displayName} photoUrl={user.photoUrl} />
              <span>
                <span>{user.displayName}</span>
                <small>
                  {staffRoleLabels[user.roles[0]]}
                  {isFictional && " · Demo"}
                </small>
              </span>
            </>
          ) : (
            <Skeleton className="size-[38px] rounded-full" />
          )}
          <ChevronDown aria-hidden="true" />
        </Link>
      </div>
    </header>
  );
}
