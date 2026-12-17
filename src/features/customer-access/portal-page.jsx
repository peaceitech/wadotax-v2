"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BriefcaseBusiness,
  CheckCheck,
  Ellipsis,
  Files,
  House,
  ListChecks,
  LockKeyhole,
  MessageCircleQuestionMark,
  X,
} from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { Button } from "@/components/ui/button";
import { settleDraft } from "@/features/intake/draft-store";
import { useRequest } from "@/hooks/use-request";
import { access, documentRequirements, intake } from "@/services/customer";
import { CustomerIntake } from "./customer-intake";
import { CustomerFrame } from "./frame";
import { PortalSignature } from "./portal-signature";
import { usePortal } from "./portal-context";
import { PortalDialog } from "./portal-dialogs";
import {
  Actions,
  DocumentList,
  Help,
  Home,
  More,
  MyService,
  NextAppointment,
  Services,
} from "./portal-sections";
import { Question, Questions } from "./questions";
import styles from "./customer-access.module.css";

const services = { intake, documentRequirements };

const nav = [
  ["home", "Home", House],
  ["actions", "My actions", ListChecks],
  ["documents", "Documents", Files],
  ["services", "Services", BriefcaseBusiness],
  ["more", "More", Ellipsis],
];
const titles = {
  actions: ["My actions", "What needs your attention, and what you finished."],
  documents: ["Documents", "What you sent, and what we still need."],
  services: ["My services", "Follow the progress of your work."],
  more: ["More", "Questions, appointments, invoices and support."],
  questions: ["Questions", "Ask us, or send a letter from the CRA."],
};
const sections = {
  home: Home,
  actions: Actions,
  documents: DocumentList,
  services: Services,
  more: More,
  questions: Questions,
};
// Sections without their own place in the menu. With a `caseId` they show one
// record on its own page, and the link goes back to the list.
const parents = {
  intake: ["actions", "Back to my actions"],
  sign: ["actions", "Back to my actions"],
  questions: ["more", "Back to questions"],
};

const getFirstName = ({ type, displayName }) =>
  type === "corporation" ? displayName : displayName.split(" ")[0];
const getInitials = (name) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0])
    .join("");

/*
 * One section of the portal of a registered customer. The server decides whose
 * it is: nothing here says which customer to load. Every section reads the
 * same answer, so counts, cards and lists always agree.
 */
export function PortalPage({ section, caseId }) {
  const { hrefOf, last, remember, notice, notify } = usePortal();
  // { kind, action } or { kind, appointment } of the open dialog.
  const [dialog, setDialog] = useState(null);
  const { data, error, reload } = useRequest(
    async (signal) => {
      // Answers that are still being saved decide what comes next.
      await Promise.all(
        (last?.services ?? []).map(({ id }) => settleDraft(id)),
      );
      const home = await access.getHome({}, { signal });
      // A page that was left must not change the one that is open.
      if (!signal.aborted) remember(home);
      return home;
    },
    `${section} ${caseId ?? ""}`,
  );
  if (["unauthenticated", "forbidden"].includes(error?.code))
    return (
      <CustomerFrame>
        <SignedOut />
      </CustomerFrame>
    );
  const home = data ?? last;
  if (error || !home)
    return (
      <CustomerFrame>
        {error ? (
          <ErrorNotice error={error} onRetry={reload} />
        ) : (
          <CardSkeleton label="Loading your services" />
        )}
      </CustomerFrame>
    );

  const { customer } = home;
  const open = home.actions.filter(({ done }) => !done).length;
  const current = parents[section]?.[0] ?? section;
  const listOf = section === "questions" ? "questions" : current;
  const menu = (
    <nav aria-label="Customer portal" className={styles.nav}>
      {nav.map(([id, label, Icon]) => (
        <Link
          key={id}
          href={hrefOf(id)}
          aria-current={current === id ? "page" : undefined}
          onClick={() => notify(null)}
        >
          <Icon aria-hidden="true" />
          {label}
          {id === "actions" && open > 0 && (
            <em>
              {open}
              <span className="sr-only"> to do</span>
            </em>
          )}
        </Link>
      ))}
    </nav>
  );
  const account = (
    <button
      type="button"
      className={styles.account}
      aria-label={`My profile, ${customer.displayName}`}
      onClick={() => setDialog({ kind: "profile" })}
    >
      <b aria-hidden="true">{getInitials(customer.displayName)}</b>
      <span>{getFirstName(customer)}</span>
    </button>
  );
  const shared = { home, hrefOf, onOpen: setDialog };
  const Section = sections[section];
  const [title, detail] = titles[section] ?? [
    `Hello, ${getFirstName(customer)}`,
    open
      ? `You have ${open} ${open === 1 ? "action" : "actions"} to complete.`
      : "You have nothing to do right now.",
  ];
  return (
    <CustomerFrame nav={menu} account={account}>
      {caseId ? (
        <>
          <ButtonLink
            variant="ghost"
            className="mb-3 -ml-2"
            href={hrefOf(listOf)}
          >
            <ArrowLeft data-icon="inline-start" />
            {parents[section][1]}
          </ButtonLink>
          {section === "sign" ? (
            <PortalSignature key={caseId} id={caseId} onChange={reload} />
          ) : section === "questions" ? (
            <Question key={caseId} id={caseId} />
          ) : (
            <CustomerIntake
              key={caseId}
              engagementId={caseId}
              services={services}
            />
          )}
        </>
      ) : (
        <>
          <div className={styles.title}>
            <div>
              <h1>{title}</h1>
              <p>{detail}</p>
            </div>
            <Button
              variant="outline"
              onClick={() => setDialog({ kind: "help" })}
            >
              <MessageCircleQuestionMark data-icon="inline-start" />
              Ask WadoTax
            </Button>
          </div>
          <div role="status">
            {notice && (
              <p className={styles.notice}>
                <CheckCheck aria-hidden="true" />
                <span>{notice}</span>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  aria-label="Dismiss"
                  onClick={() => notify(null)}
                >
                  <X />
                </Button>
              </p>
            )}
          </div>
          <div className={styles.columns}>
            <div className={styles.stack}>
              <Section {...shared} />
            </div>
            <div className={styles.stack}>
              {section !== "services" && <MyService {...shared} />}
              {["home", "services"].includes(section) && (
                <NextAppointment {...shared} />
              )}
              <Help onOpen={setDialog} />
            </div>
          </div>
        </>
      )}
      <PortalDialog
        dialog={dialog}
        home={home}
        onClose={() => setDialog(null)}
        onDone={(message) => {
          setDialog(null);
          notify(message);
          reload();
        }}
      />
    </CustomerFrame>
  );
}

function SignedOut() {
  return (
    <section className={styles.closed}>
      <LockKeyhole aria-hidden="true" />
      <h1>Sign in to continue</h1>
      <p>
        Online sign-in is not available yet. Our team can help you by phone,
        WhatsApp or at the office, and you never need an account.
      </p>
      <div>
        <ButtonLink href="/welcome">See all options</ButtonLink>
      </div>
    </section>
  );
}
