"use client";

import { useState } from "react";
import { CalendarCheck, PhoneCall } from "lucide-react";
import { ErrorNotice } from "@/components/shared/error-notice";
import { SelectField } from "@/components/shared/field";
import { CardSkeleton } from "@/components/shared/loading";
import { FormDialog } from "@/components/shared/form-dialog";
import { Details } from "@/components/shared/section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SampleCopy } from "@/features/signatures/sample-form";
import { contact } from "@/features/welcome/links";
import { useRequest } from "@/hooks/use-request";
import { useSave } from "@/hooks/use-save";
import { callbackTopics } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import {
  appointmentKindLabels,
  callbackTopicLabels,
  customerActionLabels,
  getActionHelp,
  invoiceStatusLabels,
  languageLabels,
  toOptions,
} from "@/lib/labels";
import { formatMoney } from "@/lib/money";
import { access } from "@/services/customer";
import { Office } from "./office";
import { describeService, SendForm } from "./parts";
import { AskForm } from "./questions";
import styles from "./customer-access.module.css";

const titles = {
  appointment: "Your appointment",
  appointments: "Your appointments",
  billing: "Billing",
  files: "Files for you",
  profile: "My profile",
  help: "Ask WadoTax",
  question: "New question",
  copy: "Your copy",
};

/*
 * The short steps of the portal. `dialog` says which one, with the action or
 * the appointment it is about. `onDone` receives a message and loads the
 * records again, so that every count follows.
 */
export function PortalDialog({ dialog, home, onClose, onDone }) {
  const { kind, action, appointment, copy } = dialog ?? {};
  return (
    <FormDialog
      open={Boolean(dialog)}
      size={["copy", "question"].includes(kind) ? "default" : "small"}
      title={
        titles[kind] ?? (kind ? customerActionLabels[kind].title(action) : "")
      }
      onClose={onClose}
    >
      {kind && (
        <Content
          kind={kind}
          action={action}
          appointment={appointment ?? action?.appointment}
          copy={copy}
          service={home.services.find(({ id }) => id === action?.serviceId)}
          home={home}
          onClose={onClose}
          onDone={onDone}
        />
      )}
    </FormDialog>
  );
}

function Content({
  kind,
  action,
  appointment,
  copy,
  service,
  home,
  ...events
}) {
  const { onClose, onDone } = events;
  switch (kind) {
    case "upload":
      return (
        <Upload
          action={action}
          service={service}
          onClose={onClose}
          onDone={onDone}
        />
      );
    case "appointment":
      return <Appointment appointment={appointment} onDone={onDone} />;
    case "appointments":
      return home.appointments.length ? (
        <div className="space-y-6">
          {home.appointments.map((item) => (
            <Appointment key={item.id} appointment={item} onDone={onDone} />
          ))}
        </div>
      ) : (
        <>
          <p className={styles.quiet}>
            Nothing is booked. Call us to arrange a visit or a call.
          </p>
          <Office />
        </>
      );
    case "billing":
      return <Billing invoices={home.invoices} />;
    case "files":
      return (
        <p className={styles.quiet}>
          Nothing is ready to download yet. Our team will tell you when a file
          is ready.
        </p>
      );
    case "copy":
      return <Copy id={copy.id} />;
    case "question":
      return (
        <AskForm
          home={home}
          onClose={onClose}
          onAsked={({ reference }) =>
            onDone(`We have your question. Its number is ${reference}.`)
          }
        />
      );
    case "profile":
      return <Profile customer={home.customer} />;
    case "help":
      return <AskForHelp callback={home.callback} onDone={onDone} />;
    // An approval or a reply, which the office takes for now.
    default:
      return (
        <>
          <p className="text-[13px] leading-relaxed">
            <b className="block font-medium text-foreground">
              {describeService(service)}
            </b>
            {getActionHelp(action)}
          </p>
          <Office />
        </>
      );
  }
}

// The server checks again that this customer may open the copy.
function Copy({ id }) {
  const { data, error, reload } = useRequest(
    (signal) => access.openFile({ id }, { signal }),
    id,
  );
  if (error?.code === "not_found")
    return (
      <p role="alert" className={styles.quiet}>
        This copy is no longer available. Call us at {contact.phone}.
      </p>
    );
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  if (!data) return <CardSkeleton label="Opening your copy" />;
  return <SampleCopy item={data} />;
}

