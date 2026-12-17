"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileLock2, Info, Plus, Save, Stamp, Trash2 } from "lucide-react";
import { ButtonLink } from "@/components/shared/button-link";
import { EmptyState } from "@/components/shared/empty-state";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { CardSkeleton } from "@/components/shared/loading";
import { Notice, Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { CasePicker } from "@/features/documents/case-picker";
import { invoiceHref, invoicesHref } from "@/features/staff-shell/navigation";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { taxModes } from "@/lib/constants";
import { addDays, getToday } from "@/lib/dates";
import { getWorkLabel, taxModeLabels, toOptions } from "@/lib/labels";
import { parseMoney, toAmountText } from "@/lib/money";
import {
  getInvoiceTotals,
  MAX_LINES,
  SAMPLE_TAX_RATE,
} from "@/lib/workflow/billing";
import { engagements, invoices, serviceOfferings } from "@/services";
import { IssueForm } from "./issue-form";
import { BillingError, describeWork, Paper } from "./parts";
import styles from "./billing.module.css";

const toInvoices = { href: invoicesHref, label: "Back to invoices" };

// A new invoice, for the case in the address if there is one, or a draft.
export function InvoiceEditor({ invoiceId = null, engagementId = null }) {
  const { revision, can, user } = useStaff();
  const request = useRequest(
    async (signal) => {
      const [draft, chosen, { items: offerings }] = await Promise.all([
        invoiceId && invoices.get({ id: invoiceId }, { signal }),
        engagementId && engagements.get({ id: engagementId }, { signal }),
        serviceOfferings.list({}, { signal }),
      ]);
      return { draft, chosen, offerings };
    },
    `${invoiceId} ${engagementId}`,
    // `revision` is left out: a refresh must never replace what is typed.
  );
  const { data, error, reload } = request;
  const title = invoiceId ? "Edit draft" : "New invoice";
  const back = invoiceId
    ? { href: invoiceHref(invoiceId), label: "Back to invoice" }
    : toInvoices;
  const forbidden = user.data && !can("billing.manage");
  if (
    error ||
    !data ||
    forbidden ||
    (data.draft && data.draft.state !== "draft")
  )
    return (
      <>
        <PageHeader
          title={title}
          detail="Amounts in CAD"
          back={back}
          start={false}
        />
        {error || forbidden ? (
          <BillingError
            error={error ?? { code: "forbidden" }}
            onRetry={reload}
            title="Not found"
          />
        ) : !data ? (
          <CardSkeleton label="Loading invoice" />
        ) : (
          <Card>
            <EmptyState
              icon={FileLock2}
              title={`${data.draft.reference} is issued`}
              description="An issued invoice cannot be changed."
              action={
                <ButtonLink href={invoiceHref(invoiceId)} variant="outline">
                  Open invoice
                </ButtonLink>
              }
            />
          </Card>
        )}
      </>
    );
  return (
    <Editor
      {...data}
      key={`${invoiceId} ${engagementId}`}
      title={title}
      back={back}
      revision={revision}
    />
  );
}

let lastKey = 0;
const createRow = (line = {}) => ({
  key: (lastKey += 1),
  description: "",
  quantity: "1",
  price: "",
  ...line,
});
const fromLine = ({ description, quantity, unitCents }) =>
  createRow({
    description,
    quantity: String(quantity),
    price: toAmountText(unitCents),
  });
const isBlank = ({ description, price }) =>
  !description.trim() && !price.trim();
// NaN and null are refused by the server's check, with words for the field.
const toLine = ({ description, quantity, price }) => ({
  description,
  quantity: /^\d{1,4}$/.test(quantity.trim()) ? Number(quantity) : null,
  unitCents: parseMoney(price),
});

// The suggested item of a case: its service, at the sample fee if any.
function suggestRows(engagement, offerings) {
  const fee = offerings.find(
    (item) => item.service === engagement.service,
  )?.fee;
  return [
    createRow({
      description: getWorkLabel(engagement),
      price: fee ? toAmountText(fee.amountCents) : "",
    }),
  ];
}

function Editor({ draft, chosen, offerings, title, back, revision }) {
  const { refresh, notify } = useStaff();
  const router = useRouter();
  const { saving, error, save } = useSave();
  // The saved draft. Saving again changes it instead of adding another one.
  const [record, setRecord] = useState(draft);
  const [engagement, setEngagement] = useState(draft?.engagement ?? chosen);
  const [rows, setRows] = useState(() => {
    if (draft?.lines.length) return draft.lines.map(fromLine);
    return engagement ? suggestRows(engagement, offerings) : [createRow()];
  });
  const [dueOn, setDueOn] = useState(
    draft?.dueOn ?? (draft ? "" : addDays(getToday(), 14)),
  );
  const [taxMode, setTaxMode] = useState(draft?.taxMode ?? "added");
  const [issuing, setIssuing] = useState(false);
  const fields = error?.fields ?? {};

  const given = rows.length === 1 && isBlank(rows[0]) ? [] : rows.map(toLine);
  // The preview shows only what can be calculated.
  const priced = given
    .filter(({ unitCents }) => unitCents !== null)
    .map((line) => ({ ...line, quantity: line.quantity ?? 0 }));
  const taxRate = draft?.taxRate ?? SAMPLE_TAX_RATE;
  const preview = {
    status: "draft",
    reference: record?.reference,
    dueOn,
    taxMode,
    taxRate,
    lines: priced,
    engagement,
    billTo: engagement && {
      name: engagement.customer.displayName,
      reference: engagement.customer.reference,
      organization:
        engagement.organization && !engagement.organization.customerId
          ? engagement.organization.displayName
          : null,
    },
    ...getInvoiceTotals({ lines: priced, taxMode, taxRate }),
  };

  const changeRow = (key, values) =>
    setRows(rows.map((row) => (row.key === key ? { ...row, ...values } : row)));
  function pickCase(next) {
    setEngagement(next);
    if (next) setRows(suggestRows(next, offerings));
  }
  async function saveDraft() {
    const values = { dueOn: dueOn || null, taxMode, lines: given };
    const saved = await save((options) =>
      record
        ? invoices.update(
            { id: record.id, version: record.version, ...values },
            options,
          )
        : invoices.create(
            { engagementId: engagement?.id ?? "", ...values },
            options,
          ),
    );
    if (!saved) return;
    setRecord(saved);
    refresh();
    return saved;
  }

  return (
    <>
      <PageHeader
        title={title}
        detail={`${record?.reference ?? "Not saved"} · Live preview`}
        back={back}
        start={false}
      >
        <Button
          variant="outline"
          loading={saving}
          onClick={async () => {
            const saved = await saveDraft();
            if (!saved) return;
            notify(`${saved.reference} saved as a draft`);
            router.push(invoiceHref(saved.id));
          }}
        >
          <Save data-icon="inline-start" />
          Save draft
        </Button>
        <Button
          disabled={saving || !engagement}
          onClick={async () => setIssuing(Boolean(await saveDraft()))}
        >
          <Stamp data-icon="inline-start" />
          Issue
        </Button>
      </PageHeader>
      <div className={styles.editor}>
        <Section title="Invoice details" className="pb-5">
          <div className="space-y-4">
            {record ? (
              <p className="rounded-xl bg-soft p-3.5 font-medium">
                {engagement.customer.displayName}
                <span className="mt-0.5 block text-xs font-normal text-muted-foreground">
                  {describeWork(engagement)}
                </span>
              </p>
            ) : (
              <CasePicker
                value={engagement}
                onChange={pickCase}
                error={fields.engagementId}
              />
            )}
            {engagement && !record && (
              <OtherDraft
                key={engagement.id}
                engagementId={engagement.id}
                revision={revision}
              />
            )}
            <div className="grid gap-4 min-[480px]:grid-cols-2">
              <Field label="Due date" error={fields.dueOn}>
                {(control) => (
                  <Input
                    {...control}
                    type="date"
                    min={getToday()}
                    value={dueOn}
                    onChange={(event) => setDueOn(event.target.value)}
                  />
                )}
              </Field>
              <SelectField
                label="Sample tax"
                value={taxMode}
                onChange={setTaxMode}
                error={fields.taxMode}
                options={toOptions(taxModes, taxModeLabels)}
              />
            </div>
            <fieldset>
              <legend className="float-left pt-2 text-sm font-semibold">
                Line items
              </legend>
              <Button
                size="sm"
                variant="ghost"
                className="float-right text-info"
                disabled={rows.length >= MAX_LINES}
                onClick={() => setRows([...rows, createRow()])}
              >
                <Plus data-icon="inline-start" />
                Add item
              </Button>
              <ul className="clear-both pt-2">
                {rows.map((row, index) => (
                  <Row
                    key={row.key}
                    row={row}
                    number={index + 1}
                    errorOf={(name) => fields[`lines.${index}.${name}`]}
                    onChange={(values) => changeRow(row.key, values)}
                    onRemove={
                      rows.length > 1
                        ? () =>
                            setRows(rows.filter(({ key }) => key !== row.key))
                        : null
                    }
                  />
                ))}
              </ul>
            </fieldset>
            {fields.lines && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {fields.lines}
              </p>
            )}
            <Notice icon={Info}>
              Sample prices and tax. Choosing another case suggests its service
              again.
            </Notice>
            {error && <ErrorNotice error={error} />}
          </div>
        </Section>
        <Paper invoice={preview} />
      </div>
      <FormDialog
        open={issuing}
        title={`Issue ${record?.reference}`}
        onClose={() => setIssuing(false)}
      >
        {record && (
          <IssueForm
            invoice={record}
            onSaved={({ id }) => router.push(invoiceHref(id))}
            onCancel={() => setIssuing(false)}
          />
        )}
      </FormDialog>
    </>
  );
}

