"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Copy, MonitorSmartphone } from "lucide-react";
import { Field } from "@/components/shared/field";
import { Notice } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/dates";

/*
 * A private link that staff hand over, shown once. The secret follows the #
 * in `path`, so browsers never send it to a server or in a referrer.
 */
export function SecretLink({ label, path, expiresOn, onDone }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const address = `${window.location.origin}${path}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
    } catch {
      // Not allowed here. The address can still be selected.
    }
  }
  return (
    <>
      <Notice icon={CircleCheck}>
        Link created. Copy it now, because it is not shown again. It stops
        working on {formatDate(expiresOn, { dateStyle: "long" })}. Nothing was
        sent.
      </Notice>
      <Field label={label}>
        {(control) => (
          <Input
            {...control}
            readOnly
            value={address}
            onFocus={(event) => event.target.select()}
          />
        )}
      </Field>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Demonstration only. The link works in this tab until you refresh.
      </p>
      <div className="flex flex-wrap justify-end gap-3 border-t pt-4">
        <Button
          variant="ghost"
          onClick={() => {
            onDone();
            router.push(path);
          }}
        >
          <MonitorSmartphone data-icon="inline-start" />
          Open as the customer
        </Button>
        <Button variant="outline" onClick={copy}>
          <Copy data-icon="inline-start" />
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button onClick={onDone}>Done</Button>
      </div>
    </>
  );
}
