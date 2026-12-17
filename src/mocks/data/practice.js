import { addDays, getToday } from "../../lib/dates.js";

export const offices = [
  {
    id: "office",
    version: 1,
    name: "Wado Tax Service Inc.",
    phone: "416-555-0110",
    address: "2017 Danforth Ave",
    suite: "3rd Floor, Suite 300",
    city: "Toronto",
    province: "ON",
    zone: "America/Toronto",
    language: "en",
  },
];

// Independent fictional authority records. A membership request cannot create proof.
const today = getToday();
export const proofs = [
  [
    "director_1042",
    "cus_1042",
    "org_018",
    "director",
    "services",
    "Selam Studio Inc. confirms Selam Bekele as director for company services.",
  ],
  [
    "director_1021",
    "cus_1021",
    "org_027",
    "director",
    "services",
    "Tesfaye Logistics Ltd. confirms Samuel Tesfaye as director for company services.",
  ],
  [
    "director_1024",
    "cus_1024",
    "org_031",
    "director",
    "services",
    "Miller Home Care Inc. confirms Nathan Girma as director for company services.",
  ],
  [
    "letter_027_A",
    "cus_1042",
    "org_027",
    "bookkeeper",
    "upload",
    "Tesfaye Logistics Ltd. authorizes Selam Bekele as bookkeeper to upload requested documents only.",
  ],
  [
    "letter_027_B",
    "cus_1041",
    "org_027",
    "bookkeeper",
    "upload",
    "Tesfaye Logistics Ltd. authorizes Daniel Tola as bookkeeper to upload requested documents only.",
  ],
  [
    "letter_031_C",
    "cus_1035",
    "org_031",
    "contact",
    "status",
    "Miller Home Care Inc. authorizes Aman Girma to check status only.",
  ],
].map(([id, customerId, organizationId, role, scope, text]) => ({
  id,
  customerId,
  organizationId,
  role,
  scope,
  text,
  issuedOn: addDays(today, -45),
  expiresOn: addDays(today, 45),
}));
