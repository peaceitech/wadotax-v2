"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { SelectField } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { Loaded, Notice, SectionAction } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CustomerPicker } from "@/features/staff-panels/customer-picker";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { familyKinds, companyRoles, companyScopes } from "@/lib/constants";
import { relationshipLabels, scopeLabels, toOptions } from "@/lib/labels";
import { relationships } from "@/services";

const titles = {
  family: "Link family member",
  remove: "Remove family link",
  member: "Add member",
  company: "Add company",
  verify: "Verify membership",
  revoke: "Revoke company access",
};
const methods = {
  family: "addFamily",
  remove: "removeFamily",
  member: "addMembership",
  company: "addMembership",
  verify: "verify",
  revoke: "revoke",
};

export function MembershipActions({ item, manage }) {
  const review = item.state === "pending";
  const label = review ? "Review" : "Revoke";
  return (
    <Button
      size="sm"
      variant="outline"
      aria-label={
        label + " " + (item.organization ?? item.customer).displayName
      }
      onClick={() => manage({ kind: review ? "verify" : "revoke", item })}
    >
      {label}
    </Button>
  );
}

export function RelationshipDialog({ customer, links, dialog, onClose }) {
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const { kind, item } = dialog;
  const [chosen, choose] = useState(null);
  const [revoking, setRevoking] = useState(false);
  const action = revoking ? "revoke" : kind;
  const picking = kind === "family" || kind === "member";
  const exclude =
    kind === "family"
      ? [customer.id, ...links.people.map((link) => link.customer.id)]
      : links.company?.members
          .filter((m) => m.state !== "revoked")
          .map((m) => m.customer.id);
  async function submit(input) {
    const saved = await save((options) =>
      relationships[methods[action]](input, options),
    );
    if (!saved) return;
    refresh();
    notify(
      action === "family" || action === "remove"
        ? "Family links updated"
        : "Company membership updated",
    );
    onClose();
  }
  const close = () => {
    if (!saving) onClose();
  };
  const buttons = (values, disabled = false) => (
    <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
      <Button variant="ghost" disabled={saving} onClick={close}>
        Cancel
      </Button>
      <Button
        disabled={disabled}
        loading={saving}
        onClick={() => submit(values)}
      >
        {titles[action]}
      </Button>
    </div>
  );
  return (
    <FormDialog title={titles[action]} open onClose={close}>
      <div className="space-y-4 text-[13px]">
        <p className="font-medium">
          {customer.displayName} · {customer.reference}
        </p>
        {picking && !chosen ? (
          <CustomerPicker onChoose={choose} exclude={exclude} />
        ) : (
          <>
            {chosen && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-soft px-3 py-2">
                <span>
                  {chosen.displayName} · {chosen.reference}
                </span>
                <SectionAction onClick={() => choose(null)}>
                  Change
                </SectionAction>
              </div>
            )}
            {kind === "family" ? (
              <Family customer={customer} chosen={chosen} buttons={buttons} />
            ) : kind === "remove" ? (
              <>
                <p>
                  Remove the link with {item.customer.displayName} from both
                  records? Each customer keeps their own file.
                </p>
                {buttons({ id: item.id, version: item.version })}
              </>
            ) : item ? (
              <Decision
                action={action}
                item={item}
                buttons={buttons}
                onRevoke={() => setRevoking(true)}
              />
            ) : (
              <Membership
                links={links}
                customerId={chosen?.id ?? customer.id}
                buttons={buttons}
              />
            )}
            {error && <ErrorNotice error={error} />}
          </>
        )}
      </div>
    </FormDialog>
  );
}

function Family({ customer, chosen, buttons }) {
  const [kind, setKind] = useState("");
  return (
    <>
      <SelectField
        label={chosen.displayName + " is this customer's"}
        value={kind}
        placeholder="Choose a relationship"
        options={toOptions(familyKinds, relationshipLabels)}
        onChange={setKind}
      />
      <Notice icon={ShieldCheck}>
        The link appears on both records. Files and permissions stay separate.
      </Notice>
      {buttons({ customerId: customer.id, relativeId: chosen.id, kind }, !kind)}
    </>
  );
}

function Membership({ links, customerId, buttons }) {
  const own = links.company;
  const request = useRequest((signal) =>
    own
      ? Promise.resolve({ items: [own] })
      : relationships.organizations({}, { signal }),
  );
  const [organizationId, setFirm] = useState(own?.id ?? "");
  const [role, setRole] = useState("");
  const [scope, setScope] = useState("");
  return (
    <Loaded request={request} label="Loading companies">
      {({ items }) => {
        const available = items.filter(
          (firm) =>
            !links.organizations.some(
              (m) => m.organization.id === firm.id && m.state !== "revoked",
            ),
        );
        if (!available.length) return <p>All companies are already linked.</p>;
        return (
          <>
            {!own && (
              <SelectField
                label="Company"
                placeholder="Choose a company"
                value={organizationId}
                onChange={setFirm}
                options={available.map((firm) => ({
                  value: firm.id,
                  label: firm.displayName + " · " + firm.reference,
                }))}
              />
            )}
            <SelectField
              label="Company role"
              placeholder="Choose a role"
              value={role}
              onChange={setRole}
              options={toOptions(companyRoles, relationshipLabels)}
            />
            <SelectField
              label="Requested access"
              placeholder="Choose a scope"
              value={scope}
              onChange={setScope}
              options={toOptions(companyScopes, scopeLabels)}
            />
            <Notice icon={ShieldCheck}>
              Access stays blocked until a matching authority record is
              verified.
            </Notice>
            {buttons(
              { customerId, organizationId, role, scope },
              !role || !scope || !organizationId,
            )}
          </>
        );
      }}
    </Loaded>
  );
}

function Decision({ action, item, buttons, onRevoke }) {
  const { id, version, scope, role } = item;
  const [checked, setChecked] = useState(false);
  const request = useRequest(
    (signal) =>
      action === "verify"
        ? relationships.evidence({ id }, { signal })
        : Promise.resolve({}),
    action,
  );
  return (
    <>
      <p>
        {(item.organization ?? item.customer).displayName} ·{" "}
        {relationshipLabels[role]} · {scopeLabels[scope]}
      </p>
      {action === "revoke" ? (
        <>
          <p>
            End this membership? Other companies keep their current access.
            Restoring access requires new evidence and a fresh review.
          </p>
          {buttons({ id, version })}
        </>
      ) : (
        <>
          <Loaded request={request} label="Checking authority records">
            {({ items: [proof] }) =>
              proof ? (
                <>
                  <div className="space-y-2 rounded-lg bg-soft p-4 leading-relaxed">
                    <strong>Sample authority letter · {proof.id}</strong>
                    <p>{proof.text}</p>
                    <p className="text-xs text-muted-foreground">
                      Fictional evidence · Expires {proof.expiresOn}
                    </p>
                  </div>
                  <label className="flex items-start gap-2">
                    <Checkbox checked={checked} onCheckedChange={setChecked} />I
                    checked the person, company, role and exact scope against
                    the letter.
                  </label>
                  {buttons({ id, version, proofId: proof.id }, !checked)}
                </>
              ) : (
                <Notice icon={ShieldCheck} tone="blocked">
                  No valid matching evidence. Access stays blocked until a new
                  authority record is available.
                </Notice>
              )
            }
          </Loaded>
          <SectionAction onClick={onRevoke}>
            Revoke pending request
          </SectionAction>
        </>
      )}
    </>
  );
}
