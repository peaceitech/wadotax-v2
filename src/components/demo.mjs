// Fictional fixtures only. Replace with Developer 1's authenticated API.
export const services = {
  "Personal T1": [
    50,
    "Income slips",
    "Credit and deduction receipts, if applicable",
  ],
  "Corporate T2": [
    500,
    "Financial statements",
    "Shareholder loan details",
    "Prior return, if applicable",
  ],
  "GST/HST": [80, "Sales summary", "Purchase records"],
  Bookkeeping: [150, "Bank statements", "Sales and expense records"],
  "CRA letter": [75, "CRA notice", "Supporting records"],
};
export const roles = [
  "Business admin",
  "Reception",
  "Tax preparer",
  "Document reviewer",
];
export const modes = ["Staff-assisted", "Guest link", "Portal"];
export function checklist(c) {
  const docs = services[c.service].slice(1);
  if (c.service === "Personal T1" && c.self === "Yes") {
    docs.push("Business income and expenses");
    if (c.vehicle === "Yes") docs.push("Mileage log and vehicle costs");
  }
  return docs;
}
export function status(c) {
  if (!c.verified || !c.confirmed) return "Intake";
  if (questions(c).some(([k]) => !c[k] || c[k] === "Unsure") || c.hold)
    return "Follow-up";
  const states = checklist(c).map((d) => c.docs[d]);
  if (states.includes("Received")) return "Review";
  return states.every((x) => ["Accepted", "Not needed"].includes(x))
    ? "Ready"
    : "Missing files";
}
export function questions(c) {
  const yes = ["Yes", "No", "Unsure"];
  if (c.service !== "Personal T1")
    return [
      ["period", "Reporting period or notice reference"],
      ["scope", "What help is needed?"],
      ["authority", "Authority to act confirmed?", yes],
    ];
  return [
    ...(c.returning
      ? [
          ["same", "Is the address still correct?", yes],
          ...(c.temporary
            ? [
                [
                  "changed",
                  "Has the SIN beginning with 9 changed?",
                  ["No", "Same number extended", "New number", "Unsure"],
                ],
              ]
            : []),
        ]
      : [["address", "Address confirmed privately?", yes]]),
    [
      "resident",
      "Residency for this tax year",
      [
        "Continuing resident",
        "Newcomer",
        "Emigrant",
        "Non-resident",
        "Other",
        "Unsure",
      ],
    ],
    [
      "marital",
      "Marital status on December 31, " + c.year,
      [
        "Single",
        "Married",
        "Common-law",
        "Separated",
        "Divorced",
        "Widowed",
        "Unsure",
      ],
    ],
    [
      "depend",
      c.returning ? "Have dependants changed?" : "Any dependants?",
      yes,
    ],
    ["self", "Any self-employment income?", yes],
    ...(c.self === "Yes"
      ? [
          ["vehicle", "Used a vehicle for work?", yes],
          ["gst", "GST/HST account?", yes],
        ]
      : []),
  ];
}
export function blank() {
  return {
    name: "",
    year: "2026",
    service: "Personal T1",
    mode: modes[0],
    channel: "WhatsApp",
    lang: "English",
    fee: 50,
    docs: {},
    cra: "Unchecked",
  };
}
export function seed() {
  return [
    "Selam Bekele",
    "Daniel Tola",
    "Liya Abdi",
    "Noah Tesfaye",
    "Sara Yusuf",
    "Elias Alemu",
    "Hana Ali",
    "Aman Girma",
    "Ruth Berhe",
  ].map((name, i) => {
    let service = Object.keys(services)[[0, 0, 2, 1, 0, 4, 0, 3, 0][i]];
    let c = {
      ...blank(),
      service,
      fee: services[service][0],
      name,
      id: 1042 - i,
      mode: modes[[0, 0, 1, 2, 0, 0, 0, 2, 0][i]],
      channel: [
        "WhatsApp",
        "Phone",
        "Email",
        "Website",
        "Walk-in",
        "Email",
        "Phone",
        "Website",
        "WhatsApp",
      ][i],
      returning: true,
      temporary: i === 0,
      verified: i !== 0,
      confirmed: ![0, 4, 8].includes(i),
      period: "2026",
      scope: "Annual review",
      authority: "Yes",
      same: "Yes",
      resident: "Continuing resident",
      marital: "Single",
      depend: "No",
      self: i === 1 ? "Yes" : "No",
      vehicle: "Yes",
      gst: "Yes",
    };
    if (!i)
      return {
        ...blank(),
        id: c.id,
        name,
        returning: true,
        temporary: true,
        docs: { "Income slips": "Received" },
      };
    if ([1, 3, 6].includes(i)) c.docs[checklist(c)[0]] = "Received";
    if (i === 7) checklist(c).forEach((d) => (c.docs[d] = "Accepted"));
    if (i === 5) c.hold = true;
    return c;
  });
}
