"use client";

import { useState } from "react";
import { FileX2 } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { CardSkeleton } from "@/components/shared/loading";
import { useRequest } from "@/hooks/use-request";
import { access } from "@/services/customer";
import { Empty } from "./portal-parts";
import { SignDocument } from "./sign-document";
import styles from "./customer-access.module.css";

// A document to sign inside the portal. `onChange` loads the actions again.
export function PortalSignature({ id, onChange }) {
  const { data, error, reload } = useRequest(
    (signal) => access.getSignature({ id }, { signal }),
    id,
  );
  const [changed, setChanged] = useState(null);
  if (error?.code === "not_found")
    return (
      <section className={styles.panel}>
        <Empty icon={FileX2} title="This document is no longer open">
          It was replaced or has expired. Your actions show what to do next, or
          call us.
        </Empty>
      </section>
    );
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (!data) return <CardSkeleton label="Opening your document" />;
  return (
    <SignDocument
      item={changed ?? data}
      onChange={(next) => {
        setChanged(next);
        onChange();
      }}
    />
  );
}
