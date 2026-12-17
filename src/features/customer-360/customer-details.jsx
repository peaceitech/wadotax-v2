"use client";

import { useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Globe,
  IdCard,
  Languages,
  LockKeyhole,
  Mail,
  MessageCircle,
  PenLine,
  Phone,
  Route,
  ShieldCheck,
  UserRoundCheck,
} from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { SelectField } from "@/components/shared/field";
import { Details, Section, SectionAction } from "@/components/shared/section";
import { Button } from "@/components/ui/button";
import { useStaff } from "@/features/staff-shell/staff-context";
import { useSave } from "@/hooks/use-save";
import { contactChannels, languages } from "@/lib/constants";
import {
  accessModeLabels,
  channelLabels,
  contactChannelLabels,
  craAccessLabels,
  languageLabels,
  toOptions,
} from "@/lib/labels";
import { customers } from "@/services";

const confirmed = (done) =>
  done ? "Verified" : <span className="text-warning">Not verified</span>;

export function CustomerDetails({ customer, surface, act, close }) {
  const { can } = useStaff();
  const edit = useRef(null);
  const editing = surface?.name === "details";
  const finish = () => {
    close();
    edit.current?.focus();
  };
  return (
    <Section
      title="Customer details"
      action={
        can("customers.manage") && (
          <SectionAction
            ref={edit}
            aria-expanded={editing}
            onClick={() => (editing ? close() : act("details"))}
          >
            <PenLine data-icon="inline-start" />
            Edit
          </SectionAction>
        )
      }
    >
      {editing ? (
        <PreferencesForm customer={customer} onDone={finish} />
      ) : (
        <Details
          className="border-t pt-1.5"
          items={[
            ["Phone", customer.phone ?? "None", Phone],
            ["Email", customer.email ?? "None", Mail],
            [
              "Phone and email",
              confirmed(customer.contactVerified),
              UserRoundCheck,
            ],
            ["Language", languageLabels[customer.preferredLanguage], Languages],
            [
              "Preferred contact",
              contactChannelLabels[customer.preferredChannel] ??
                channelLabels[customer.preferredChannel],
              MessageCircle,
            ],
            ["First contact", channelLabels[customer.firstChannel], Globe],
            ["Access", accessModeLabels[customer.accessMode], Route],
          ]}
        />
      )}
      <Details
        className="mt-1.5 border-t pt-1.5"
        items={[
          ["Identity", confirmed(customer.identityVerified), IdCard],
          ["CRA access", craAccessLabels[customer.craAccess], ShieldCheck],
          ["SIN", "Restricted", LockKeyhole],
        ]}
      />
      {["unchecked", "pending"].includes(customer.craAccess) &&
        can("follow_ups.manage") && (
          <SectionAction
            className="-ml-2"
            onClick={() => act("follow_up", { task: "Verify CRA access" })}
          >
            Review authorization
            <ArrowRight data-icon="inline-end" />
          </SectionAction>
        )}
    </Section>
  );
}

const focusFirst = (form) => form?.querySelector("button").focus();

function PreferencesForm({ customer, onDone }) {
  const { refresh, notify } = useStaff();
  const { saving, error, save } = useSave();
  const [values, setValues] = useState({
    preferredLanguage: customer.preferredLanguage,
    preferredChannel: contactChannels.includes(customer.preferredChannel)
      ? customer.preferredChannel
      : "phone",
  });
  const set = (key) => (value) => setValues({ ...values, [key]: value });

  async function submit(event) {
    event.preventDefault();
    const { id, version } = customer;
    const saved = await save(() =>
      customers.update({ id, version, ...values }),
    );
    if (!saved) return;
    refresh();
    onDone();
    notify("Preferences saved");
  }

  return (
    <form
      ref={focusFirst}
      onSubmit={submit}
      className="mb-2 space-y-3 rounded-xl bg-soft p-3.5"
    >
      <SelectField
        label="Preferred language"
        value={values.preferredLanguage}
        onChange={set("preferredLanguage")}
        options={toOptions(languages, languageLabels)}
      />
      <SelectField
        label="Preferred contact"
        value={values.preferredChannel}
        onChange={set("preferredChannel")}
        options={toOptions(contactChannels, contactChannelLabels)}
      />
      <p className="text-xs leading-relaxed text-muted-foreground">
        A preference does not change consent or verification.
      </p>
      {error && <ErrorNotice error={error} />}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" size="sm" loading={saving}>
          <Check data-icon="inline-start" />
          Save preferences
        </Button>
      </div>
    </form>
  );
}
