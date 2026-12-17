"use client";

import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Clock, Save } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { Field, SelectField } from "@/components/shared/field";
import { Loaded, Notice, Section } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/features/staff-shell/page-header";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { languages, officeZones, provinces } from "@/lib/constants";
import { languageLabels, officeLabels, toOptions } from "@/lib/labels";
import { officeSchema } from "@/lib/schemas";
import { practice } from "@/services";
import { PracticeAccess } from "./practice-access";
import { Reason, confirmDiscard } from "./change-reason";

const title = "Practice settings";
const options = (values) => values.map((value) => ({ value, label: value }));
const choices = {
  province: options(provinces),
  zone: options(officeZones),
  language: toOptions(languages, languageLabels),
};
export function SettingsPage() {
  return (
    <PracticeAccess title={title}>
      <Settings />
    </PracticeAccess>
  );
}
function Settings() {
  const { revision } = useStaff();
  const request = useRequest(
    (signal) => practice.office({}, { signal }),
    revision,
    { keepPrevious: true },
  );
  return (
    <>
      <PageHeader
        title={title}
        detail="Office details shared by your team."
        start={false}
        back={null}
      />
      <Loaded request={request} label="Loading office details">
        {(office) => <Office key={office.version} office={office} />}
      </Loaded>
    </>
  );
}

// The staff header, alerts, search and sidebar all contain links outside this form.
function useLeaveWarning(dirty) {
  const { beforeLeaveRef } = useStaff();
  useEffect(() => {
    if (!dirty) return;
    beforeLeaveRef.current = confirmDiscard;
    function unload(event) {
      event.preventDefault();
      event.returnValue = true;
    }
    function leave(event) {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      )
        return;
      const link = event.target.closest("a[href]");
      if (!link || link.target === "_blank" || link.href === location.href)
        return;
      if (!confirmDiscard()) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    function traverse(event) {
      if (
        event.navigationType === "traverse" &&
        event.cancelable &&
        !confirmDiscard()
      )
        event.preventDefault();
    }
    window.addEventListener("beforeunload", unload);
    window.navigation?.addEventListener("navigate", traverse);
    document.addEventListener("click", leave, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      window.navigation?.removeEventListener("navigate", traverse);
      document.removeEventListener("click", leave, true);
      beforeLeaveRef.current = null;
    };
  }, [dirty, beforeLeaveRef]);
}

function Office({ office }) {
  const { user, refresh, notify } = useStaff();
  const {
    register,
    control,
    formState: { errors, isDirty },
    reset,
    handleSubmit,
  } = useForm({
    defaultValues: { ...office, reason: "" },
    resolver: zodResolver(officeSchema),
  });
  const draft = useWatch({ control });
  const { save, saving, error } = useSave();
  useLeaveWarning(isDirty);
  const changed = Object.keys(officeLabels).some(
    (key) => office[key] !== draft[key].trim(),
  );
  function discard() {
    if (confirmDiscard()) reset();
  }
  async function submit(values) {
    const updated = await save((options) =>
      practice.updateOffice(values, options),
    );
    if (!updated) return;
    reset({ ...updated, reason: "" });
    user.reload();
    refresh();
    notify("Practice settings saved");
  }
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.9fr)_minmax(265px,1fr)]">
      <Section title="Office information">
        <form
          noValidate
          onSubmit={handleSubmit(submit)}
          className="space-y-5 border-t pt-5 pb-3"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {Object.entries(officeLabels).map(([key, label]) => {
              const problem = errors[key]?.message ?? error?.fields[key];
              return choices[key] ? (
                <Controller
                  key={key}
                  name={key}
                  control={control}
                  render={({ field }) => (
                    <SelectField
                      label={label}
                      options={choices[key]}
                      value={field.value}
                      onChange={field.onChange}
                      error={problem}
                    />
                  )}
                />
              ) : (
                <Field key={key} label={label} error={problem}>
                  {(attributes) => (
                    <Input
                      {...attributes}
                      {...register(key)}
                      type={key === "phone" ? "tel" : "text"}
                      maxLength={75}
                      autoComplete="off"
                    />
                  )}
                </Field>
              );
            })}
          </div>
          <Reason
            register={register}
            error={errors.reason?.message ?? error?.fields.reason}
          />
          {error && <ErrorNotice error={error} />}
          <div className="flex justify-end gap-3 border-t pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={!isDirty || saving}
              onClick={discard}
            >
              Discard
            </Button>
            <Button type="submit" loading={saving} disabled={!changed}>
              <Save data-icon="inline-start" />
              Save changes
            </Button>
          </div>
        </form>
      </Section>
      <div className="space-y-4">
        <Section title="Office preview">
          <div className="space-y-1 rounded-lg border-s-2 border-info bg-info-surface/60 p-4 leading-relaxed wrap-anywhere">
            <strong className="block text-sm text-info">{draft.name}</strong>
            <p>
              {draft.address}
              <br />
              {draft.suite && (
                <>
                  {draft.suite}
                  <br />
                </>
              )}
              {draft.city}, {draft.province}
            </p>
            <p>{draft.phone}</p>
          </div>
          <p className="my-4 text-xs text-muted-foreground">
            Preview only. No messages are sent.
          </p>
        </Section>
        <Notice icon={Clock}>
          Reports use the office time zone. Bookings stay in Toronto time. The
          default language applies to new customers and leaves recorded
          preferences unchanged.
        </Notice>
      </div>
    </div>
  );
}