// A second invoice is fine, but usually the first draft was forgotten.
function OtherDraft({ engagementId, revision }) {
  const { data } = useRequest(
    (signal) =>
      invoices.list({ engagementId, status: "draft", limit: 1 }, { signal }),
    `${engagementId} ${revision}`,
  );
  const [draft] = data?.items ?? [];
  return (
    draft && (
      <Notice icon={Info} tone="blocked">
        This case already has a draft.{" "}
        <Link
          href={invoiceHref(draft.id)}
          className="font-semibold underline underline-offset-4"
        >
          Open {draft.reference}
        </Link>{" "}
        instead of adding another.
      </Notice>
    )
  );
}

function Row({ row, number, errorOf, onChange, onRemove }) {
  const field = (name, label, error, props) => (
    <Field label={label} error={error}>
      {(control) => (
        <Input
          {...control}
          autoComplete="off"
          value={row[name]}
          onChange={(event) => onChange({ [name]: event.target.value })}
          {...props}
        />
      )}
    </Field>
  );
  return (
    <li aria-label={`Item ${number}`} className={styles.row}>
      {field("description", "Service", errorOf("description"), {
        maxLength: 120,
      })}
      {field("quantity", "Qty", errorOf("quantity"), {
        inputMode: "numeric",
      })}
      {field("price", "Price", errorOf("unitCents"), {
        inputMode: "decimal",
      })}
      <Button
        size="icon"
        variant="ghost"
        aria-label={`Remove item ${number}`}
        disabled={!onRemove}
        onClick={onRemove ?? undefined}
      >
        <Trash2 />
      </Button>
    </li>
  );
}
