// Fictional people and companies. Never replace these with real customers.
const customer = (id, number, displayName, values) => ({
  id,
  reference: `C-${number}`,
  type: "individual",
  displayName,
  email: null,
  phone: null,
  province: "ON",
  preferredLanguage: "en",
  preferredChannel: "email",
  accessMode: "staff_assisted",
  identityVerified: true,
  version: 1,
  ...values,
});

export const customers = [
  customer("cus_selam", 1042, "Selam Bekele", {
    email: "selam@example.com",
    phone: "416-555-0100",
    preferredChannel: "whatsapp",
    identityVerified: false,
  }),
  customer("cus_daniel", 1041, "Daniel Tola", {
    email: "daniel@example.com",
    phone: "647-555-0101",
    preferredChannel: "phone",
  }),
  customer("cus_liya", 1040, "Liya Abdi", {
    email: "liya@example.com",
    accessMode: "guest",
  }),
  customer("cus_noah", 1039, "Noah Tesfaye", {
    email: "noah@example.com",
    phone: "403-555-0103",
    province: "AB",
    preferredChannel: "website",
    accessMode: "registered",
  }),
  customer("cus_sara", 1038, "Sara Yusuf", {
    phone: "416-555-0104",
    preferredChannel: "walk_in",
  }),
  customer("cus_elias", 1037, "Elias Alemu", {
    email: "elias@example.com",
    phone: "613-555-0105",
  }),
  customer("cus_hana", 1036, "Hana Ali", {
    phone: "604-555-0106",
    province: "BC",
    preferredChannel: "phone",
  }),
  customer("cus_aman", 1035, "Aman Girma", {
    email: "aman@example.com",
    phone: "416-555-0107",
    preferredChannel: "website",
    accessMode: "registered",
  }),
  customer("cus_ruth", 1034, "Ruth Berhe", {
    phone: "514-555-0108",
    province: "QC",
    preferredChannel: "whatsapp",
  }),
  customer("cus_example_co", 1033, "Example Bakery Ltd.", {
    type: "corporation",
    email: "accounts@example.com",
    phone: "416-555-0109",
  }),
];
