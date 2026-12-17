import { buildTables, createCustomer, createEngagement } from "../records.js";
import { serviceOfferings } from "./service-offerings.js";
import { staffUsers } from "./staff-users.js";

/*
 * The nine original cases of the staff prototype at "/". They are separate so
 * that the prototype stays as it was while the main records grow.
 * Delete this file with the prototype.
 */
const assisted = "staff_assisted";
const rows = [
  [1042, "Selam Bekele", "personal_t1", "whatsapp", assisted],
  [1041, "Daniel Tola", "personal_t1", "phone", assisted],
  [1040, "Liya Abdi", "gst_hst", "email", "guest"],
  [1039, "Noah Tesfaye", "corporate_t2", "website", "registered"],
  [1038, "Sara Yusuf", "personal_t1", "walk_in", assisted],
  [1037, "Elias Alemu", "cra_letter", "email", assisted],
  [1036, "Hana Ali", "personal_t1", "phone", assisted],
  [1035, "Aman Girma", "bookkeeping", "website", "registered"],
  [1034, "Ruth Berhe", "personal_t1", "whatsapp", assisted],
];

const answers = {
  addressUnchanged: "yes",
  residency: "continuing_resident",
  maritalStatus: "single",
  dependants: "no",
  selfEmployed: "no",
  vehicleForWork: "yes",
  gstAccount: "yes",
};
const slips = { income_slips: "received" };

export const tables = buildTables({
  sample: true,
  customers: rows.map(([number, name, service, channel, accessMode]) =>
    createCustomer(number, name, {
      type: service === "corporate_t2" ? "corporation" : "individual",
      preferredChannel: channel,
      accessMode,
      identityVerified: number !== 1042,
    }),
  ),
  engagements: rows.map(([number, , service, intakeChannel]) =>
    createEngagement(number, `cus_${number}`, service, {
      intakeChannel,
      onHold: number === 1037,
    }),
  ),
  details: {
    eng_1042: {
      submission: {
        context: { hasPriorReturn: true, priorSinTemporary: true },
        answers: {},
        state: "draft",
      },
      documents: slips,
    },
    eng_1041: {
      submission: { answers: { ...answers, selfEmployed: "yes" } },
      documents: slips,
    },
    eng_1039: { documents: { financial_statements: "received" } },
    eng_1038: { submission: { state: "draft", answers } },
    eng_1036: { submission: { answers }, documents: slips },
    eng_1035: { documents: "accepted" },
    eng_1034: { submission: { state: "draft", answers } },
  },
  serviceOfferings: serviceOfferings.filter(({ fee }) => fee),
  staffUsers,
});
