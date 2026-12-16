"use client";

import {
  CalendarPlus,
  FolderUp,
  Mail,
  MessageCircle,
  MessageSquareText,
  Phone,
  Plus,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useStaff } from "@/features/staff-shell/staff-context";
import { languageLabels, loyaltyLabels } from "@/lib/labels";
import { FollowUpForm, focusSelectedDay } from "./follow-up-form";
import styles from "./customer.module.css";

const actions = [
  ["phone", "Call", Phone, "customers.contact"],
  ["whatsapp", "WhatsApp", MessageCircle, "customers.contact"],
  ["sms", "SMS", MessageSquareText, "customers.contact"],
  ["email", "Email", Mail, "customers.contact"],
  ["file_request", "File request", FolderUp, "documents.request"],
];

const initials = (name) => {
  const words = name.trim().split(/\s+/);
  return [words[0], words.length > 1 ? words.at(-1) : ""]
    .map((word) => Array.from(word)[0] ?? "")
    .join("");
};

// Who the customer is and what staff do most often. It stays on screen while
// the page scrolls, so it is always clear whose record this is.
export function CustomerHeader({
  ref,
  customer,
  openWork,
  surface,
  messaging,
  act,
  close,
}) {
  const { openPanel, can } = useStaff();
  const { tier } = customer.loyalty;
  const selected = messaging ?? surface?.name;
  return (
    <section ref={ref} aria-label="Customer" className={styles.header}>
      <div className={styles.intro}>
        <span aria-hidden="true" className={styles.avatar}>
          {initials(customer.displayName)}
        </span>
        <div className={styles.name}>
          <div>
            <h1>{customer.displayName}</h1>
            {tier && (
              <span className={styles.tier}>
                <Star aria-hidden="true" />
                {loyaltyLabels[tier]}
              </span>
            )}
          </div>
          <p>
            <span>{customer.reference}</span>
            {customer.customerSince && (
              <span className={styles.since}>
                Client since {customer.customerSince}
              </span>
            )}
            <span>{languageLabels[customer.preferredLanguage]}</span>
          </p>
        </div>
        {can("engagements.create") && (
          <Button
            className={styles.newService}
            onClick={() =>
              openPanel({ kind: "start", customerId: customer.id })
            }
          >
            <Plus data-icon="inline-start" />
            New service
          </Button>
        )}
      </div>
      <div role="group" aria-label="Contact and tasks" className={styles.quick}>
        {actions.map(
          ([name, label, Icon, permission]) =>
            can(permission) && (
              <button
                key={name}
                type="button"
                data-action={name}
                data-selected={selected === name}
                onClick={() => act(name)}
              >
                <Icon aria-hidden="true" />
                {label}
              </button>
            ),
        )}
        {can("follow_ups.manage") && (
          <Popover
            open={surface?.name === "follow_up"}
            onOpenChange={(open) => (open ? act("follow_up") : close())}
          >
            <PopoverTrigger data-selected={selected === "follow_up"}>
              <CalendarPlus aria-hidden="true" />
              Follow-up
            </PopoverTrigger>
            <PopoverContent initialFocus={focusSelectedDay}>
              <PopoverTitle>Schedule follow-up</PopoverTitle>
              <FollowUpForm
                customer={customer}
                openWork={openWork}
                initialTask={surface?.task}
                onDone={close}
              />
            </PopoverContent>
          </Popover>
        )}
      </div>
    </section>
  );
}
