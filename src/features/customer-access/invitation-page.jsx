"use client";

import { useState } from "react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { access } from "@/services/customer";
import { CustomerFrame } from "./frame";
import { LinkClosed } from "./link-closed";
import { SignDocument } from "./sign-document";
import { useSecretLink } from "./use-secret-link";

/*
 * What a signing invitation opens: one document for one person, without an
 * account. It is separate from guest links, which can never sign.
 */
export function InvitationPage() {
  const { data, error, reload } = useSecretLink({
    open: access.openInvitation,
    read: access.getSignature,
  });
  // What the server answered after a step, until the page is loaded again.
  const [changed, setChanged] = useState(null);
  const item = changed?.id === data?.id ? (changed ?? data) : data;
  return (
    <CustomerFrame label={data && !error ? "One document" : null}>
      {error?.code === "guest_link_expired" ? (
        <LinkClosed />
      ) : error ? (
        <ErrorNotice error={error} onRetry={reload} />
      ) : !item ? (
        <CardSkeleton label="Opening your document" />
      ) : (
        <SignDocument item={item} onChange={setChanged} />
      )}
    </CustomerFrame>
  );
}
