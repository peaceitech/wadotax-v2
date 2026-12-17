import { staffRoles } from "../lib/constants.js";
import {
  auditLabels,
  staffRoleLabels,
  officeLabels,
  reportLabels,
  relationshipLabels,
  scopeLabels,
  accessModeLabels,
  serviceLabels,
} from "../lib/labels.js";
import {
  listAuditSchema,
  officeSchema,
  updateStaffSchema,
} from "../lib/schemas.js";
import { ServiceError } from "../services/errors.js";
import { permissionsOf } from "./permissions.js";

const describeRole = ({ role, active }) =>
  staffRoleLabels[role] + (active ? "" : " (suspended)");
const describeStaff = ({ id, displayName, roles, active, version }) => ({
  id,
  displayName,
  role: roles[0],
  active,
  version,
});
const describeOffice = ({ id, ...fields }) => fields;

function describeChange({ action, changes }) {
  switch (action) {
    case "office_updated":
      return changes.fields.map((key) => officeLabels[key]).join(", ");
    case "staff_updated":
      return (
        changes.name +
        " · " +
        describeRole(changes.before) +
        " → " +
        describeRole(changes.after)
      );
    case "report_exported":
      return [
        reportLabels[changes.view],
        changes.count + " rows",
        changes.period === "all" ? "All dates" : changes.period + " days",
        changes.through,
        changes.zone,
        serviceLabels[changes.service],
        accessModeLabels[changes.accessMode],
      ]
        .filter(Boolean)
        .join(" · ");
    case "family_added":
    case "family_removed":
      return relationshipLabels[changes.kind];
    default:
      return [
        relationshipLabels[changes.role],
        scopeLabels[changes.scope],
        changes.proofId,
      ]
        .filter(Boolean)
        .join(" · ");
  }
}

export function createPracticeOperations({
  store,
  allow,
  parse,
  audit,
  getUserId,
  paginate,
  includes,
}) {
  const office = () => store.find("offices", "office");
  const staff = () => store.all("staffUsers");
  const check = () => allow("practice.manage");
  return {
    team() {
      check();
      return {
        items: staff().map(describeStaff),
        policy: staffRoles.map((role) => ({
          role,
          permissions: permissionsOf(role),
        })),
      };
    },
    updateStaff(input) {
      check();
      const { id, version, role, active, reason } = parse(
        updateStaffSchema,
        input,
      );
      if (id === getUserId()) throw new ServiceError("forbidden");
      const person = store.find("staffUsers", id);
      if (person.version !== version) throw new ServiceError("stale_record");
      const before = { role: person.roles[0], active: person.active };
      if (before.role === role && before.active === active)
        throw new ServiceError("conflict");
      if (
        (role !== "business_admin" || !active) &&
        !staff().some(
          (other) =>
            other.id !== id &&
            other.active &&
            other.roles.includes("business_admin"),
        )
      )
        throw new ServiceError("conflict", {
          fields: { role: "Keep at least one active business admin." },
        });
      const saved = store.update("staffUsers", {
        id,
        version,
        roles: [role],
        active,
      });
      audit(
        "staff_updated",
        [id],
        { name: person.displayName, before, after: { role, active } },
        reason,
      );
      return describeStaff(saved);
    },
    office() {
      check();
      return describeOffice(office());
    },
    updateOffice(input) {
      check();
      const { reason, version, ...values } = parse(officeSchema, input);
      const current = office();
      if (version !== current.version) throw new ServiceError("stale_record");
      const fields = Object.keys(values).filter(
        (key) => values[key] !== current[key],
      );
      if (!fields.length) throw new ServiceError("conflict");
      const saved = store.update("offices", {
        ...values,
        id: current.id,
        version,
      });
      audit("office_updated", [current.id], { fields }, reason);
      return describeOffice(saved);
    },
    activity(input) {
      check();
      const { search, ...page } = parse(listAuditSchema, input);
      const events = store
        .all("practiceEvents")
        .map((event) => ({ ...event, detail: describeChange(event) }))
        .filter((item) =>
          includes(
            [
              item.actorName,
              item.actorId,
              item.reason,
              item.detail,
              auditLabels[item.action],
              ...item.targets,
            ],
            search,
          ),
        );
      return paginate(events, page);
    },
  };
}
