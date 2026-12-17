"use client";

import { useState } from "react";
import {
  BadgeCheck,
  Ban,
  Building2,
  Clock3,
  LifeBuoy,
  PenLine,
} from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { FormDialog } from "@/components/shared/form-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { SampleForm } from "@/features/signatures/sample-form";
import signing from "@/features/signatures/signatures.module.css";
import { useSave } from "@/hooks/use-save";
import { formatDate } from "@/lib/dates";
import { access } from "@/services/customer";
import { Office } from "./office";
import { describeService } from "./parts";
import styles from "./customer-access.module.css";

const results = {
  signed: [
    Clock3,
    "Thank you. We have your signature.",
    "Our team checks it next. Your return is not filed yet.",
  ],
  verified: [
    BadgeCheck,
    "Your signature is verified.",
    "Our team will file the approved return. It is not filed yet.",
  ],
  declined: [
    Ban,
    "You declined to sign.",
    "Nothing will be filed without your approval. We will contact you.",
  ],
};

/*
 * One document to read and sign, in the portal or with an invitation. `item`
 * comes from the server and holds nothing about the team's work. Signing is
 * simulated, and staff check it afterwards.
 */
export function SignDocument({ item, onChange }) {
  const { state, method } = item;
  const [icon, title, detail] = results[state] ?? [];
  const Icon = icon;
  return (
    <>
      <div className={styles.title}>
        <div>
          <h1>Your authorization</h1>
          <p>{describeService(item)}</p>
        </div>
      </div>
      <div className={signing.columns}>
        <SampleForm item={item} />
        <div className={styles.stack}>
          {Icon ? (
            <section
              role="status"
              aria-label="Result"
              className={styles.result}
            >
              <Icon aria-hidden="true" data-state={state} />
              <h2>{title}</h2>
              <p>{detail}</p>
            </section>
          ) : method === "paper" ? (
            <Paper item={item} onChange={onChange} />
          ) : (
            <Sign item={item} onChange={onChange} />
          )}
        </div>
      </div>
    </>
  );
}

// Runs one step, then shows the new state of the document.
function useStep(item, onChange) {
  const { saving, error, save } = useSave();
  return {
    saving,
    error,
    run: async (operation, values) => {
      const next = await save((options) =>
        access[operation]({ id: item.id, ...values }, options),
      );
      if (next) onChange(next);
      return next;
    },
  };
}

function Sign({ item, onChange }) {
  const step = useStep(item, onChange);
  const [confirmed, setConfirmed] = useState(false);
  const [signing, setSigning] = useState(false);
  return (
    <section aria-label="Sign" className={styles.side}>
      <div className={styles.head}>
        <h2>Ready to sign?</h2>
      </div>
      <p className={styles.quiet}>
        Read the whole document first. You have until{" "}
        {formatDate(item.dueOn, { dateStyle: "long" })}.
      </p>
      <Label className="my-3 min-h-11 items-start gap-3 py-1.5 text-[13.5px] leading-relaxed font-normal">
        <Checkbox
          checked={confirmed}
          onCheckedChange={setConfirmed}
          className="mt-0.5"
        />
        <span>
          I am {item.signerName}, I read this document, and I agree with it.
        </span>
      </Label>
      <Button
        className="w-full"
        disabled={!confirmed}
        onClick={() => setSigning(true)}
      >
        <PenLine data-icon="inline-start" />
        Continue to sign
      </Button>
      <Other item={item} step={step} paper />
      <FormDialog
        open={signing}
        size="small"
        title="Sample signing service"
        onClose={() => setSigning(false)}
      >
        <div className="space-y-4">
          <p className="text-[13.5px] leading-relaxed">
            A signing service will open here later. In this demo, the button
            below stands in for your signature as{" "}
            <b className="font-medium">{item.signerName}</b>.
          </p>
          {step.error && <ErrorNotice error={step.error} />}
          <div className="flex justify-end gap-3 border-t pt-4">
            <Button variant="ghost" onClick={() => setSigning(false)}>
              Back
            </Button>
            <Button
              loading={step.saving}
              onClick={() =>
                step.run("sign", { revision: item.revision, confirmed })
              }
            >
              Sign sample
            </Button>
          </div>
        </div>
      </FormDialog>
    </section>
  );
}

function Paper({ item, onChange }) {
  const step = useStep(item, onChange);
  return (
    <section aria-label="Sign at the office" className={styles.side}>
      <div className={styles.head}>
        <h2>Sign at our office</h2>
      </div>
      <p className={styles.quiet}>
        The paper is ready for you. Come by{" "}
        {formatDate(item.dueOn, { dateStyle: "long" })}, and read it with our
        team before you sign.
      </p>
      <Office />
      <Other item={item} step={step} />
    </section>
  );
}

// Nobody has to sign online, or at all.
function Other({ item, step, paper }) {
  const [declining, setDeclining] = useState(false);
  const { help } = item;
  return (
    <div className="mt-5 border-t pt-4">
      <div role="status">
        {help && (
          <p className="mb-3 rounded-xl bg-info-surface p-3.5 text-[13px] leading-relaxed">
            {help === "paper"
              ? "We will prepare the paper and tell you when to come."
              : "Our team has your question and will contact you."}
          </p>
        )}
      </div>
      <div className="grid gap-2">
        <Button
          variant="outline"
          disabled={help === "help"}
          loading={step.saving && !declining}
          onClick={() => step.run("askAboutSignature", { help: "help" })}
        >
          <LifeBuoy data-icon="inline-start" />
          Ask for help
        </Button>
        {paper && (
          <Button
            variant="outline"
            disabled={step.saving || help === "paper"}
            onClick={() => step.run("askAboutSignature", { help: "paper" })}
          >
            <Building2 data-icon="inline-start" />
            Sign on paper instead
          </Button>
        )}
        <Button variant="ghost" onClick={() => setDeclining(true)}>
          I do not want to sign
        </Button>
      </div>
      {step.error && !declining && (
        <ErrorNotice error={step.error} className="mt-3" />
      )}
      <FormDialog
        open={declining}
        size="small"
        title="Decline to sign?"
        onClose={() => setDeclining(false)}
      >
        <div className="space-y-4">
          <p className="text-[13.5px] leading-relaxed">
            We will not file this return. Our team will contact you to talk
            about it.
          </p>
          {step.error && <ErrorNotice error={step.error} />}
          <div className="flex justify-end gap-3 border-t pt-4">
            <Button variant="ghost" onClick={() => setDeclining(false)}>
              Back
            </Button>
            <Button
              variant="destructive"
              loading={step.saving}
              onClick={() => step.run("declineSignature")}
            >
              Decline
            </Button>
          </div>
        </div>
      </FormDialog>
    </div>
  );
}
