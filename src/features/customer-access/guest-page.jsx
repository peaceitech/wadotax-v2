"use client";

import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { access } from "@/services/customer";
import { CustomerFrame } from "./frame";
import { LinkClosed } from "./link-closed";
import {
  ActionCard,
  describeReason,
  describeService,
  SendButton,
  ServiceProgress,
} from "./parts";
import { useSecretLink } from "./use-secret-link";
import styles from "./customer-access.module.css";

const labels = { upload: "Upload only", status: "Status only" };

/*
 * What a guest link opens: one requested document, or the progress of one
 * service. The link alone decides which. No account is needed.
 */
export function GuestPage({ token }) {
  const { data, error, reload } = useSecretLink({
    token,
    open: access.openLink,
    read: access.getLink,
  });
  return (
    <CustomerFrame label={data && !error ? labels[data.scope] : null}>
      {error?.code === "guest_link_expired" ? (
        <LinkClosed />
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
  const missing = item.status === "missing" && !link.used;
  // The file was refused after a check. An old link never opens again.
  const spent = item.status === "missing" && link.used;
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
            label={
              spent
                ? "Link used"
                : item.status === "received"
                  ? "Received"
                  : "Nothing to do"
            }
            title={
              item.status === "received"
                ? "Thank you. We have your document."
                : spent
                  ? "This link was already used."
                  : "This document is no longer needed."
            }
            detail={
              item.status === "received"
                ? "Our team will check it. You can close this page."
                : spent
                  ? `${describeReason(item) || "We need this document again."} Ask us for a new link.`
                  : "You can close this page."
            }
          />
        )}
      </div>
    </>
  );
}