function Upload({ action, service, onClose, onDone }) {
  const { document, serviceId } = action;
  return (
    <>
      <p className="mb-4 text-[13px] leading-relaxed text-muted-foreground">
        <b className="block font-medium text-foreground">
          {describeService(service)}
        </b>
        {getActionHelp(action)}
      </p>
      <SendForm
        item={document}
        send={(values, options) =>
          access.uploadToCase(
            {
              engagementId: serviceId,
              requirementKey: document.key,
              ...values,
            },
            options,
          )
        }
        onSent={() =>
          onDone(`${document.label} received. Our team will check it.`)
        }
        onClose={onClose}
      />
    </>
  );
}

function Appointment({ appointment, onDone }) {
  const { saving, error, save } = useSave();
  const { id, date, time, kind, confirmed } = appointment;
  async function confirm() {
    const saved = await save((options) =>
      access.confirmAppointment({ id }, options),
    );
    if (saved) onDone("Your appointment is confirmed.");
  }
  return (
    <div className="space-y-4">
      <Details
        className="divide-y"
        items={[
          ["Date", formatDate(date, { dateStyle: "full" })],
          ["Time in Toronto", `${time}, 30 minutes`],
          ["Visit type", appointmentKindLabels[kind]],
        ]}
      />
      {error && <ErrorNotice error={error} />}
      {confirmed ? (
        <Badge variant="success">Confirmed</Badge>
      ) : (
        <Button className="w-full" loading={saving} onClick={confirm}>
          <CalendarCheck data-icon="inline-start" />
          Confirm appointment
        </Button>
      )}
      <p className="text-xs text-muted-foreground">
        To change the time or cancel, call {contact.phone}.
      </p>
      {kind === "office" && <Office />}
    </div>
  );
}

function Billing({ invoices }) {
  if (!invoices.length)
    return <p className={styles.quiet}>You have no invoices.</p>;
  return (
    <div className="space-y-5">
      {invoices.map((item) => (
        <section key={item.id} aria-label={item.reference}>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">{item.reference}</h3>
            <Badge
              variant={
                { paid: "success", overdue: "destructive" }[item.status] ??
                "info"
              }
            >
              {invoiceStatusLabels[item.status]}
            </Badge>
          </div>
          <Details
            className="mt-2 divide-y border-t"
            items={[
              ["Total", formatMoney(item.totalCents)],
              ["Paid", formatMoney(item.totalCents - item.balanceCents)],
              [
                item.balanceCents
                  ? `Balance, due ${formatDate(item.dueOn)}`
                  : "Balance",
                formatMoney(item.balanceCents),
              ],
            ]}
          />
        </section>
      ))}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Amounts in CAD. You cannot pay online yet. Paying an invoice does not
        file a return.
      </p>
      <Office />
    </div>
  );
}

const Profile = ({ customer }) => (
  <>
    <Details
      className="divide-y"
      items={[
        ["Name", customer.displayName],
        ["Customer ID", customer.reference],
        ["Language", languageLabels[customer.preferredLanguage]],
        ["Phone", customer.phoneHint ?? "Not given"],
        ["Email", customer.emailHint ?? "Not given"],
      ]}
    />
    <p className="mt-4 text-[13px] text-muted-foreground">
      Contact us to change your details.
    </p>
    <Office />
  </>
);

// Asking for a call adds one task for the team. It is offered only when the
// server allows a call, and the page never says why it is not.
function AskForHelp({ callback, onDone }) {
  const { saving, error, save } = useSave();
  const [topic, setTopic] = useState("");
  async function submit(event) {
    event.preventDefault();
    const saved = await save((options) =>
      access.requestCallback({ topic }, options),
    );
    if (saved) onDone("We have your request for a call.");
  }
  return (
    <>
      <p className="text-[13px] leading-relaxed">
        Call us, or come to our Toronto office. Our team can do all of this with
        you.
      </p>
      <Office />
      {callback.pending ? (
        <p className="mt-4 rounded-xl bg-soft p-3.5 text-[13px] leading-relaxed">
          You asked us to call about:{" "}
          <b className="font-medium">
            {callbackTopicLabels[callback.pending.topic]}
          </b>
          . Our team has your request.
        </p>
      ) : (
        callback.available && (
          <form onSubmit={submit} className="mt-5 space-y-4 border-t pt-4">
            <SelectField
              label="Or ask us to call you about"
              placeholder="Choose a topic"
              value={topic}
              onChange={setTopic}
              options={toOptions(callbackTopics, callbackTopicLabels)}
            />
            {error && <ErrorNotice error={error} />}
            <Button
              type="submit"
              className="w-full"
              disabled={!topic}
              loading={saving}
            >
              <PhoneCall data-icon="inline-start" />
              Request a call
            </Button>
          </form>
        )
      )}
    </>
  );
}
