import { contactChannels } from "../lib/constants.js";
import { serviceLabels } from "../lib/labels.js";
import { listConversationsSchema, markReadSchema } from "../lib/schemas.js";
import {
  getAddressField,
  getContactBlock,
  maskEmail,
  maskPhone,
} from "../lib/workflow/contact.js";
import { messageTemplates, needsTemplate } from "../lib/workflow/messages.js";
import { ServiceError } from "../services/errors.js";

const kinds = [...contactChannels, "note"];

/*
 * The shared inbox of the mock server. It only reads the customer's history,
 * so a message has one record wherever it is shown. One conversation belongs
 * to one customer ID. Nothing is matched by name, phone or email.
 */
export function createConversationOperations({
  store,
  parse,
  paginate,
  includes,
  allow,
  presentEngagement,
  requirementsOf,
}) {
  const newestFirst = (a, b) => b.occurredAt.localeCompare(a.occurredAt);
  const entriesOf = (customerId) =>
    store
      .all("activities")
      .filter(
        (item) => item.customerId === customerId && kinds.includes(item.kind),
      )
      .toSorted(newestFirst);
  const readAtOf = (customerId) =>
    store
      .all("conversationReads")
      .find((item) => item.customerId === customerId)?.readAt ?? "";
  const countUnread = (customerId, entries) => {
    const readAt = readAtOf(customerId);
    return entries.filter(
      (item) => item.direction === "inbound" && item.occurredAt > readAt,
    ).length;
  };

  const describeCustomer = ({
    id,
    displayName,
    reference,
    accessMode,
    preferredLanguage,
    contactRestricted,
  }) => ({
    id,
    displayName,
    reference,
    accessMode,
    preferredLanguage,
    contactRestricted,
  });
  const engagementsOf = (customerId) =>
    store.all("engagements").filter((item) => item.customerId === customerId);

  const listAll = () =>
    store
      .all("customers")
      .map((customer) => ({ customer, entries: entriesOf(customer.id) }))
      .filter(({ entries }) => entries.length)
      .toSorted((a, b) => newestFirst(a.entries[0], b.entries[0]))
      .map(({ customer, entries }) => {
        const { kind, direction, subject, body, occurredAt } = entries[0];
        return {
          customer: describeCustomer(customer),
          latest: { kind, direction, subject, body, occurredAt },
          unread: countUnread(customer.id, entries),
        };
      });

  function lastInbound(customerId, channel) {
    return (
      entriesOf(customerId).find(
        (item) => item.kind === channel && item.direction === "inbound",
      )?.occurredAt ?? null
    );
  }
  // Free text on WhatsApp has a time limit. See lib/workflow/messages.js.
  const mustUseTemplate = (customerId, channel) =>
    channel === "whatsapp" && needsTemplate(lastInbound(customerId, channel));

  const operations = {
    list(input) {
      const { search, unread, ...page } = parse(listConversationsSchema, input);
      const items = listAll().filter(({ customer }) =>
        includes(
          [
            customer.displayName,
            customer.reference,
            ...engagementsOf(customer.id).flatMap(({ reference, service }) => [
              reference,
              serviceLabels[service],
            ]),
          ],
          search,
        ),
      );
      const waiting = items.filter((item) => item.unread);
      return {
        ...paginate(unread ? waiting : items, page),
        counts: { all: items.length, unread: waiting.length },
      };
    },
    // What staff need beside the messages, for a customer with or without any.
    get({ customerId }) {
      const customer = store.find("customers", customerId);
      const open = (table, status) =>
        store
          .all(table)
          .filter(
            (item) => item.customerId === customerId && item.status === status,
          ).length;
      return {
        customer: describeCustomer(customer),
        channels: contactChannels.map((channel) => {
          const field = getAddressField(channel);
          return {
            channel,
            block: getContactBlock(customer, channel),
            // Part of the number or address, to check who receives it.
            destination: (field === "email" ? maskEmail : maskPhone)(
              customer[field],
            ),
            templates: mustUseTemplate(customerId, channel)
              ? messageTemplates
              : null,
          };
        }),
        work: engagementsOf(customerId)
          .filter(({ closedAt }) => !closedAt)
          .map((engagement) => {
            const { id, reference, service, taxYear, organization, status } =
              presentEngagement(engagement);
            return {
              id,
              reference,
              service,
              taxYear,
              organization,
              status,
              missing: requirementsOf(engagement)
                .filter((item) => item.status === "missing" && item.suggested)
                .map(({ label }) => label),
            };
          }),
        unread: countUnread(customerId, entriesOf(customerId)),
        openTasks: open("followUps", "open"),
        appointments: open("appointments", "booked"),
      };
    },
    // For the whole team, up to the newest entry that was on screen. A
    // message that came later stays unread.
    markRead(input) {
      allow("customers.contact");
      const { customerId, activityId } = parse(markReadSchema, input);
      const entry = store.find("activities", activityId);
      if (entry.customerId !== customerId) throw new ServiceError("not_found");
      const reads = store.all("conversationReads");
      const current = reads.find((item) => item.customerId === customerId);
      if (!current) reads.push({ customerId, readAt: entry.occurredAt });
      else if (current.readAt < entry.occurredAt)
        current.readAt = entry.occurredAt;
      return { unread: countUnread(customerId, entriesOf(customerId)) };
    },
  };

  // The text of a message, after the rules of its channel.
  function resolveBody({ customerId, channel, body, templateKey }) {
    const template = messageTemplates.find(({ key }) => key === templateKey);
    const refuse = (message) => {
      throw new ServiceError("validation_failed", {
        fields: { body: message },
      });
    };
    if (templateKey && (!template || channel !== "whatsapp"))
      refuse("Choose an approved template.");
    if (!template && mustUseTemplate(customerId, channel))
      refuse("WhatsApp needs an approved template here.");
    return template?.body ?? body;
  }
  return {
    operations,
    resolveBody,
    summarize: () => ({
      unread: listAll().filter((item) => item.unread).length,
    }),
  };
}
