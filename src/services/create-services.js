import { ServiceError, isAbort } from "./errors.js";

/*
 * Every operation a data provider must supply. Each is called as
 *   operation(input, { signal, idempotencyKey })
 * and returns a promise. Repeating a request with the same idempotencyKey
 * returns the first result instead of creating a second record.
 * Shapes are in docs/API-CONTRACT.md.
 */
export const operations = {
  customers: [
    "list",
    "get",
    "getPosition",
    "findMatches",
    "create",
    "update",
    "listActions",
  ],
  engagements: ["list", "get", "create", "update"],
  intake: ["get", "saveDraft", "submit", "reopen"],
  documentRequirements: ["list", "update", "request"],
  documents: [
    "list",
    "get",
    "listFolders",
    "listMissing",
    "listRequests",
    "listActivity",
    "receive",
    "upload",
    "attachScan",
    "match",
    "unmatch",
    "verify",
    "reject",
    "reopen",
  ],
  preparations: [
    "list",
    "get",
    "decide",
    "attachWorkingFile",
    "submit",
    "approve",
    "sendBack",
  ],
  invoices: [
    "list",
    "getSummary",
    "get",
    "create",
    "update",
    "issue",
    "recordPayment",
  ],
  payments: ["list"],
  activity: ["list"],
  notes: ["create"],
  communications: ["create"],
  conversations: ["list", "get", "markRead"],
  followUps: ["list", "create", "update", "complete", "reopen"],
  appointments: [
    "list",
    "get",
    "getDay",
    "create",
    "move",
    "confirm",
    "complete",
    "cancel",
  ],
  guestLinks: ["list", "create", "revoke"],
  relationships: [
    "list",
    "addFamily",
    "removeFamily",
    "organizations",
    "addMembership",
    "evidence",
    "verify",
    "revoke",
  ],
  reports: ["list", "exportCsv"],
  practice: ["team", "updateStaff", "office", "updateOffice", "activity"],
  signatures: ["list", "create", "void", "recordPaper", "verify"],
  releases: ["list", "create", "recordDelivery", "withdraw"],
  tickets: [
    "list",
    "get",
    "create",
    "update",
    "reviewNotice",
    "reply",
    "addNote",
    "close",
    "reopen",
  ],
  serviceOfferings: ["list"],
  staffUsers: ["list"],
  currentUser: ["get", "update"],
  dashboard: ["getSummary", "getTrends"],
};

// What guests and registered customers may call. Never the staff operations.
export const customerOperations = {
  access: [
    "openLink",
    "getLink",
    "uploadToLink",
    "getHome",
    "uploadToCase",
    "confirmAppointment",
    "requestCallback",
    "openInvitation",
    "getSignature",
    "sign",
    "declineSignature",
    "askAboutSignature",
    "openFile",
    "getTicket",
    "createTicket",
    "replyToTicket",
  ],
  intake: ["get", "saveDraft", "submit"],
  documentRequirements: ["list"],
};

/*
 * Wraps a provider so that screens see the same functions and the same errors
 * whether the data is fictional or comes from the API.
 * `loadProvider` returns a provider, or a promise for one.
 */
export function createServices(loadProvider, entities = operations) {
  const call =
    (entity, name) =>
    async (input = {}, options = {}) => {
      try {
        const provider = await loadProvider();
        const operation = provider[entity]?.[name];
        if (!operation)
          throw new ServiceError("not_configured", {
            message: `${entity}.${name} is not available.`,
          });
        return await operation(input, options);
      } catch (error) {
        if (error instanceof ServiceError || isAbort(error)) throw error;
        throw new ServiceError("server_error", { cause: error });
      }
    };
  return Object.fromEntries(
    Object.entries(entities).map(([entity, names]) => [
      entity,
      Object.fromEntries(names.map((name) => [name, call(entity, name)])),
    ]),
  );
}
