import { getToday } from "../lib/dates.js";
import {
  addFamilySchema,
  linkChangeSchema,
  membershipSchema,
  verifyMembershipSchema,
} from "../lib/schemas.js";
import { ServiceError } from "../services/errors.js";

const reverse = { parent: "child", child: "parent" };

export function createRelationshipOperations({
  store,
  allow,
  parse,
  audit,
  getUserId,
}) {
  const people = () => store.all("relationships");
  const memberships = () => store.all("memberships");
  const firm = (id) => store.find("organizations", id);
  function person(id) {
    const { reference, displayName, type } = store.find("customers", id);
    if (type !== "individual") throw new ServiceError("validation_failed");
    return { id, reference, displayName };
  }
  function matches(proof, item) {
    const today = getToday();
    return (
      proof &&
      !proof.revokedAt &&
      proof.issuedOn <= today &&
      proof.expiresOn >= today &&
      ["customerId", "organizationId", "role", "scope"].every(
        (key) => proof[key] === item[key],
      )
    );
  }
  function effectiveScope(item) {
    if (item.state !== "verified") return "none";
    const proof = store.all("proofs").find((p) => p.id === item.proofId);
    return matches(proof, item) ? item.scope : "none";
  }
  const mayStart = (customerId, organizationId) =>
    memberships().some(
      (item) =>
        item.customerId === customerId &&
        item.organizationId === organizationId &&
        effectiveScope(item) === "services",
    );

  function present(item) {
    const { id, version, role, scope, state } = item;
    const access = effectiveScope(item);
    return {
      id,
      version,
      role,
      scope,
      state,
      access,
      verified: access !== "none",
      mayStart: access === "services",
    };
  }
  const pending = (id) => {
    allow("memberships.manage");
    const item = store.find("memberships", id);
    if (item.state !== "pending") throw new ServiceError("conflict");
    return item;
  };
  // A revoked grant consumes its proof. A new request needs independent evidence.
  function eligible(item) {
    return store
      .all("proofs")
      .filter(
        (proof) =>
          matches(proof, item) &&
          !memberships().some((other) => other.proofId === proof.id),
      );
  }
  function record(action, item) {
    audit(action, [item.id, item.customerId, item.organizationId], {
      role: item.role,
      scope: item.scope,
      proofId: item.proofId,
    });
    return present(item);
  }
  const operations = {
    list({ customerId }) {
      store.find("customers", customerId);
      const own = store
        .all("organizations")
        .find((item) => item.customerId === customerId);
      return {
        people: people()
          .filter(
            (item) => !item.removedAt && item.customerIds.includes(customerId),
          )
          .map(
            ({
              id,
              kind,
              authorized,
              version,
              customerIds: [first, second],
            }) => ({
              id,
              version,
              authorized,
              kind: first === customerId ? kind : (reverse[kind] ?? kind),
              customer: person(first === customerId ? second : first),
            }),
          ),
        organizations: memberships()
          .filter((item) => item.customerId === customerId)
          .map((item) => ({
            ...present(item),
            organization: firm(item.organizationId),
          })),
        company: own
          ? {
              ...own,
              members: memberships()
                .filter((item) => item.organizationId === own.id)
                .map((item) => ({
                  ...present(item),
                  customer: person(item.customerId),
                })),
            }
          : null,
      };
    },
    addFamily(input) {
      allow("relationships.manage");
      const { customerId, relativeId, kind } = parse(addFamilySchema, input);
      person(customerId);
      person(relativeId);
      const customerIds = [customerId, relativeId];
      if (
        customerId === relativeId ||
        people().some(
          (item) =>
            !item.removedAt &&
            customerIds.every((id) => item.customerIds.includes(id)),
        )
      )
        throw new ServiceError("conflict");
      const item = store.insert("relationships", {
        id: "rel_" + (people().length + 1),
        version: 1,
        customerIds,
        kind,
        authorized: false,
      });
      audit("family_added", [item.id, ...customerIds], { kind });
      return item;
    },
    removeFamily(input) {
      allow("relationships.manage");
      const change = parse(linkChangeSchema, input);
      const item = store.find("relationships", change.id);
      if (item.removedAt) throw new ServiceError("conflict");
      store.update("relationships", {
        ...change,
        removedAt: new Date().toISOString(),
      });
      audit("family_removed", [item.id, ...item.customerIds], {
        kind: item.kind,
      });
      return { id: item.id };
    },
    organizations() {
      allow("memberships.manage");
      return {
        items: store
          .all("organizations")
          .map(({ id, reference, displayName }) => ({
            id,
            reference,
            displayName,
          })),
      };
    },
    addMembership(input) {
      allow("memberships.manage");
      const values = parse(membershipSchema, input);
      person(values.customerId);
      firm(values.organizationId);
      if (
        memberships().some(
          (item) =>
            item.customerId === values.customerId &&
            item.organizationId === values.organizationId &&
            item.state !== "revoked",
        )
      )
        throw new ServiceError("conflict");
      return record(
        "company_added",
        store.insert("memberships", {
          ...values,
          id: "mem_" + (memberships().length + 1),
          version: 1,
          state: "pending",
          proofId: null,
        }),
      );
    },
    evidence({ id }) {
      return {
        items: eligible(pending(id)).map(({ id, text, expiresOn }) => ({
          id,
          text,
          expiresOn,
        })),
      };
    },
    verify(input) {
      allow("memberships.manage");
      const { proofId, ...change } = parse(verifyMembershipSchema, input);
      if (!eligible(pending(change.id)).some((item) => item.id === proofId))
        throw new ServiceError("forbidden");
      return record(
        "company_verified",
        store.update("memberships", {
          ...change,
          state: "verified",
          proofId,
          verifiedAt: new Date().toISOString(),
          verifiedBy: getUserId(),
        }),
      );
    },
    revoke(input) {
      allow("memberships.manage");
      const change = parse(linkChangeSchema, input);
      const item = store.find("memberships", change.id);
      if (item.state === "revoked") throw new ServiceError("conflict");
      return record(
        "company_revoked",
        store.update("memberships", {
          ...change,
          state: "revoked",
          revokedAt: new Date().toISOString(),
          revokedBy: getUserId(),
        }),
      );
    },
  };
  // Everyone whose link to a company is confirmed today, with what it allows.
  const membersOf = (organizationId) =>
    memberships()
      .filter((item) => item.organizationId === organizationId)
      .map((item) => ({
        id: item.id,
        customerId: item.customerId,
        role: item.role,
        scope: effectiveScope(item),
      }))
      .filter(({ scope }) => scope !== "none");
  return { operations, mayStart, membersOf };
}
