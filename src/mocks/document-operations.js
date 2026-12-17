import {
  changeDocumentSchema,
  listDocumentsSchema,
  listDocumentWorkSchema,
  matchDocumentSchema,
  receiveDocumentSchema,
  rejectDocumentSchema,
  scanDocumentSchema,
  uploadDocumentSchema,
  verifyDocumentSchema,
} from "../lib/schemas.js";
import {
  hasPreview,
  isInDocumentView,
} from "../lib/workflow/document-files.js";
import { ServiceError } from "../services/errors.js";
import { createDocument } from "./document-records.js";

/*
 * The document part of the mock server. Every source ends in the same
 * records and the same review. No file exists: names and sizes are invented,
 * and a check that "passed" here says nothing about a real file.
 */
export function createDocumentOperations({
  store,
  parse,
  paginate,
  includes,
  allow,
  log,
  getActor,
  getSession,
  getCase,
  openCase,
  requirementsOf,
  staffName,
  tasks,
  getReviewer,
  describeTicket,
}) {
  const sameItem = (a, b) =>
    a.engagementId === b.engagementId && a.requirementKey === b.requirementKey;
  const labelOf = ({ engagementId, requirementKey }) =>
    engagementId ? getCase(engagementId).labels[requirementKey] : undefined;

  const present = (document) => ({
    id: document.id,
    reference: document.reference,
    fileName: document.fileName,
    sizeKb: document.sizeKb,
    pages: document.pages,
    source: document.source,
    status: document.status,
    receivedAt: document.receivedAt,
    engagementId: document.engagementId,
    requirementKey: document.requirementKey,
    requirementLabel: labelOf(document) ?? null,
    rejectionReason: document.rejectionReason,
    ticket: describeTicket(document.ticketId),
    case: document.engagementId ? getCase(document.engagementId).summary : null,
    version: document.version,
  });

  function presentFull(document) {
    const others = document.engagementId
      ? store
          .all("documents")
          .filter((item) => item !== document && sameItem(item, document))
      : [];
    const twin = others.find(
      ({ fingerprint }) => fingerprint === document.fingerprint,
    );
    return {
      ...present(document),
      location: document.location,
      holdReason: document.holdReason,
      hasPreview: hasPreview(document),
      hasVerifiedCopy: others.some(({ status }) => status === "verified"),
      duplicateOf: twin?.reference ?? null,
      history: document.history.toReversed().map(({ actorId, ...entry }) => ({
        ...entry,
        actorName: staffName(actorId),
      })),
    };
  }

  const entry = (event, detail = null) => ({
    event,
    detail,
    at: new Date().toISOString(),
    ...getActor(),
  });

  // Changes one document, and keeps what happened before.
  function change(document, version, event, changes) {
    const { engagementId, requirementKey } = document;
    const saved = store.update("documents", {
      ...changes,
      id: document.id,
      version,
      history: [...document.history, event],
    });
    // The item it was filed under, and the one it belongs to now.
    syncReview({ engagementId, requirementKey });
    syncReview(saved);
    return presentFull(saved);
  }
  // For a change by a reviewer: the right to review, the latest version, a
  // status that allows it and a case that is still open.
  function openDocument({ id, version }, ...statuses) {
    allow("documents.review");
    const document = store.find("documents", id);
    if (document.version !== version) throw new ServiceError("stale_record");
    if (!statuses.includes(document.status)) throw new ServiceError("conflict");
    if (document.engagementId) openCase(document.engagementId);
    return document;
  }
  // One item on the checklist of one open case.
  function findTarget({ engagementId, requirementKey }) {
    const engagement = openCase(engagementId);
    const requirement = requirementsOf(engagement).find(
      ({ key }) => key === requirementKey,
    );
    if (!requirement)
      throw new ServiceError("validation_failed", {
        fields: { requirementKey: "Choose a document from this case." },
      });
    return { engagement, requirement };
  }
  const record = (kind, { customerId, id }, subject) =>
    log(kind, customerId, id, { subject });

  // Keeps the review task of one checklist item in step with its files.
  function syncReview({ engagementId, requirementKey }) {
    if (!engagementId) return;
    const engagement = store.find("engagements", engagementId);
    tasks.syncReview({
      engagement,
      requirementKey,
      label: labelOf({ engagementId, requirementKey }),
      waiting: store
        .all("documents")
        .some(
          (item) =>
            sameItem(item, { engagementId, requirementKey }) &&
            isInDocumentView("needs_review", item),
        ),
      owner: getReviewer(engagement),
    });
  }

  function arrive({ source, sample, eventId, ...values }, target) {
    const { engagementId, requirementKey } = values;
    const before = eventId
      ? store
          .all("documents")
          .find((item) => item.source === source && item.eventId === eventId)
      : null;
    // The source sent the same event again.
    if (before) return before;

    const number =
      Math.max(...store.all("documents").map(({ id }) => +id.slice(4))) + 1;
    const copied =
      sample === "duplicate" &&
      store
        .all("documents")
        .find(
          (item) =>
            engagementId && sameItem(item, values) && item.status !== "on_hold",
        );
    if (sample === "duplicate" && !copied)
      throw new ServiceError("validation_failed", {
        fields: { sample: "There is no file to copy for this document." },
      });
    const paper = source === "paper";
    const held = !paper && sample === "unsupported";
    const label = target?.requirement.label;
    const base = (label ?? "Attachment").split(",")[0].replaceAll(" ", "_");
    const document = store.insert(
      "documents",
      createDocument(number, {
        engagementId,
        requirementKey,
        ticketId: values.ticketId ?? null,
        source,
        eventId: eventId ?? `evt_${number}`,
        fileName: paper
          ? label
          : copied
            ? copied.fileName
            : `${base}.${{ photo: "jpg", unsupported: "zip" }[sample] ?? "pdf"}`,
        sizeKb: paper ? null : (copied?.sizeKb ?? 348),
        ...(copied && { fingerprint: copied.fingerprint }),
        ...(paper && { pages: values.pages, location: values.location }),
        status: held
          ? "on_hold"
          : paper
            ? "awaiting_scan"
            : engagementId
              ? "to_review"
              : "unmatched",
        holdReason: held ? "unsupported_type" : null,
        receivedAt: new Date().toISOString(),
        history: [
          entry("received", paper ? values.location : null),
          held && entry("held"),
          copied && entry("duplicate", copied.reference),
        ].filter(Boolean),
      }),
    );
    if (target && !held)
      record("document_received", target.engagement, target.requirement.label);
    syncReview(document);
    return document;
  }

  const matches = (document, search) => {
    const { summary } = document.engagementId
      ? getCase(document.engagementId)
      : {};
    return includes(
      [
        document.fileName,
        document.reference,
        labelOf(document),
        summary?.customer.displayName,
        summary?.customer.reference,
        summary?.reference,
      ],
      search,
    );
  };
  const sorts = {
    newest: (a, b) => b.receivedAt.localeCompare(a.receivedAt),
    oldest: (a, b) => a.receivedAt.localeCompare(b.receivedAt),
    name: (a, b) => a.fileName.localeCompare(b.fileName),
  };

  const isOpen = ({ closedAt }) => !closedAt;
  const listMissing = () =>
    store
      .all("engagements")
      .filter(isOpen)
      .flatMap((engagement) =>
        requirementsOf(engagement)
          .filter(({ status, suggested }) => status === "missing" && suggested)
          .map((item) => ({ ...item, case: getCase(engagement.id).summary })),
      );
  const caseText = ({ summary }) => [
    summary.customer.displayName,
    summary.customer.reference,
    summary.reference,
    summary.organization?.displayName,
  ];
  function presentFolder(engagement) {
    const items = requirementsOf(engagement).filter(
      ({ status }) => status !== "not_needed",
    );
    const count = (wanted) =>
      items.filter(({ status }) => status === wanted).length;
    return {
      id: engagement.id,
      case: getCase(engagement.id).summary,
      total: items.length,
      verified: count("accepted"),
      received: count("received"),
      missing: count("missing"),
    };
  }

  // The same numbers everywhere: cards, menu and lists.
  const summarize = () => ({
    ...Object.fromEntries(
      ["needs_review", "unmatched", "verified", "on_hold"].map((view) => [
        view,
        store.all("documents").filter((item) => isInDocumentView(view, item))
          .length,
      ]),
    ),
    missing: listMissing().length,
  });

  const operations = {
    list(input) {
      const { view, source, engagementId, customerId, sort, search, ...page } =
        parse(listDocumentsSchema, input);
      const result = paginate(
        store
          .all("documents")
          .filter(
            (item) =>
              isInDocumentView(view, item) &&
              (!source || item.source === source) &&
              (!engagementId || item.engagementId === engagementId) &&
              (!customerId ||
                (item.engagementId &&
                  getCase(item.engagementId).summary.customer.id ===
                    customerId)) &&
              matches(item, search),
          )
          .toSorted(sorts[sort]),
        page,
      );
      return { ...result, items: result.items.map(present) };
    },
    // Opening a document shows its contents, so it needs the right to review.
    get({ id }) {
      allow("documents.review");
      return presentFull(store.find("documents", id));
    },
    listFolders(input) {
      const { search, ...page } = parse(listDocumentWorkSchema, input);
      const result = paginate(
        store
          .all("engagements")
          .filter((item) => includes(caseText(getCase(item.id)), search))
          // Open work first.
          .toSorted((a, b) => isOpen(b) - isOpen(a)),
        page,
      );
      return { ...result, items: result.items.map(presentFolder) };
    },
    listMissing(input) {
      const { search, ...page } = parse(listDocumentWorkSchema, input);
      return paginate(
        listMissing().filter((item) =>
          includes([item.label, ...caseText({ summary: item.case })], search),
        ),
        page,
      );
    },
    listRequests(input) {
      const { search, ...page } = parse(listDocumentWorkSchema, input);
      const items = store.all("documentRequests").map((request) => {
        const engagement = store.find("engagements", request.engagementId);
        const current = requirementsOf(engagement);
        const { summary, labels } = getCase(engagement.id);
        return {
          ...request,
          case: summary,
          requestedByName: staffName(request.requestedBy),
          items: request.keys.map((key) => ({
            key,
            label: labels[key],
            status:
              current.find((item) => item.key === key)?.status ?? "not_needed",
          })),
        };
      });
      return paginate(
        items.filter((item) =>
          includes(
            [
              ...caseText({ summary: item.case }),
              ...item.items.map(({ label }) => label),
            ],
            search,
          ),
        ),
        page,
      );
    },
    // Every arrival, check and request, newest first.
    listActivity(input) {
      const { search, ...page } = parse(listDocumentWorkSchema, input);
      const events = [
        ...store.all("documents").flatMap((document) =>
          document.history.map(({ actorId, ...item }, index) => ({
            ...item,
            id: `${document.id} ${index}`,
            documentId: document.id,
            title: document.fileName,
            reference: document.reference,
            source: document.source,
            actorName: staffName(actorId),
            case: present(document).case,
          })),
        ),
        ...store.all("documentRequests").map((request) => {
          const { summary, labels } = getCase(request.engagementId);
          return {
            id: request.id,
            event: "requested",
            at: request.requestedAt,
            detail: staffName(request.requestedBy),
            documentId: null,
            title: request.keys.map((key) => labels[key]).join(", "),
            reference: summary.reference,
            source: request.channel,
            actorType: "staff",
            actorName: staffName(request.requestedBy),
            case: summary,
          };
        }),
      ];
      return paginate(
        events
          .filter((item) =>
            includes(
              [
                item.title,
                item.reference,
                ...(item.case ? caseText({ summary: item.case }) : []),
              ],
              search,
            ),
          )
          .toSorted((a, b) => b.at.localeCompare(a.at)),
        page,
      );
    },

    // Staff record an arrival. Nothing here contacts a channel or a scanner.
    receive(input) {
      allow("documents.receive");
      const values = parse(receiveDocumentSchema, input);
      const target = values.engagementId ? findTarget(values) : null;
      if (
        values.source === "portal" &&
        getCase(values.engagementId).summary.customer.accessMode !==
          "registered"
      )
        throw new ServiceError("validation_failed", {
          fields: { source: "This customer has no portal account." },
        });
      return present(arrive(values, target));
    },
    // A customer adds one requested file to their own case, and learns only
    // that it arrived.
    upload(input) {
      const session = getSession();
      if (!session) throw new ServiceError("forbidden");
      const values = parse(uploadDocumentSchema, input);
      if (values.engagementId !== session.engagementId)
        throw new ServiceError("not_found");
      const target = findTarget(values);
      if (target.requirement.status !== "missing")
        throw new ServiceError("conflict");
      const { status } = arrive(
        { ...values, source: session.source ?? "guest" },
        target,
      );
      return {
        requirementKey: values.requirementKey,
        accepted: status !== "on_hold",
      };
    },
    // Adds the scan to the record of the paper, which stays as it was.
    attachScan(input) {
      const { pages, ...values } = parse(scanDocumentSchema, input);
      const document = openDocument(values, "awaiting_scan");
      if (pages !== document.pages)
        throw new ServiceError("validation_failed", {
          fields: {
            pages: `The paper copy has ${document.pages} pages. Scan every page.`,
          },
        });
      const { engagement, requirement } = findTarget(document);
      record("document_scanned", engagement, requirement.label);
      return change(document, values.version, entry("scanned", pages), {
        status: "to_review",
        fileName: `${document.fileName.split(",")[0].replaceAll(" ", "_")}_scan.pdf`,
        sizeKb: 515,
      });
    },
    // A person decides who a file belongs to. A sender or file name never does.
    match(input) {
      const values = parse(matchDocumentSchema, input);
      const document = openDocument(values, "unmatched");
      const { engagement, requirement } = findTarget(values);
      const ticket = describeTicket(document.ticketId);
      if (ticket && ticket.customer.id !== engagement.customerId)
        throw new ServiceError("validation_failed", {
          fields: {
            engagementId: `This file came with ${ticket.reference}. Choose a case of ${ticket.customer.displayName}.`,
          },
        });
      record("document_matched", engagement, requirement.label);
      return change(
        document,
        values.version,
        entry("matched", engagement.reference),
        {
          status: "to_review",
          engagementId: engagement.id,
          requirementKey: requirement.key,
        },
      );
    },
    // Takes a file out of the wrong case. It must be matched again.
    unmatch(input) {
      const values = parse(changeDocumentSchema, input);
      const document = openDocument(values, "to_review");
      const { engagement } = findTarget(document);
      record("document_unmatched", engagement, labelOf(document));
      return change(
        document,
        values.version,
        entry("unmatched", engagement.reference),
        { status: "unmatched", engagementId: null, requirementKey: null },
      );
    },
    verify(input) {
      const values = parse(verifyDocumentSchema, input);
      const document = openDocument(values, "to_review");
      record(
        "document_reviewed",
        store.find("engagements", document.engagementId),
        labelOf(document),
      );
      return change(document, values.version, entry("verified"), {
        status: "verified",
      });
    },
    // The copy stays as evidence. A file on hold can only be rejected.
    reject(input) {
      const { reason, ...values } = parse(rejectDocumentSchema, input);
      const document = openDocument(
        values,
        "to_review",
        "on_hold",
        "unmatched",
      );
      if (document.engagementId) {
        const engagement = store.find("engagements", document.engagementId);
        record("document_rejected", engagement, labelOf(document));
        // An earlier request was answered, so a replacement needs a new one.
        const requirement = requirementsOf(engagement).find(
          ({ key }) => key === document.requirementKey,
        );
        if (requirement?.requestedAt)
          store.update("documentRequirements", {
            id: requirement.id,
            version: requirement.version,
            requestedAt: null,
          });
      }
      return change(document, values.version, entry("rejected", reason), {
        status: "rejected",
        rejectionReason: reason,
      });
    },
    // Looks at a decision again. A file that was on hold goes back on hold.
    reopen(input) {
      const values = parse(changeDocumentSchema, input);
      const document = openDocument(values, "verified", "rejected");
      if (document.engagementId)
        record(
          "document_reopened",
          store.find("engagements", document.engagementId),
          labelOf(document),
        );
      return change(document, values.version, entry("reopened"), {
        status: document.holdReason
          ? "on_hold"
          : document.engagementId
            ? "to_review"
            : "unmatched",
        rejectionReason: null,
      });
    },
  };
  // A sample copy that came with a question. A person decides which case it
  // belongs to, and it is checked like every other file.
  const receiveWith = ({ id, channel }) =>
    arrive({
      engagementId: null,
      requirementKey: null,
      ticketId: id,
      sample: "pdf",
      source: { whatsapp: "whatsapp", website: "portal" }[channel] ?? "email",
    });
  return { operations, summarize, receiveWith };
}
