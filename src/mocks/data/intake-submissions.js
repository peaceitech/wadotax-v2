import { getDefinitionVersion } from "../../lib/workflow/intake.js";
import { engagements } from "./engagements.js";

const submittedAt = "2026-12-01T15:00:00Z";

const personal = {
  addressUnchanged: "yes",
  residency: "continuing_resident",
  maritalStatus: "single",
  dependants: "no",
  selfEmployed: "no",
  vehicleForWork: "yes",
  gstAccount: "yes",
};
const general = {
  period: "2026",
  scope: "Annual review",
  authorityConfirmed: "yes",
};

// Submissions that differ from the complete examples above.
const different = {
  eng_1042: {
    context: { hasPriorReturn: true, priorSinTemporary: true },
    answers: {},
    state: "draft",
  },
  eng_1041: { answers: { ...personal, selfEmployed: "yes" } },
  eng_1038: { state: "draft" },
  eng_1034: { state: "draft" },
  eng_912: { context: { hasPriorReturn: false, priorSinTemporary: false } },
};

// One submission per engagement.
export const intakeSubmissions = engagements.map(
  ({ id, service, taxYear, closedAt }) => {
    const submission = {
      id: id.replace("eng", "int"),
      engagementId: id,
      definitionVersion: getDefinitionVersion(service, taxYear),
      state: "submitted",
      context: { hasPriorReturn: true, priorSinTemporary: false },
      answers: service === "personal_t1" ? personal : general,
      version: 1,
      ...different[id],
    };
    if (id === "eng_912")
      submission.answers = { ...personal, addressConfirmed: "yes" };
    submission.submittedAt =
      submission.state === "submitted" ? (closedAt ?? submittedAt) : null;
    return submission;
  },
);
