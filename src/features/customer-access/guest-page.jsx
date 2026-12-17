"use client";

import { useEffect, useRef, useState } from "react";
import { Clock3, MessageCircle } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { buttonVariants } from "@/components/ui/button";
import { contact, whatsAppHref } from "@/features/welcome/links";
import { useRequest } from "@/hooks/use-request";
import { access } from "@/services/customer";
import { CustomerFrame } from "./frame";
import {
  ActionCard,
  describeReason,
  describeService,
  SendButton,
  ServiceProgress,
} from "./parts";
import styles from "./customer-access.module.css";

// Reads the secret from the address and takes it out, so that it does not
// stay in the history, a bookmark or a screenshot.
function takeSecret() {
  const { hash, pathname, search } = window.location;
  if (hash.length < 2) return null;
  window.history.replaceState(null, "", pathname + search);
  return decodeURIComponent(hash.slice(1));
}

const labels = { upload: "Upload only", status: "Status only" };

/*
 * What a guest link opens: one requested document, or the progress of one
 * service. The link alone decides which. No account is needed.
 */
export function GuestPage({ token }) {
  const secret = useRef(token);
  const opened = useRef(false);
  const [round, setRound] = useState(0);
  const { data, error, reload } = useRequest(async (signal) => {
    secret.current ??= takeSecret();
    if (opened.current || !secret.current)
      return access.getLink({}, { signal });
    const link = await access.openLink({ token: secret.current }, { signal });
    opened.current = true;
    return link;
  }, String(round));
  // Another link pasted into this tab changes only the part after the #.
  useEffect(() => {
    const openNext = () => {
      if (window.location.hash.length < 2) return;
      secret.current = null;
      opened.current = false;
      setRound((current) => current + 1);
    };
    window.addEventListener("hashchange", openNext);
    return () => window.removeEventListener("hashchange", openNext);
  }, []);

  return (
    <CustomerFrame label={data && !error ? labels[data.scope] : null}>
      {error?.code === "guest_link_expired" ? (
        <Expired />
      ) : error ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : !data ? (
        <CardSkeleton label="Opening your link" />
      ) : data.scope === "status" ? (
        <>
          <h1>Your service status</h1>
          <p className={styles.intro}>
            This link shows the progress of one service.
          </p>
          <ServiceProgress item={data} />
        </>
      ) : (
        <Upload link={data} onSent={reload} />
      )}
    </CustomerFrame>
  );
}

function Upload({ link, onSent }) {
  const { item } = link;
  const missing = item.status === "missing";
  return (
    <>
      <h1>Send a document</h1>
      <p className={styles.intro}>
        {describeService(link)}. This link accepts one document. No account is
        needed.
      </p>
      <div role="status">
        {missing ? (
          <ActionCard
            label="Your next action"
            title={item.label}
            detail={
              describeReason(item) ||
              "Send a copy, or bring it to our Toronto office."
            }
          >
            <SendButton
              item={item}
              send={(values, options) => access.uploadToLink(values, options)}
              onSent={onSent}
            />
          </ActionCard>
        ) : (
          <ActionCard
            done
            label={item.status === "received" ? "Received" : "Nothing to do"}
            title={
              item.status === "received"
                ? "Thank you. We have your document."
                : "This document is no longer needed."
            }
            detail={
              item.status === "received"
                ? "Our team will check it. You can close this page."
                : "You can close this page."
            }
          />
        )}
      </div>
    </>
  );
}

// The same words for an expired, revoked or wrong link.
function Expired() {
  return (
    <section className={styles.closed}>
      <Clock3 aria-hidden="true" />
      <h1>This link no longer works</h1>
      <p>
        Links stop after a while to protect your information. Ask us for a new
        one. You do not need an account.
      </p>
      <div>
        <a href={contact.phoneHref} className={buttonVariants()}>
          Call {contact.phone}
        </a>
        <a
          href={whatsAppHref("Hello, I need a new link from WadoTax.")}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: "outline" })}
        >
          <MessageCircle data-icon="inline-start" />
          WhatsApp
        </a>
      </div>
    </section>
  );
}
