"use client";

import { useState } from "react";
import { Check, LockKeyhole, Minus, ShieldCheck } from "lucide-react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { DataTable } from "@/components/shared/data-table";
import { ErrorNotice } from "@/components/shared/error-notice";
import { SelectField } from "@/components/shared/field";
import { FormDialog } from "@/components/shared/form-dialog";
import { Identity } from "@/components/shared/identity";
import { Loaded, Section, Notice } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { permissions, staffRoles } from "@/lib/constants";
import { staffRoleLabels, permissionLabels, toOptions } from "@/lib/labels";
import { updateStaffSchema } from "@/lib/schemas";
import { practice } from "@/services";
import { PracticeAccess } from "./practice-access";
import { Reason, confirmDiscard } from "./change-reason";

const title = "Staff & permissions";
export function TeamPage() {
  return (
    <PracticeAccess title={title}>
      <Team />
    </PracticeAccess>
  );
}
function Team() {
  const { user, revision } = useStaff();
  const request = useRequest(
    (signal) => practice.team({}, { signal }),
    revision,
    { keepPrevious: true },
  );
  return (
    <>
      <PageHeader
        title={title}
        detail="Review staff access and compare roles."
        start={false}
        back={null}
      />
      <Loaded label="Loading staff" request={request}>
        {({ items, policy }) => (
          <div className="space-y-5">
            <Directory
              items={items}
              policy={policy}
              current={user.data.id}
              updating={request.status === "loading"}
            />
            <Matrix policy={policy} />
          </div>
        )}
      </Loaded>
    </>
  );
}
const identity = (person) => <Identity name={person.displayName} />;
const status = (person) => (
  <Badge dot variant={person.active ? "success" : "warning"}>
    {person.active ? "Active" : "Suspended"}
  </Badge>
);

function Directory({ items, policy, current, updating }) {
  const [person, select] = useState(null);
  const manage = (row) =>
    row.id === current ? (
      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
        <LockKeyhole className="size-3.5" />
        You
      </span>
    ) : (
      <Button
        variant="outline"
        disabled={updating}
        size="sm"
        aria-label={"Manage " + row.displayName}
        onClick={() => select(row)}
      >
        Manage
      </Button>
    );
  return (
    <Section
      title="Staff directory"
      count={items.length}
      action={
        <Badge variant="success">
          <ShieldCheck />
          {items.filter((person) => person.active).length} active staff
        </Badge>
      }
    >
      <DataTable
        label="Staff members"
        rows={items}
        columns={[
          { id: "name", header: "Name", cell: identity },
          {
            id: "role",
            header: "Role",
            cell: (row) => staffRoleLabels[row.role],
          },
          { id: "status", header: "Status", cell: status },
          { id: "action", header: "Account", align: "end", cell: manage },
        ]}
        renderCard={(row) => (
          <div className="grid grid-cols-[1fr_auto] items-center justify-items-end gap-2">
            <div className="justify-self-start">{identity(row)}</div>
            {status(row)}
            <span className="ms-12 justify-self-start text-xs text-muted-foreground">
              {staffRoleLabels[row.role]}
            </span>
            {manage(row)}
          </div>
        )}
      />
      {person && (
        <Manage person={person} policy={policy} close={() => select(null)} />
      )}
    </Section>
  );
}

function Manage({ person, policy, close }) {
  const { refresh, notify } = useStaff();
  const { save, saving, error } = useSave();
  const { id, version, active, role } = person;
  const {
    control,
    register,
    formState: { errors, isDirty },
    handleSubmit,
  } = useForm({
    resolver: zodResolver(updateStaffSchema),
    defaultValues: { id, version, active, role, reason: "" },
  });
  const draft = useWatch({ control });
  function cancel() {
    if (!saving && (!isDirty || confirmDiscard())) close();
  }
  async function submit(values) {
    if (!(await save((options) => practice.updateStaff(values, options))))
      return;
    close();
    refresh();
    notify("Staff access updated");
  }
  return (
    <FormDialog title={"Manage " + person.displayName} open onClose={cancel}>
      <form noValidate onSubmit={handleSubmit(submit)} className="space-y-4">
        <Controller
          control={control}
          name="role"
          render={({ field }) => (
            <SelectField
              label="Role"
              value={field.value}
              onChange={field.onChange}
              options={toOptions(staffRoles, staffRoleLabels)}
              error={errors.role?.message ?? error?.fields.role}
            />
          )}
        />
        <Controller
          control={control}
          name="active"
          render={({ field }) => (
            <SelectField
              label="Account status"
              value={field.value ? "active" : "suspended"}
              onChange={(value) => field.onChange(value === "active")}
              options={[
                { value: "active", label: "Active" },
                { value: "suspended", label: "Suspended" },
              ]}
            />
          )}
        />
        <Notice icon={ShieldCheck}>
          {draft.active
            ? policy
                .find((item) => item.role === draft.role)
                .permissions.map((code) => permissionLabels[code])
                .join(" · ")
            : "Suspended staff cannot receive new assignments. Existing work stays on record."}
        </Notice>
        <Reason
          register={register}
          error={errors.reason?.message ?? error?.fields.reason}
        />
        {error && <ErrorNotice error={error} />}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={cancel}>
            Cancel
          </Button>
          <Button
            type="submit"
            loading={saving}
            disabled={draft.active === active && draft.role === role}
          >
            Save changes
          </Button>
        </div>
      </form>
    </FormDialog>
  );
}

function Matrix({ policy }) {
  const allowed = (code, role) => {
    const yes = role.permissions.includes(code);
    const Icon = yes ? Check : Minus;
    return (
      <Icon
        role="img"
        aria-label={yes ? "Allowed" : "Not allowed"}
        className={yes ? "size-4 text-success" : "size-4 text-muted-foreground"}
      />
    );
  };
  return (
    <Section
      title="Role permissions"
      action={<Badge variant="warning">Proposed</Badge>}
    >
      <DataTable
        label="Permission matrix"
        rows={permissions}
        getRowId={(code) => code}
        columns={[
          {
            id: "permission",
            header: "Permission",
            className: "whitespace-normal",
            cell: (code) => permissionLabels[code],
          },
          ...policy.map((role) => ({
            id: role.role,
            header: staffRoleLabels[role.role],
            className: "text-center whitespace-normal",
            cell: (code) => (
              <span className="flex justify-center">{allowed(code, role)}</span>
            ),
          })),
        ]}
        renderCard={(code) => (
          <>
            <p className="font-medium">{permissionLabels[code]}</p>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-muted-foreground">
              {policy.map((role) => (
                <span
                  key={role.role}
                  className="flex items-center justify-between gap-1"
                >
                  {staffRoleLabels[role.role]}
                  {allowed(code, role)}
                </span>
              ))}
            </div>
          </>
        )}
      />
      <Notice icon={LockKeyhole} className="mb-2">
        Reception cannot record paper receipts. Only business admins can enter
        payments. The owner still needs to confirm these permissions.
      </Notice>
    </Section>
  );
}
