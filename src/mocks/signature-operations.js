import { getToday } from "../lib/dates.js";
import { signatureFormLabels } from "../lib/labels.js";
import {
  askSignatureSchema,
  createSignatureSchema,
  paperSignatureSchema,
  signSchema,
  verifySignatureSchema,
  voidSignatureSchema,
} from "../lib/schemas.js";
import { getContactBlock } from "../lib/workflow/contact.js";
import {
  authorizesFiling,
  getFormGap,
  getSignatureState,
  signatureForms,
} from "../lib/workflow/signatures.js";
import { ServiceError } from "../services/errors.js";

const VALID_FOR = 7 * 86_400_000;
// How an approval from each kind of evidence is recorded on the case.
const recordedAs = {
  portal: "portal_approval",
  email: "e_signature",
  paper: "signed_in_person",
};
const tasksFor = {
  signed: "Check the signature evidence",
  declined: "Signature declined, discuss the options",
  help: "Help with signing",
  paper: "Prepare paper signing",
};

/*
 * Requests to sign a filing authorization. There is no signing provider here:
 * signing is simulated, and the evidence is only a name. Every step checks
 * the approved revision, the signer and their contact details again. Nothing
 * in this file sends or files anything.
 */
export function createSignatureOperations({
  store,
  parse,
  allow,
  log,
  getActor,
  openCase,
  organizationOf,
  staffName,
  createToken,
  tasks,
  links,
  getApproval,
  recordSignature,
}) {
  const now = () => new Date().toISOString();
  const refuse = (field, message) => {
    throw new ServiceError("validation_failed", {
      fields: { [field]: message },
    });
  };
  const caseOf = ({ engagementId }) => store.find("engagements", engagementId);
  const stateOf = (request) =>
    getSignatureState(request, getApproval(caseOf(request))?.revision ?? null);

  /* Who may sign */

  const directorsOf = ({ organizationId }) =>
    links
      .membersOf(organizationId)
      .filter(({ role, scope }) => role === "director" && scope === "services");
  // The customer for a personal return, and verified directors for a company.
  function signersOf(engagement) {
    const { signer } = signatureForms[engagement.service] ?? {};
    if (signer === "self") return [engagement.customerId];
    if (signer !== "director") return [];
    return directorsOf(engagement).map(({ customerId }) => customerId);
  }
  // The confirmed link that lets this person sign. null for their own return.
  const linkOf = (engagement, signerId) =>
    directorsOf(engagement).find(({ customerId }) => customerId === signerId)
      ?.id ?? null;
  // A saved request also needs the same link and contact details as before.
  // Confirming a person again never revives it.
  function hasAuthority({ signerId, membershipId, engagementId }) {
    const engagement = store.find("engagements", engagementId);
    return (
      signersOf(engagement).includes(signerId) &&
      (!membershipId || membershipId === linkOf(engagement, signerId))
    );
  }
  function blockOf(request) {
    const { signerId, contactRevision } = request;
    const signer = store.find("customers", signerId);
    if (signer.contactRestricted) return "restricted";
    if (!hasAuthority(request)) return "authority";
    if (contactRevision && contactRevision !== signer.contactRevision)
      return "contact_changed";
    return signer.contactVerified ? null : "unverified";
  }
  function describeSigner(engagement, signerId) {
    const signer = store.find("customers", signerId);
    const block = blockOf({ signerId, engagementId: engagement.id });
    return {
      id: signer.id,
      displayName: signer.displayName,
      block,
      methods: block
        ? []
        : [
            signer.accessMode === "registered" && "portal",
            !getContactBlock(signer, "email") && "email",
            "paper",
          ].filter(Boolean),
    };
  }
  function checkSigner(request) {
    const block = blockOf(request);
    if (block)
      throw new ServiceError("contact_blocked", {
        fields: { signerId: block },
      });
  }

  /* Records */

  const entry = (event, detail = null) => ({
    event,
    detail,
    at: now(),
    actorId: getActor().actorId,
  });
  // One open task at most: the thing that this request needs from staff.
  function syncTask(request) {
    const engagement = caseOf(request);
    const need =
      tasksFor[request.state === "pending" ? request.help : request.state];
    const text = need && `${need}: ${signatureFormLabels[request.form]}`;
    const open = tasks.findOpen(
      ({ signatureId }) => signatureId === request.id,
    );
    if (open && open.task !== text) tasks.close(open);
    if (text && open?.task !== text)
      tasks.add({
        customerId: engagement.customerId,
        engagementId: engagement.id,
        signatureId: request.id,
        task: text,
        dueOn: getToday(),
        assignedTo: engagement.assignedTo,
      });
  }
  function change(request, [event, detail], changes) {
    const saved = store.update("signatures", {
      ...changes,
      id: request.id,
      version: request.version,
      history: [...request.history, entry(event, detail)],
    });
    syncTask(saved);
    return saved;
  }
  const closeTasks = (engagementId) =>
    store
      .all("followUps")
      .filter(
        (task) =>
          task.signatureId &&
          task.engagementId === engagementId &&
          task.status === "open",
      )
      .forEach((task) => tasks.close(task));
  const record = (kind, request) => {
    const { customerId, id } = caseOf(request);
    log(kind, customerId, id, { subject: signatureFormLabels[request.form] });
  };
  const gapOf = ({ service, customerId }) =>
    getFormGap(service, store.find("customers", customerId).province);
  // The signature that authorizes the approved revision today, or undefined.
  function getVerified(engagement) {
    const { service, customerId } = engagement;
    const context = {
      service,
      province: store.find("customers", customerId).province,
      revision: getApproval(engagement)?.revision ?? null,
    };
    return requestsOf(engagement.id).find((request) =>
      authorizesFiling(request, { ...context, maySign: hasAuthority(request) }),
    );
  }
  const requestsOf = (engagementId) =>
    store
      .all("signatures")
      .filter((item) => item.engagementId === engagementId);
  const evidenceFor = ({ form, revision, engagementId }) => {
    const { reference } = store.find("engagements", engagementId);
    const name = `${signatureFormLabels[form]}_${reference}_r${revision}`;
    return {
      file: `${name}_signed.pdf`,
      certificate: `${name}_certificate.pdf`,
    };
  };

  const present = (request) => {
    const {
      token,
      contactRevision,
      membershipId,
      createdBy,
      history,
      ...values
    } = request;
    const state = stateOf(request);
    return {
      ...values,
      state,
      block: ["pending", "signed"].includes(state)
        ? blockOf(request)
        : state === "verified" && !hasAuthority(request)
          ? "authority"
          : null,
      signerName: store.find("customers", request.signerId).displayName,
      createdByName: staffName(createdBy),
      history: history.toReversed().map(({ actorId, ...item }) => ({
        ...item,
        actorName: staffName(actorId),
      })),
    };
  };

  // For a change by staff: the right, an open case and the latest version.
  function edit({ id, version }, ...states) {
    allow("cases.prepare");
    const request = store.find("signatures", id);
    openCase(request.engagementId);
    // Reading the case first brings its revision up to date.
    const state = stateOf(request);
    if (request.version !== version) throw new ServiceError("stale_record");
    if (!states.includes(state)) throw new ServiceError("conflict");
    return request;
  }
  const end = (request, reason) =>
    change(request, ["void", reason], { state: "void", reason });

  const operations = {
    // The form of a case, who may sign it, and every request so far.
    list({ engagementId }) {
      const engagement = store.find("engagements", engagementId);
      const gap = gapOf(engagement);
      return {
        form: signatureForms[engagement.service]?.form ?? null,
        gap,
        // Whether one of these requests makes the return ready to file.
        authorized: Boolean(getVerified(engagement)),
        revision: getApproval(engagement)?.revision ?? null,
        signers: gap
          ? []
          : signersOf(engagement).map((id) => describeSigner(engagement, id)),
        items: requestsOf(engagementId).map(present),
      };
    },
    create(input) {
      allow("cases.prepare");
      const values = parse(createSignatureSchema, input);
      const engagement = openCase(values.engagementId);
      const approval = getApproval(engagement);
      if (!approval || getVerified(engagement) || gapOf(engagement))
        throw new ServiceError("conflict");
      if (approval.revision !== values.revision)
        throw new ServiceError("stale_record");
      if (!signersOf(engagement).includes(values.signerId))
        refuse("signerId", "This person may not sign for this case.");
      const signer = describeSigner(engagement, values.signerId);
      if (signer.block)
        throw new ServiceError("contact_blocked", {
          fields: { signerId: signer.block },
        });
      if (!signer.methods.includes(values.method))
        refuse("method", "This person cannot sign this way.");
      const earlier = requestsOf(engagement.id);
      // Evidence that nobody checked yet is never thrown away by accident.
      if (earlier.some((item) => stateOf(item) === "signed"))
        throw new ServiceError("conflict");
      for (const item of earlier)
        if (stateOf(item) === "pending") end(item, "replaced");
      closeTasks(engagement.id);
      const token = values.method === "email" ? createToken() : null;
      const request = store.insert("signatures", {
        id: `sig_${store.all("signatures").length + 1}`,
        ...values,
        form: signatureForms[engagement.service].form,
        contactRevision: store.find("customers", values.signerId)
          .contactRevision,
        membershipId: linkOf(engagement, values.signerId),
        token,
        state: "pending",
        // "help" or "paper", when the customer asked for it.
        help: null,
        reason: null,
        createdAt: now(),
        createdBy: getActor().actorId,
        expiresAt: new Date(Date.now() + VALID_FOR).toISOString(),
        signedAt: null,
        signedOn: null,
        evidence: null,
        history: [entry("requested", values.method)],
        version: 1,
      });
      record("signature_requested", request);
      // Like a guest link, the secret is shown once.
      return { ...present(request), token };
    },
    void(input) {
      const values = parse(voidSignatureSchema, input);
      const saved = end(
        edit(values, "pending", "signed", "expired"),
        values.reason,
      );
      record("signature_voided", saved);
      return present(saved);
    },
    // Staff take in the signed paper and its scan. They never sign.
    recordPaper(input) {
      const { pages, location, signedOn, ...values } = parse(
        paperSignatureSchema,
        input,
      );
      const request = edit(values, "pending");
      if (request.method !== "paper") throw new ServiceError("conflict");
      checkSigner(request);
      if (signedOn > getToday())
        refuse("signedOn", "Choose today or an earlier date.");
      if (signedOn < getToday(new Date(request.createdAt)))
        refuse("signedOn", "This is before the form was prepared.");
      const saved = change(request, ["signed", "paper"], {
        state: "signed",
        help: null,
        signedAt: now(),
        signedOn,
        evidence: {
          file: evidenceFor(request).file,
          certificate: null,
          pages,
          location,
        },
      });
      record("signature_signed", saved);
      return present(saved);
    },
    // Compares the evidence with the approved package. Only this authorizes.
    // A receipt of paper, or a signature that nobody checked, does not.
    verify(input) {
      const { id, version } = parse(verifySignatureSchema, input);
      const request = edit({ id, version }, "signed");
      checkSigner(request);
      const engagement = caseOf(request);
      const context = {
        service: engagement.service,
        province: store.find("customers", engagement.customerId).province,
        revision: getApproval(engagement)?.revision ?? null,
        maySign: true,
      };
      // Incomplete evidence, or a return whose requirement is not decided.
      if (!authorizesFiling({ ...request, state: "verified" }, context))
        throw new ServiceError("conflict");
      const saved = change(request, ["verified"], { state: "verified" });
      recordSignature(engagement, {
        signatureId: saved.id,
        method: recordedAs[request.method],
        signedOn: request.signedOn,
      });
      return present(saved);
    },
  };

  /* For the person who signs */

  const isUsable = (request) => {
    const state = stateOf(request);
    // A result stays readable in the signer's own portal. An invitation closes
    // with every change, and nobody sees a company they left.
    if (["verified", "declined"].includes(state) && request.method !== "email")
      return hasAuthority(request);
    return (
      ["pending", "signed", "verified", "declined"].includes(state) &&
      !blockOf(request)
    );
  };
  // What the signer sees: the document, and nothing about the team's work.
  const presentForSigner = (request) => {
    const engagement = caseOf(request);
    const { taxYear, periodStart, periodEnd, service } = engagement;
    return {
      id: request.id,
      serviceId: engagement.id,
      form: request.form,
      method: request.method,
      state: stateOf(request),
      help: request.help,
      revision: request.revision,
      signerName: store.find("customers", request.signerId).displayName,
      subjectName: store.find("customers", engagement.customerId).displayName,
      service,
      taxYear,
      periodStart,
      periodEnd,
      organization:
        organizationOf(engagement.organizationId)?.displayName ?? null,
      dueOn: getToday(new Date(request.expiresAt)),
    };
  };
  const needPending = (request) => {
    if (stateOf(request) !== "pending") throw new ServiceError("conflict");
  };
  const signer = {
    find: (id) => store.all("signatures").find((item) => item.id === id),
    findByToken: (token) =>
      store
        .all("signatures")
        .find((item) => item.token && item.token === token),
    isUsable,
    present: presentForSigner,
    // The latest request of each case is the one that counts.
    listFor: (customerId) =>
      store
        .all("signatures")
        .filter(
          (item, index, all) =>
            all.findIndex(
              (other) => other.engagementId === item.engagementId,
            ) === index &&
            item.signerId === customerId &&
            // An invitation is signed where it was opened.
            item.method !== "email" &&
            isUsable(item),
        )
        .map(presentForSigner),
    sign(request, input) {
      const { revision } = parse(signSchema, input);
      needPending(request);
      if (request.method === "paper") throw new ServiceError("conflict");
      if (revision !== request.revision) throw new ServiceError("stale_record");
      const saved = change(request, ["signed", request.method], {
        state: "signed",
        help: null,
        signedAt: now(),
        signedOn: getToday(),
        evidence: evidenceFor(request),
      });
      record("signature_signed", saved);
      return presentForSigner(saved);
    },
    decline(request) {
      needPending(request);
      const saved = change(request, ["declined"], { state: "declined" });
      record("signature_declined", saved);
      return presentForSigner(saved);
    },
    // Staff get one task, however often the customer asks.
    ask(request, input) {
      const { help } = parse(askSignatureSchema, input);
      needPending(request);
      if (request.help === help) return presentForSigner(request);
      const saved = change(request, ["help", help], { help });
      record("signature_help", saved);
      return presentForSigner(saved);
    },
  };

  return {
    operations,
    signer,
    closeTasks,
    // The latest request of a case, for the customer's progress.
    latestOf: (engagementId) => {
      const [request] = requestsOf(engagementId);
      return request && { state: stateOf(request), signerId: request.signerId };
    },
    // The signature that authorizes, also for a release of its copy.
    getVerified: (engagement) => getVerified(engagement) ?? null,
    getGap: gapOf,
  };
}
