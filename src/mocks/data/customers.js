import { createCustomer } from "../records.js";

// Fictional people and companies. Never replace these with real customers.
const assisted = "staff_assisted";
const rows = [
  [1042, "Selam Bekele", "am", "whatsapp", assisted],
  [1041, "Daniel Tola", "om", "phone", assisted],
  [1040, "Liya Abdi", "en", "email", "guest"],
  [1039, "Tesfaye Logistics Ltd.", "en", "website", "registered"],
  [1038, "Sara Yusuf", "ti", "walk_in", assisted],
  [1037, "Elias Alemu", "am", "email", assisted],
  [1036, "Hana Ali", "om", "phone", assisted],
  [1035, "Aman Girma", "en", "website", "registered"],
  [1034, "Ruth Berhe", "am", "whatsapp", assisted],
  [1033, "David Chen", "en", "phone", assisted],
  [1032, "Eden Ali", "en", "phone", assisted],
  [1031, "Helen Mengistu", "am", "walk_in", assisted],
  [1030, "Sarah Wilson", "fr", "email", "guest"],
  [1029, "Aster Wolde", "am", "whatsapp", assisted],
  [1028, "Meron Assefa", "en", "website", "registered"],
  [1027, "Miller Home Care Inc.", "en", "email", "guest"],
  [1026, "Khalid Omar", "om", "phone", assisted],
  [1025, "Rahel Abebe", "am", "walk_in", assisted],
  [1024, "Nathan Girma", "en", "phone", assisted],
  [1023, "Fatima Ali", "ti", "website", "registered"],
  [1022, "Hanna Tadesse", "am", "whatsapp", assisted],
  [1021, "Samuel Tesfaye", "om", "email", "guest"],
  [1020, "Sofia Martin", "fr", "email", "guest"],
  [1019, "Zara Mohammed", "en", "whatsapp", assisted],
];
const corporations = [1039, 1027];
const unverified = [1038, 1031, 1030, 1025, 1019];
// Contact details confirmed, consent given and contact stopped are separate
// facts, so the examples do not line up with each other.
const contactUnverified = [1038, 1033, 1031, 1030, 1025, 1019];
const contactRestricted = [1037];
const smsConsent = [1041, 1036];
const unsubscribed = [1020];
const craAccess = { 1042: "verified", 1039: "verified", 1041: "pending" };
const since = { 1042: 2022, 1041: 2024, 1039: 2023, 1035: 2025 };
const loyalty = { 1042: { tier: "gold", referrals: 2 } };
// Nobody is contacted through the website or in person.
const contactBy = { website: "email", walk_in: "phone" };
const provinces = { 1036: "BC", 1034: "QC", 1030: "QC", 1028: "AB" };

export const customers = rows.map(
  ([number, name, preferredLanguage, firstChannel, accessMode]) =>
    createCustomer(number, name, {
      type: corporations.includes(number) ? "corporation" : "individual",
      email: `${name.split(" ")[0].toLowerCase()}${number}@example.com`,
      phone: `416-555-01${number - 1000}`,
      province: provinces[number] ?? "ON",
      preferredLanguage,
      firstChannel,
      preferredChannel: contactBy[firstChannel] ?? firstChannel,
      accessMode,
      identityVerified: !unverified.includes(number),
      contactRestricted: contactRestricted.includes(number),
      contactVerified: !contactUnverified.includes(number),
      consents: {
        whatsapp: firstChannel === "whatsapp" ? "express" : "unknown",
        sms: smsConsent.includes(number) ? "express" : "unknown",
        email: unsubscribed.includes(number) ? "unsubscribed" : "unknown",
      },
      craAccess: craAccess[number] ?? "unchecked",
      customerSince: since[number] ?? 2026,
      loyalty: loyalty[number] ?? { tier: null, referrals: 0 },
    }),
);
